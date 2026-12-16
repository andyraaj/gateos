import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ConfidenceLevel,
  SUBJECT_METADATA,
  SubjectCode,
  TopicNodeDTO,
  addDaysIsoDate,
  applyHypercorrectionReset,
  computeMockMetrics,
  computeNextFsrsState,
  evaluateTopicCalibration,
  initializeFsrsState,
} from '@gate-os/shared';
import {
  LocalMockRecord,
  LocalPyqRecord,
  LocalSettingsRecord,
  LocalTargetRecord,
  LocalTopicRecord,
  db,
} from '../db/dexieDb.js';
import { syncManager } from '../sync/outboxWorker.js';
import { useUiStore } from '../stores/uiStore.js';
import { playChime } from '../utils/soundFx.js';

function newUuid(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function queueOutbox(params: {
  entityType: 'target' | 'topic' | 'pyq' | 'mock' | 'wellbeing' | 'settings';
  entityId: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  endpoint: string;
  payload: Record<string, unknown>;
  baseVersion?: number;
}) {
  await db.outbox.add({
    clientMutationId: newUuid(),
    entityType: params.entityType,
    entityId: params.entityId,
    method: params.method,
    endpoint: params.endpoint,
    payload: params.payload,
    baseVersion: params.baseVersion,
    status: 'PENDING',
    retryCount: 0,
    createdAt: new Date().toISOString(),
  });
  await syncManager.refreshPendingCount();
  void syncManager.drain();
}

export function useAddTarget() {
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: {
      targetDate: string;
      subjectCode: SubjectCode;
      topicTitle: string;
      topicNodeId?: string;
      estimatedMinutes: number;
      initialConfidence: ConfidenceLevel;
    }) => {
      const clientUuid = newUuid();
      const record: LocalTargetRecord = {
        clientUuid,
        targetDate: input.targetDate,
        subjectCode: input.subjectCode,
        topicTitle: input.topicTitle.trim(),
        topicNodeId: input.topicNodeId,
        estimatedMinutes: input.estimatedMinutes,
        initialConfidence: input.initialConfidence,
        isCompleted: false,
        syncState: 'pending',
      };

      await db.targets.put(record);
      await queueOutbox({
        entityType: 'target',
        entityId: clientUuid,
        method: 'POST',
        endpoint: '/targets',
        payload: {
          clientUuid,
          targetDate: input.targetDate,
          subjectCode: input.subjectCode,
          topicTitle: input.topicTitle.trim(),
          topicNodeId: input.topicNodeId,
          estimatedMinutes: input.estimatedMinutes,
          initialConfidence: input.initialConfidence,
        },
      });
      return record;
    },
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: ['targets'] });
      const prev = qc.getQueryData<LocalTargetRecord[]>(['targets']);
      qc.setQueryData<LocalTargetRecord[]>(['targets'], (old = []) => [
        ...old,
        {
          clientUuid: `temp-${Date.now()}`,
          targetDate: input.targetDate,
          subjectCode: input.subjectCode,
          topicTitle: input.topicTitle,
          estimatedMinutes: input.estimatedMinutes,
          initialConfidence: input.initialConfidence,
          isCompleted: false,
          syncState: 'pending',
        },
      ]);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(['targets'], ctx.prev);
      showToast('Failed to add target', 'error');
    },
    onSuccess: () => {
      showToast('Target added to today’s sprint queue', 'success');
    },
  });
}

