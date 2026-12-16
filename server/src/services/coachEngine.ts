import {
  SUBJECT_METADATA,
  computeCalibrationSummary,
  computeDualPaperProgress,
  computeRetrievability,
  diffDays,
  isSprintActiveOnDate,
  rankAndCapRevisions,
  TopicNodeDTO,
} from '@gate-os/shared';
import { IUser } from '../models/User.js';
import { ITopicNode } from '../models/TopicNode.js';
import { IMockTest } from '../models/MockTest.js';
import { IWellbeingAndFocusLog } from '../models/WellbeingAndFocusLog.js';
import { IPyqLog } from '../models/PyqLog.js';

export interface DeterministicBriefing {
  generatedAt: string;
  asOfDate: string;
  phase: 'STRATEGY' | 'SPRINT' | 'CONSOLIDATION';
  sprintDayNumber: number;
  studyMode: 'STRATEGY' | 'SPRINT' | 'CONSOLIDATION' | 'MVD';
  daysUntilExams: {
    code: 'CS' | 'DA';
    label: string;
    daysLeft: number;
    shift: 'FN' | 'AN';
  }[];
  activeSequentialSubject: {
    code: string;
    name: string;
    revisionBadge?: string;
  };
  dailyTimeSplit: {
    track1MathsGaMin: number;
    track2Bucket1Min: number;
    track3SequentialMin: number;
    fsrsRevisionsMin: number;
    totalPlannedMin: number;
  };
  progress: ReturnType<typeof computeDualPaperProgress>;
  revisionSummary: {
    mandatoryCount: number;
    overflowCount: number;
    totalDue: number;
    meanRetrievabilityPct: number;
  };
  top3RoiTopics: {
    topicId: string;
    title: string;
    subjectCode: string;
    paperTags: string[];
    examWeight: number;
    reason: string;
    roiScore: number;
  }[];
  calibrationAlerts: {
    brierAnalog: number | null;
    illusionTopics: { topicId: string; title: string; subjectCode: string; gap: number }[];
  };
  topErrorFix: {
    bucket: string;
    marksLost: number;
    advice: string;
  } | null;
  burnoutRadar: {
    riskLevel: 'LOW' | 'ELEVATED' | 'HIGH';
    signals: string[];
    recommendMvd: boolean;
  };
  examScoreProjection: {
    csProjectedScore: number | null;
    csTargetScore: number;
    daProjectedScore: number | null;
    daTargetScore: number;
  };
  warnings: {
    coaRescueActive: boolean;
    coaMessage: string | null;
    syllabus2027GuardNote: string;
  };
  coldResolveDueCount: number;
  unresolvedDoubtsOver24h: number;
}

function toTopicDto(t: ITopicNode): TopicNodeDTO {
  return {
    _id: String(t._id),
    clientUuid: t.clientUuid,
    subjectCode: t.subjectCode as TopicNodeDTO['subjectCode'],
    track: t.track,
    paperTags: t.paperTags,
    syllabusStatus: t.syllabusStatus,
    title: t.title,
    subtag: t.subtag,
    examWeight: t.examWeight,
    status: t.status,
    confidence: t.confidence,
    confidenceHistory: (t.confidenceHistory || []) as TopicNodeDTO['confidenceHistory'],
    fsrs: t.fsrs,
    stats: t.stats,
    microNoteMarkdown: t.microNoteMarkdown,
    lastBlurtingText: t.lastBlurtingText,
  };
}