export function useCompleteTarget() {
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: { target: LocalTargetRecord; confidence?: ConfidenceLevel }) => {
      const nowIso = new Date().toISOString();
      const conf = input.confidence || input.target.initialConfidence || 3;
      const settings = await db.settings.get('active');
      const startDate = settings?.sprintConfig.startDate || new Date().toISOString().slice(0, 10);
      const totalDays = settings?.sprintConfig.totalDays || 60;
      const flexibleStrategy = settings?.sprintConfig.planningStyle !== 'INTENSIVE_BLOCK';
      const fsrs = initializeFsrsState(conf, nowIso, startDate, totalDays, flexibleStrategy);

      // 1. Find or prepare matching TopicNode and capture previous snapshot
      const allTopics = await db.topics.toArray();
      let matched = input.target.topicNodeId
        ? allTopics.find(
            (t) =>
              t._id === input.target.topicNodeId || t.clientUuid === input.target.topicNodeId
          )
        : undefined;

      if (!matched) {
        matched = allTopics.find(
          (t) =>
            t.subjectCode === input.target.subjectCode &&
            t.title.toLowerCase() === input.target.topicTitle.toLowerCase()
        );
      }

      const confEvent = {
        level: conf,
        stage: 'INITIAL_PREP' as const,
        sourceId: input.target.clientUuid,
        recordedAt: nowIso,
      };

      let topicClientUuid = matched?.clientUuid || '';
      const previousTopicSnapshot = matched
        ? {
            existed: true,
            topicClientUuid: matched.clientUuid,
            status: matched.status,
            confidence: matched.confidence,
            fsrs: { ...matched.fsrs },
          }
        : {
            existed: false,
            topicClientUuid: `custom-${newUuid()}`,
            status: 'NOT_STARTED' as const,
            confidence: 3,
            fsrs: {
              stabilityDays: 1.5,
              difficulty: 4.4,
              reviewCount: 0,
              lapses: 0,
              lastReviewedAt: null,
              nextReviewAt: null,
            },
          };

      if (matched) {
        await db.topics.update(matched.clientUuid, {
          status: 'IN_REVISION',
          confidence: conf,
          fsrs,
          confidenceHistory: [...(matched.confidenceHistory || []), confEvent],
          syncState: 'pending',
        });
      } else {
        topicClientUuid = previousTopicSnapshot.topicClientUuid;
        const meta =
          SUBJECT_METADATA[input.target.subjectCode as SubjectCode] || SUBJECT_METADATA.DL;
        const newTopic: LocalTopicRecord = {
          clientUuid: topicClientUuid,
          subjectCode: input.target.subjectCode as SubjectCode,
          track: meta.track,
          paperTags: meta.paperTags,
          syllabusStatus: 'CUSTOM',
          title: input.target.topicTitle,
          subtag: 'Custom',
          examWeight: 2.0,
          status: 'IN_REVISION',
          confidence: conf,
          confidenceHistory: [confEvent],
          fsrs,
          stats: { pyqsSolved: 0, pyqsCorrect: 0, mockQsAttempted: 0, mockQsCorrect: 0 },
          microNoteMarkdown: '',
          lastBlurtingText: '',
          __v: 0,
          syncState: 'pending',
        };
        await db.topics.put(newTopic);
      }

      // 2. Mark target completed in Dexie with snapshot for revert
      await db.targets.update(input.target.clientUuid, {
        isCompleted: true,
        completedAt: nowIso,
        shiftedToRevisionAt: nowIso,
        initialConfidence: conf,
        topicNodeId: input.target.topicNodeId || topicClientUuid,
        previousTopicSnapshot,
        syncState: 'pending',
      });

      // 3. Update streak & micro-win feed locally
      const todayStr = nowIso.slice(0, 10);
      if (settings) {
        const lastActive = settings.streak.lastActiveDate;
        let current = settings.streak.current;
        let freezesRemaining = settings.streak.freezesRemaining;
        if (!lastActive) {
          current = 1;
        } else if (lastActive !== todayStr) {
          const yesterday = addDaysIsoDate(todayStr, -1);
          if (lastActive === yesterday) current += 1;
          else if (freezesRemaining > 0) {
            freezesRemaining -= 1;
            current += 1;
          } else {
            current = 1;
          }
        }
        await db.settings.update('active', {
          streak: {
            current,
            best: Math.max(settings.streak.best, current),
            freezesRemaining,
            lastActiveDate: todayStr,
          },
        });
      }

      const wb = await db.wellbeing.get(todayStr);
      const microWin = {
        id: newUuid(),
        text: `Completed "${input.target.topicTitle}" (${input.target.subjectCode}) -> shifted to FSRS Revision Queue`,
        createdAt: nowIso,
      };
      if (wb) {
        await db.wellbeing.update(todayStr, {
          microWins: [...(wb.microWins || []), microWin],
          syncState: 'pending',
        });
      } else {
        await db.wellbeing.put({
          date: todayStr,
          sighCount: 0,
          focusSessions: [],
          doubts: [],
          parkingLotItems: [],
          microWins: [microWin],
          syncState: 'pending',
        });
      }

      // 4. Enqueue atomic sync op
      await queueOutbox({
        entityType: 'target',
        entityId: input.target._id || input.target.clientUuid,
        method: 'PATCH',
        endpoint: `/targets/${input.target._id || input.target.clientUuid}/complete`,
        payload: {
          initialConfidence: conf,
          completedAt: nowIso,
        },
      });

      return { nextReviewDate: fsrs.nextReviewAt?.slice(0, 10) };
    },
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: ['targets'] });
      const prev = qc.getQueryData<LocalTargetRecord[]>(['targets']);
      qc.setQueryData<LocalTargetRecord[]>(['targets'], (old = []) =>
        old.map((t) =>
          t.clientUuid === input.target.clientUuid ? { ...t, isCompleted: true } : t
        )
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(['targets'], ctx.prev);
      showToast('Could not complete target', 'error');
    },
    onSuccess: (res) => {
      void playChime('quest');
      showToast(
        `Quest cleared & shifted to Recall! Next FSRS review: ${res.nextReviewDate}`,
        'success'
      );
    },
  });
}

export function useUncompleteTarget() {
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: { target: LocalTargetRecord }) => {
      const prevSnap = input.target.previousTopicSnapshot;
      const allTopics = await db.topics.toArray();
      let matched = prevSnap?.topicClientUuid
        ? allTopics.find((t) => t.clientUuid === prevSnap.topicClientUuid)
        : undefined;

      if (!matched && input.target.topicNodeId) {
        matched = allTopics.find(
          (t) =>
            t._id === input.target.topicNodeId || t.clientUuid === input.target.topicNodeId
        );
      }
      if (!matched) {
        matched = allTopics.find(
          (t) =>
            t.subjectCode === input.target.subjectCode &&
            t.title.toLowerCase() === input.target.topicTitle.toLowerCase()
        );
      }

      if (matched) {
        const isCustomOnly =
          prevSnap?.existed === false &&
          matched.syllabusStatus === 'CUSTOM' &&
          matched.fsrs.reviewCount === 0 &&
          matched.stats.pyqsSolved === 0;

        if (isCustomOnly) {
          await db.topics.delete(matched.clientUuid);
        } else {
          await db.topics.update(matched.clientUuid, {
            status: prevSnap?.status || 'NOT_STARTED',
            confidence: prevSnap?.confidence || 3,
            fsrs: prevSnap?.fsrs || {
              stabilityDays: 1.5,
              difficulty: 4.4,
              reviewCount: 0,
              lapses: 0,
              lastReviewedAt: null,
              nextReviewAt: null,
            },
            confidenceHistory: (matched.confidenceHistory || []).filter(
              (ev) =>
                !(
                  ev.stage === 'INITIAL_PREP' &&
                  (ev.sourceId === input.target.clientUuid || ev.sourceId === input.target._id)
                )
            ),
            syncState: 'pending',
          });
        }
      }

      const completedDate = (
        input.target.completedAt || new Date().toISOString()
      ).slice(0, 10);

      await db.targets.update(input.target.clientUuid, {
        isCompleted: false,
        completedAt: undefined,
        shiftedToRevisionAt: undefined,
        previousTopicSnapshot: null,
        syncState: 'pending',
      });

      const wb = await db.wellbeing.get(completedDate);
      if (wb) {
        const winText = `Completed "${input.target.topicTitle}" (${input.target.subjectCode}) -> shifted to FSRS Revision Queue`;
        await db.wellbeing.update(completedDate, {
          microWins: (wb.microWins || []).filter((w) => w.text !== winText),
          syncState: 'pending',
        });
      }

      await queueOutbox({
        entityType: 'target',
        entityId: input.target._id || input.target.clientUuid,
        method: 'PATCH',
        endpoint: `/targets/${input.target._id || input.target.clientUuid}/uncomplete`,
        payload: {},
      });
    },
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: ['targets'] });
      const prev = qc.getQueryData<LocalTargetRecord[]>(['targets']);
      qc.setQueryData<LocalTargetRecord[]>(['targets'], (old = []) =>
        old.map((t) =>
          t.clientUuid === input.target.clientUuid
            ? { ...t, isCompleted: false, completedAt: undefined, shiftedToRevisionAt: undefined }
            : t
        )
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(['targets'], ctx.prev);
      showToast('Could not revert target', 'error');
    },
    onSuccess: () => {
      showToast('Target unchecked & reverted from Revision Planner', 'info');
    },
  });
}