export function buildDeterministicBriefing(params: {
  user: IUser;
  topics: ITopicNode[];
  mocks: IMockTest[];
  wellbeingLogs: IWellbeingAndFocusLog[];
  pyqs: IPyqLog[];
  asOfDate: string;
}): DeterministicBriefing {
  const { user, topics, mocks, wellbeingLogs, pyqs, asOfDate } = params;
  const startDate = user.sprintConfig.startDate || '2026-12-16';
  const totalDays = user.sprintConfig.totalDays || 15;
  const flexibleStrategy = user.sprintConfig.planningStyle !== 'INTENSIVE_BLOCK';
  const sprintActive = !flexibleStrategy && isSprintActiveOnDate(asOfDate, startDate, totalDays);
  const sprintDayNumber = Math.max(1, Math.floor(diffDays(startDate, asOfDate)) + 1);

  const effectiveStudyMode =
    user.sprintConfig.studyMode === 'MVD'
      ? 'MVD'
      : flexibleStrategy
        ? 'STRATEGY'
        : sprintActive
          ? 'SPRINT'
          : 'CONSOLIDATION';

  const topicDtos = topics.map(toTopicDto);
  const enableCOA = Boolean(user.sprintConfig.enableCOA);
  const progress = computeDualPaperProgress(topicDtos, enableCOA);

  // Days left to exams
  const daysUntilExams = user.examTargets.map((et) => {
    const examDay = et.examDateTime.slice(0, 10);
    const daysLeft = Math.max(0, Math.round(diffDays(asOfDate, examDay)));
    return {
      code: et.code,
      label: et.label,
      daysLeft,
      shift: et.shift,
    };
  });

  // Active sequential subject
  const seqOrder = user.sprintConfig.sequentialOrder || [
    'DL',
    'OS',
    'DBMS',
    'CN',
    'TOC',
    'CD',
    'ML',
    'AI',
  ];
  const orderedWithOptional = enableCOA
    ? ['DL', 'COA', ...seqOrder.filter((s) => s !== 'DL' && s !== 'COA')]
    : seqOrder.filter((s) => s !== 'COA');

  let activeSeqCode = orderedWithOptional[orderedWithOptional.length - 1] || 'DL';
  for (const code of orderedWithOptional) {
    const subStats = progress.bySubject[code as keyof typeof progress.bySubject];
    if (subStats && subStats.progressPct < 100) {
      activeSeqCode = code;
      break;
    }
  }
  const activeMeta =
    SUBJECT_METADATA[activeSeqCode as keyof typeof SUBJECT_METADATA] ||
    SUBJECT_METADATA.DL;

  // FSRS Revision summary
  const ranked = rankAndCapRevisions(
    topicDtos,
    asOfDate,
    user.sprintConfig.dailyReviewCap || 20
  );
  const activeRevisionTopics = topicDtos.filter(
    (t) => t.status === 'IN_REVISION' || t.status === 'MASTERED'
  );
  const meanR =
    activeRevisionTopics.length > 0
      ? activeRevisionTopics.reduce((sum, t) => {
          const elapsed = t.fsrs.lastReviewedAt
            ? diffDays(t.fsrs.lastReviewedAt, asOfDate)
            : 0;
          return sum + computeRetrievability(elapsed, t.fsrs.stabilityDays);
        }, 0) / activeRevisionTopics.length
      : 1;

  // Daily time-split prescription
  const dailyTimeSplit =
    effectiveStudyMode === 'MVD'
      ? {
          track1MathsGaMin: 20,
          track2Bucket1Min: 0,
          track3SequentialMin: 0,
          fsrsRevisionsMin: 40,
          totalPlannedMin: 60,
        }
      : sprintActive && sprintDayNumber >= 14
        ? {
            track1MathsGaMin: 90,
            track2Bucket1Min: 90,
            track3SequentialMin: 60,
            fsrsRevisionsMin: 180,
            totalPlannedMin: 420,
          }
        : {
            track1MathsGaMin: 90,
            track2Bucket1Min: 90,
            track3SequentialMin: 210,
            fsrsRevisionsMin: 75,
            totalPlannedMin: 465,
          };

  // Top-3 Highest ROI Topics
  const roiCandidates = topicDtos
    .filter((t) => {
      if (t.syllabusStatus === 'REMOVED_2027') return false;
      if (!enableCOA && t.subjectCode === 'COA') return false;
      return true;
    })
    .map((t) => {
      const dualBoost = t.paperTags.length === 2 ? 1.35 : 1.0;
      const statusNeed =
        t.status === 'NOT_STARTED'
          ? 1.15
          : t.status === 'IN_PROGRESS'
            ? 1.25
            : (6 - t.confidence) * 0.25;
      const roiScore = Number((t.examWeight * dualBoost * statusNeed).toFixed(2));
      const reason =
        t.paperTags.length === 2
          ? `Shared CS+DA high-yield node (${t.examWeight}w)`
          : t.status === 'NOT_STARTED'
            ? `Unstarted ${t.subjectCode} core (${t.examWeight}w)`
            : `Low confidence (${t.confidence}/5) in ${t.subjectCode}`;
      return {
        topicId: t._id || t.clientUuid,
        title: t.title,
        subjectCode: t.subjectCode,
        paperTags: t.paperTags,
        examWeight: t.examWeight,
        reason,
        roiScore,
      };
    })
    .sort((a, b) => b.roiScore - a.roiScore)
    .slice(0, 3);

  // Calibration alerts
  const calib = computeCalibrationSummary(topicDtos);
  const illusionTopics = calib.items
    .filter((i) => i.quadrant === 'ILLUSION_OF_COMPETENCE')
    .slice(0, 4)
    .map((i) => ({
      topicId: i.topicId,
      title: i.title,
      subjectCode: i.subjectCode,
      gap: Math.round((i.calibrationGap || 0) * 100),
    }));

  // #1 Mock Error Fix
  const bucketTotals: Record<string, number> = {
    CONCEPT: 0,
    CALC_VCALC: 0,
    READING_UNIT: 0,
    TIME_EGO: 0,
  };
  for (const m of mocks) {
    for (const err of m.errorLogs || []) {
      bucketTotals[err.bucket] = (bucketTotals[err.bucket] || 0) + (err.marksLost || 0);
    }
  }
  const topBucketEntry = Object.entries(bucketTotals).sort((a, b) => b[1] - a[1])[0];
  const errorAdviceMap: Record<string, string> = {
    CONCEPT: 'Run 3-min Blurting + re-solve 5 Red-Star PYQs on weakest concept before next mock.',
    CALC_VCALC:
      'Practice 15 postfix drills on the TCS iON Virtual Calculator & retain D+2 digits in MS/MR.',
    READING_UNIT:
      'Underline units, 0/1-based indexing, and NOT/FALSE keywords twice on every question.',
    TIME_EGO:
      'Enforce the 3-minute Ego Alarm in Pass 1 and switch immediately when stuck.',
  };
  const topErrorFix =
    topBucketEntry && topBucketEntry[1] > 0
      ? {
          bucket: topBucketEntry[0],
          marksLost: Number(topBucketEntry[1].toFixed(2)),
          advice: errorAdviceMap[topBucketEntry[0]],
        }
      : null;

  // Burnout Radar
  const signals: string[] = [];
  const recentLogs = [...wellbeingLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const highHoursDays = recentLogs.filter(
    (l) => l.focusSessions.reduce((s, f) => s + f.durationMin, 0) > 600
  ).length;
  if (highHoursDays >= 3) {
    signals.push('3+ consecutive days above 10 focus hours.');
  }
  const latestLog = recentLogs[0];
  if (latestLog?.sleepHours !== undefined && latestLog.sleepHours < 6.5) {
    signals.push(`Low sleep logged (${latestLog.sleepHours}h < 6.5h consolidation floor).`);
  }
  if (latestLog?.energyRating !== undefined && latestLog.energyRating <= 2) {
    signals.push('Low daily energy rating reported.');
  }
  if (latestLog?.anxietyRating !== undefined && latestLog.anxietyRating >= 4) {
    signals.push('Elevated anxiety rating — try the 60s Physiological Sigh reset.');
  }

  const riskLevel =
    signals.length >= 2 ? 'HIGH' : signals.length === 1 ? 'ELEVATED' : 'LOW';

  // Exam Score Projection
  const csMocks = mocks.filter((m) => m.paper === 'CS').sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  const daMocks = mocks.filter((m) => m.paper === 'DA').sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  const csTarget = user.examTargets.find((e) => e.code === 'CS')?.targetScore || 800;
  const daTarget = user.examTargets.find((e) => e.code === 'DA')?.targetScore || 780;

  // Cold re-solve & unresolved doubts
  const coldResolveDueCount = pyqs.filter(
    (p) => p.starredCount > 0 && !p.resolvedAt && p.nextResolveAt && p.nextResolveAt.slice(0, 10) <= asOfDate
  ).length;

  const nowMs = Date.now();
  let unresolvedDoubtsOver24h = 0;
  for (const log of wellbeingLogs) {
    for (const d of log.doubts || []) {
      if (!d.resolvedAt && nowMs - new Date(d.createdAt).getTime() > 24 * 3600 * 1000) {
        unresolvedDoubtsOver24h += 1;
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    asOfDate,
    phase: flexibleStrategy ? 'STRATEGY' : sprintActive ? 'SPRINT' : 'CONSOLIDATION',
    sprintDayNumber,
    studyMode: effectiveStudyMode,
    daysUntilExams,
    activeSequentialSubject: {
      code: activeMeta.code,
      name: activeMeta.name,
      revisionBadge: activeMeta.revisionBadge,
    },
    dailyTimeSplit,
    progress,
    revisionSummary: {
      mandatoryCount: ranked.mandatory.length,
      overflowCount: ranked.overflow.length,
      totalDue: ranked.totalDue,
      meanRetrievabilityPct: Number((meanR * 100).toFixed(1)),
    },
    top3RoiTopics: roiCandidates,
    calibrationAlerts: {
      brierAnalog: calib.brierAnalog,
      illusionTopics,
    },
    topErrorFix,
    burnoutRadar: {
      riskLevel,
      signals,
      recommendMvd: riskLevel === 'HIGH',
    },
    examScoreProjection: {
      csProjectedScore: csMocks[0]?.projectedGateScore ?? null,
      csTargetScore: csTarget,
      daProjectedScore: daMocks[0]?.projectedGateScore ?? null,
      daTargetScore: daTarget,
    },
    warnings: {
      coaRescueActive: enableCOA,
      coaMessage: enableCOA
        ? null
        : 'COA Rescue Module (+7.3 avg CS marks) is currently disabled to preserve your 8-subject sprint chain. Enable right after Digital Logic if targeting 65+ CS marks.',
      syllabus2027GuardNote:
        '2027 CN Cuts active: Skip UDP, ARP, DHCP, ICMP, SMTP, FTP & OSI framing PYQs. DL now requires explicit K-Map & Quine-McCluskey tabular minimization.',
    },
    coldResolveDueCount,
    unresolvedDoubtsOver24h,
  };
}