export function useDeleteTarget() {
  const showToast = useUiStore((s) => s.showToast);
  return useMutation({
    mutationFn: async (target: LocalTargetRecord) => {
      await db.targets.delete(target.clientUuid);
      await queueOutbox({
        entityType: 'target',
        entityId: target._id || target.clientUuid,
        method: 'DELETE',
        endpoint: `/targets/${target._id || target.clientUuid}`,
        payload: {},
      });
    },
    onSuccess: () => {
      showToast('Target removed from today’s list', 'info');
    },
  });
}

export function useLogRevision() {
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: {
      topic: TopicNodeDTO;
      grade: 1 | 2 | 3 | 4;
      confidence: ConfidenceLevel;
      blurtingText?: string;
    }) => {
      const reviewedAtIso = new Date().toISOString();
      const settings = await db.settings.get('active');
      const updated = computeNextFsrsState({
        current: input.topic.fsrs,
        grade: input.grade,
        confidence: input.confidence,
        reviewedAtIso,
        sprintStartDate:
          settings?.sprintConfig.startDate || new Date().toISOString().slice(0, 10),
        totalDays: settings?.sprintConfig.totalDays || 60,
        flexibleStrategy: settings?.sprintConfig.planningStyle !== 'INTENSIVE_BLOCK',
      });

      const nextStatus =
        updated.fsrs.reviewCount >= 3 && input.confidence >= 4 && input.grade >= 3
          ? 'MASTERED'
          : 'IN_REVISION';

      await db.topics.update(input.topic.clientUuid, {
        status: nextStatus,
        confidence: input.confidence,
        fsrs: updated.fsrs,
        lastBlurtingText:
          input.blurtingText !== undefined
            ? input.blurtingText
            : input.topic.lastBlurtingText,
        confidenceHistory: [
          ...(input.topic.confidenceHistory || []),
          {
            level: input.confidence,
            stage: 'REVISION',
            recordedAt: reviewedAtIso,
          },
        ],
        syncState: 'pending',
      });

      await queueOutbox({
        entityType: 'topic',
        entityId: input.topic._id || input.topic.clientUuid,
        method: 'POST',
        endpoint: `/revisions/${input.topic._id || input.topic.clientUuid}/review`,
        baseVersion: input.topic.__v,
        payload: {
          grade: input.grade,
          confidence: input.confidence,
          blurtingText: input.blurtingText,
          reviewedAt: reviewedAtIso,
        },
      });

      return updated;
    },
    onSuccess: (res) => {
      void playChime('quest');
      showToast(
        `Revision logged (+35 XP)! Next review in ${res.nextGapDays}d (${res.fsrs.nextReviewAt?.slice(0, 10)})`,
        'success'
      );
    },
  });
}

export function useLogPyq() {
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: {
      subjectCode: SubjectCode;
      topicTitle: string;
      topicNodeId?: string;
      countSolved: number;
      countCorrect: number;
      questionMix: { mcq: number; msq: number; nat: number };
      yearRange: string;
      durationMinutes: number;
      confidenceAfter: ConfidenceLevel;
      starredCount: number;
      starredNotes?: string;
    }) => {
      const clientUuid = newUuid();
      const loggedAt = new Date().toISOString();
      const nextResolveAt =
        input.starredCount > 0 ? `${addDaysIsoDate(loggedAt, 3)}T09:00:00.000Z` : null;

      const record: LocalPyqRecord = {
        clientUuid,
        ...input,
        countCorrect: Math.min(input.countCorrect, input.countSolved),
        nextResolveAt,
        resolvedAt: null,
        loggedAt,
        syncState: 'pending',
      };
      await db.pyqs.put(record);

      const topics = await db.topics.toArray();
      const matched = input.topicNodeId
        ? topics.find(
            (t) => t._id === input.topicNodeId || t.clientUuid === input.topicNodeId
          )
        : topics.find(
            (t) =>
              t.subjectCode === input.subjectCode &&
              t.title.toLowerCase() === input.topicTitle.toLowerCase()
          );

      if (matched) {
        await db.topics.update(matched.clientUuid, {
          confidence: input.confidenceAfter,
          stats: {
            ...matched.stats,
            pyqsSolved: matched.stats.pyqsSolved + input.countSolved,
            pyqsCorrect:
              matched.stats.pyqsCorrect + Math.min(input.countCorrect, input.countSolved),
          },
          confidenceHistory: [
            ...(matched.confidenceHistory || []),
            {
              level: input.confidenceAfter,
              stage: 'PYQ_SESSION',
              sourceId: clientUuid,
              recordedAt: loggedAt,
            },
          ],
          syncState: 'pending',
        });
      }

      await queueOutbox({
        entityType: 'pyq',
        entityId: clientUuid,
        method: 'POST',
        endpoint: '/pyqs',
        payload: { ...input, clientUuid, loggedAt },
      });

      return record;
    },
    onSuccess: (res) => {
      void playChime('quest');
      showToast(
        `Logged ${res.countSolved} PYQs${res.starredCount > 0 ? ` (+${res.starredCount} Red-Star cold re-solve queued)` : ''}`,
        'success'
      );
    },
  });
}

export function useResolveStarredPyq() {
  const showToast = useUiStore((s) => s.showToast);
  return useMutation({
    mutationFn: async (pyq: LocalPyqRecord) => {
      const resolvedAt = new Date().toISOString();
      await db.pyqs.update(pyq.clientUuid, {
        resolvedAt,
        syncState: 'pending',
      });
      await queueOutbox({
        entityType: 'pyq',
        entityId: pyq._id || pyq.clientUuid,
        method: 'PATCH',
        endpoint: `/pyqs/${pyq._id || pyq.clientUuid}/resolve-star`,
        payload: { resolvedAt },
      });
    },
    onSuccess: () => {
      void playChime('quest');
      showToast('Red-Star cold re-solve cleared (+45 XP)!', 'success');
    },
  });
}

export function useLogMock() {
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: {
      tier: 'TOPIC_WISE' | 'SUBJECT_WISE' | 'FULL_LENGTH';
      paper: 'CS' | 'DA';
      subjectCode?: SubjectCode;
      topicTitle?: string;
      testName: string;
      takenAt: string;
      shiftAligned: boolean;
      durationMinutes: number;
      maxMarks: number;
      breakdown: LocalMockRecord['breakdown'];
      preMockWorryText?: string;
      errorLogs: LocalMockRecord['errorLogs'];
      topicConfidenceUpdates: {
        topicNodeId: string;
        newConfidence: ConfidenceLevel;
        attempted: number;
        correct: number;
      }[];
    }) => {
      const clientUuid = newUuid();
      const settings = await db.settings.get('active');
      const calib =
        input.paper === 'CS'
          ? settings?.sprintConfig.csCalibration
          : settings?.sprintConfig.daCalibration;
      const metrics = computeMockMetrics(
        input.breakdown,
        input.maxMarks,
        input.paper,
        calib
      );

      const record: LocalMockRecord = {
        clientUuid,
        tier: input.tier,
        paper: input.paper,
        subjectCode: input.subjectCode,
        topicTitle: input.topicTitle,
        testName: input.testName,
        takenAt: input.takenAt,
        shiftAligned: input.shiftAligned,
        durationMinutes: input.durationMinutes,
        maxMarks: input.maxMarks,
        breakdown: input.breakdown,
        netMarks: metrics.netMarks,
        negativeTax: metrics.negativeTax,
        accuracyPct: metrics.accuracyPct,
        projectedGateScore: metrics.projectedGateScore,
        preMockWorryText: input.preMockWorryText,
        errorLogs: input.errorLogs,
        syncState: 'pending',
      };

      await db.mocks.put(record);

      const stage =
        input.tier === 'FULL_LENGTH'
          ? 'FULL_MOCK'
          : input.tier === 'SUBJECT_WISE'
            ? 'SUBJECT_MOCK'
            : 'TOPIC_MOCK';

      const topics = await db.topics.toArray();
      const hypercorrected: string[] = [];

      for (const upd of input.topicConfidenceUpdates) {
        const t = topics.find(
          (x) => x.clientUuid === upd.topicNodeId || x._id === upd.topicNodeId
        );
        if (!t) continue;
        const nextStats = {
          ...t.stats,
          mockQsAttempted: t.stats.mockQsAttempted + upd.attempted,
          mockQsCorrect: t.stats.mockQsCorrect + upd.correct,
        };
        const updatedTopic: LocalTopicRecord = {
          ...t,
          confidence: upd.newConfidence,
          stats: nextStats,
          confidenceHistory: [
            ...(t.confidenceHistory || []),
            {
              level: upd.newConfidence,
              stage,
              sourceId: clientUuid,
              recordedAt: input.takenAt,
            },
          ],
          syncState: 'pending',
        };
        const evalRes = evaluateTopicCalibration(updatedTopic);
        if (evalRes.triggerHypercorrection) {
          updatedTopic.fsrs = {
            ...updatedTopic.fsrs,
            stabilityDays: applyHypercorrectionReset(updatedTopic.fsrs.stabilityDays),
            nextReviewAt: new Date().toISOString(),
          };
          updatedTopic.status = 'IN_REVISION';
          hypercorrected.push(updatedTopic.title);
        }
        await db.topics.put(updatedTopic);
      }

      await queueOutbox({
        entityType: 'mock',
        entityId: clientUuid,
        method: 'POST',
        endpoint: '/mocks',
        payload: { ...input, clientUuid },
      });

      return { record, hypercorrected };
    },
    onSuccess: (res) => {
      void playChime('levelup');
      const msg =
        res.hypercorrected.length > 0
          ? `Mock logged (${res.record.netMarks}m, Score ~${res.record.projectedGateScore}). Hypercorrection triggered on ${res.hypercorrected.length} topic(s)!`
          : `Mock logged: ${res.record.netMarks}/${res.record.maxMarks} marks (Projected Score ${res.record.projectedGateScore})`;
      showToast(msg, res.hypercorrected.length > 0 ? 'warning' : 'success');
    },
  });
}

export function useUpdateTopicNotes() {
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: {
      topic: LocalTopicRecord;
      microNoteMarkdown?: string;
      confidence?: ConfidenceLevel;
    }) => {
      await db.topics.update(input.topic.clientUuid, {
        ...(input.microNoteMarkdown !== undefined
          ? { microNoteMarkdown: input.microNoteMarkdown }
          : {}),
        ...(input.confidence !== undefined ? { confidence: input.confidence } : {}),
        syncState: 'pending',
      });

      await queueOutbox({
        entityType: 'topic',
        entityId: input.topic._id || input.topic.clientUuid,
        method: 'PATCH',
        endpoint: `/topics/${input.topic._id || input.topic.clientUuid}/notes`,
        baseVersion: input.topic.__v,
        payload: {
          microNoteMarkdown: input.microNoteMarkdown,
          confidence: input.confidence,
        },
      });
    },
    onSuccess: () => {
      showToast('Micro-note saved to Vault', 'success');
    },
  });
}

export function useUpdateSettings() {
  const showToast = useUiStore((s) => s.showToast);
  return useMutation({
    mutationFn: async (patch: Partial<LocalSettingsRecord>) => {
      const cur = await db.settings.get('active');
      if (!cur) return;
      const next: LocalSettingsRecord = {
        ...cur,
        ...patch,
        sprintConfig: patch.sprintConfig
          ? { ...cur.sprintConfig, ...patch.sprintConfig }
          : cur.sprintConfig,
        gamificationProfile: patch.gamificationProfile
          ? { ...cur.gamificationProfile, ...patch.gamificationProfile }
          : cur.gamificationProfile,
      };
      await db.settings.put(next);
      await queueOutbox({
        entityType: 'settings',
        entityId: 'active',
        method: 'PATCH',
        endpoint: '/auth/settings',
        payload: {
          ...(patch.sprintConfig ? { sprintConfig: next.sprintConfig } : {}),
          ...(patch.gamificationProfile
            ? { gamificationProfile: next.gamificationProfile }
            : {}),
          ...(patch.commandments ? { commandments: next.commandments } : {}),
          ...(patch.implementationIntentions
            ? { implementationIntentions: next.implementationIntentions }
            : {}),
          ...(patch.examTargets ? { examTargets: next.examTargets } : {}),
        },
      });
    },
    onSuccess: () => {
      showToast('Settings updated', 'success');
    },
  });
}

export function useClaimMilestone() {
  const showToast = useUiStore((s) => s.showToast);
  return useMutation({
    mutationFn: async (milestone: {
      id: string;
      title: string;
      rewardXp: number;
      rewardGold: number;
      completionTag: string;
    }) => {
      const cur = await db.settings.get('active');
      if (!cur) return;
      const existing = cur.gamificationProfile?.claimedMilestones || [];
      if (existing.includes(milestone.id)) return;
      const nextProfile = {
        ...cur.gamificationProfile,
        claimedMilestones: [...existing, milestone.id],
      };
      await db.settings.update('active', { gamificationProfile: nextProfile });

      const today = new Date().toISOString().slice(0, 10);
      const wb = await db.wellbeing.get(today);
      if (wb) {
        await db.wellbeing.update(today, {
          microWins: [
            ...(wb.microWins || []),
            {
              id: newUuid(),
              text: `Claimed Chest "${milestone.title}" (+${milestone.rewardXp} XP, +${milestone.rewardGold} Gold) [${milestone.completionTag}]`,
              createdAt: new Date().toISOString(),
            },
          ],
        });
      }

      await queueOutbox({
        entityType: 'settings',
        entityId: 'active',
        method: 'PATCH',
        endpoint: '/auth/settings',
        payload: { gamificationProfile: nextProfile },
      });
      return milestone;
    },
    onSuccess: (m) => {
      if (!m) return;
      void playChime('chest');
      showToast(
        `Chest Claimed! +${m.rewardXp} XP & +${m.rewardGold} Gold · Tag Unlocked: ${m.completionTag}`,
        'success'
      );
    },
  });
}

export function useRedeemReward() {
  const showToast = useUiStore((s) => s.showToast);
  return useMutation({
    mutationFn: async (params: {
      rewardId: string;
      currentGoldBalance: number;
    }) => {
      const cur = await db.settings.get('active');
      if (!cur) throw new Error('Settings missing');
      const profile = cur.gamificationProfile;
      const reward = profile.customRewards.find((r) => r.id === params.rewardId);
      if (!reward) throw new Error('Reward not found');
      if (params.currentGoldBalance < reward.costGold) {
        throw new Error(`Need ${reward.costGold - params.currentGoldBalance} more Gold!`);
      }

      const today = new Date().toISOString().slice(0, 10);
      const nextRewards = profile.customRewards.map((r) =>
        r.id === reward.id ? { ...r, redeemedCount: r.redeemedCount + 1 } : r
      );

      let nextFreezes = cur.streak.freezesRemaining;
      let nextDoubleDate = profile.doubleXpActiveDate;
      if (reward.kind === 'STREAK_SHIELD') {
        nextFreezes = Math.min(5, nextFreezes + 1);
      } else if (reward.kind === 'DOUBLE_XP') {
        nextDoubleDate = today;
      }

      const nextProfile = {
        ...profile,
        goldSpent: (profile.goldSpent || 0) + reward.costGold,
        doubleXpActiveDate: nextDoubleDate,
        customRewards: nextRewards,
      };

      await db.settings.update('active', {
        gamificationProfile: nextProfile,
        streak: { ...cur.streak, freezesRemaining: nextFreezes },
      });

      await queueOutbox({
        entityType: 'settings',
        entityId: 'active',
        method: 'PATCH',
        endpoint: '/auth/settings',
        payload: {
          gamificationProfile: nextProfile,
          streak: { freezesRemaining: nextFreezes },
        },
      });
      return reward;
    },
    onSuccess: (reward) => {
      void playChime('chest');
      showToast(`Redeemed "${reward.title}" for ${reward.costGold} Gold!`, 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Cannot redeem reward', 'warning');
    },
  });
}

export function useAddCustomReward() {
  const showToast = useUiStore((s) => s.showToast);
  return useMutation({
    mutationFn: async (input: { title: string; costGold: number }) => {
      const cur = await db.settings.get('active');
      if (!cur) return;
      const newReward = {
        id: `rew-${newUuid()}`,
        title: input.title.trim(),
        costGold: input.costGold,
        kind: 'CUSTOM_BREAK' as const,
        redeemedCount: 0,
      };
      const nextProfile = {
        ...cur.gamificationProfile,
        customRewards: [...cur.gamificationProfile.customRewards, newReward],
      };
      await db.settings.update('active', { gamificationProfile: nextProfile });
      return newReward;
    },
    onSuccess: (r) => {
      if (r) showToast(`Added custom reward "${r.title}" (${r.costGold} Gold)`, 'success');
    },
  });
}
