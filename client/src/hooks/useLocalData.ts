import { useLiveQuery } from 'dexie-react-hooks';
import {
  computeCalibrationSummary,
  computeDualPaperProgress,
  computeGamificationStats,
  computeRetrievability,
  diffDays,
  isSprintActiveOnDate,
  rankAndCapRevisions,
  SUBJECT_METADATA,
} from '@gate-os/shared';
import { db } from '../db/dexieDb.js';

export function useTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function useGateDashboardData() {
  const today = useTodayDate();
  const settings = useLiveQuery(() => db.settings.get('active'), []);
  const topics = useLiveQuery(() => db.topics.toArray(), []) || [];
  const targets = useLiveQuery(() => db.targets.toArray(), []) || [];
  const pyqs = useLiveQuery(() => db.pyqs.toArray(), []) || [];
  const mocks = useLiveQuery(() => db.mocks.toArray(), []) || [];
  const wellbeingLogs = useLiveQuery(() => db.wellbeing.toArray(), []) || [];
  const todayWellbeing = wellbeingLogs.find((w) => w.date === today);

  const sprintConfig = settings?.sprintConfig;
  const startDate = sprintConfig?.startDate || today;
  const totalDays = sprintConfig?.totalDays || 60;
  const flexibleStrategy = sprintConfig?.planningStyle !== 'INTENSIVE_BLOCK';
  const enableCOA = Boolean(sprintConfig?.enableCOA);
  const dailyCap = sprintConfig?.dailyReviewCap || 20;

  const sprintActive = !flexibleStrategy && isSprintActiveOnDate(today, startDate, totalDays);
  const sprintDayNumber = Math.max(1, Math.floor(diffDays(startDate, today)) + 1);
  const effectiveStudyMode =
    sprintConfig?.studyMode === 'MVD'
      ? 'MVD'
      : flexibleStrategy
        ? 'STRATEGY'
        : sprintActive
          ? 'SPRINT'
          : 'CONSOLIDATION';

  const progress = computeDualPaperProgress(topics, enableCOA);
  const rankedRevisions = rankAndCapRevisions(topics, today, dailyCap);

  const activeRevisionTopics = topics.filter(
    (t) => t.status === 'IN_REVISION' || t.status === 'MASTERED'
  );
  const meanRetrievabilityPct =
    activeRevisionTopics.length > 0
      ? Number(
          (
            (activeRevisionTopics.reduce((sum, t) => {
              const elapsed = t.fsrs.lastReviewedAt
                ? diffDays(t.fsrs.lastReviewedAt, today)
                : 0;
              return sum + computeRetrievability(elapsed, t.fsrs.stabilityDays);
            }, 0) /
              activeRevisionTopics.length) *
            100
          ).toFixed(1)
        )
      : 100;

  const calibration = computeCalibrationSummary(topics);

  // Sequential active subject
  const seqOrder = sprintConfig?.sequentialOrder || [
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
  const activeSeqMeta =
    SUBJECT_METADATA[activeSeqCode as keyof typeof SUBJECT_METADATA] || SUBJECT_METADATA.DL;

  // Top 3 ROI topics
  const top3RoiTopics = topics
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
      return { topic: t, roiScore };
    })
    .sort((a, b) => b.roiScore - a.roiScore)
    .slice(0, 3);

  // Error bucket aggregation
  const errorBuckets: Record<'CONCEPT' | 'CALC_VCALC' | 'READING_UNIT' | 'TIME_EGO', number> = {
    CONCEPT: 0,
    CALC_VCALC: 0,
    READING_UNIT: 0,
    TIME_EGO: 0,
  };
  let guessedAttempted = 0;
  let guessedCorrect = 0;
  let totalNegativeTax = 0;

  for (const m of mocks) {
    guessedAttempted += m.breakdown?.guessedAttempted || 0;
    guessedCorrect += m.breakdown?.guessedCorrect || 0;
    totalNegativeTax += m.negativeTax || 0;
    for (const err of m.errorLogs || []) {
      errorBuckets[err.bucket] += err.marksLost || 0;
    }
  }

  const topErrorBucket = Object.entries(errorBuckets).sort((a, b) => b[1] - a[1])[0];

  // Burnout radar
  const recentLogs = [...wellbeingLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const burnoutSignals: string[] = [];
  if (
    recentLogs.filter((l) => l.focusSessions.reduce((s, f) => s + f.durationMin, 0) > 600)
      .length >= 3
  ) {
    burnoutSignals.push('3+ consecutive days > 10h focus');
  }
  if (recentLogs[0]?.sleepHours !== undefined && recentLogs[0].sleepHours < 6.5) {
    burnoutSignals.push(`Sleep ${recentLogs[0].sleepHours}h < 6.5h consolidation floor`);
  }
  if (recentLogs[0]?.energyRating !== undefined && recentLogs[0].energyRating <= 2) {
    burnoutSignals.push('Low daily energy rating');
  }
  if (recentLogs[0]?.anxietyRating !== undefined && recentLogs[0].anxietyRating >= 4) {
    burnoutSignals.push('Elevated anxiety rating');
  }

  const coldResolveQueue = pyqs.filter(
    (p) => p.starredCount > 0 && !p.resolvedAt
  );

  const completedTargetsCount = targets.filter((t) => t.isCompleted).length;
  const totalPyqsSolved = pyqs.reduce((s, p) => s + p.countSolved, 0);
  const totalPyqsCorrect = pyqs.reduce((s, p) => s + p.countCorrect, 0);
  const resolvedStarsCount = pyqs.filter((p) => p.starredCount > 0 && Boolean(p.resolvedAt)).length;
  const completedFocusCount = wellbeingLogs.reduce(
    (s, w) => s + (w.focusSessions || []).filter((f) => f.completed).length,
    0
  );
  const resolvedDoubtsCount = wellbeingLogs.reduce(
    (s, w) => s + (w.doubts || []).filter((d) => Boolean(d.resolvedAt)).length,
    0
  );
  const sighCount = wellbeingLogs.reduce((s, w) => s + (w.sighCount || 0), 0);
  const hasOffPeakFocus = wellbeingLogs.some((w) =>
    (w.focusSessions || []).some((f) => {
      const hr = Number((f.timeOfDayBucket || '12:00').slice(0, 2));
      return hr < 7 || hr >= 22;
    })
  );
  const gamProfile = settings?.gamificationProfile;
  const gamification = computeGamificationStats({
    completedTargetsCount,
    topics,
    totalPyqsSolved,
    totalPyqsCorrect,
    mocks,
    completedFocusCount,
    streakDays: settings?.streak.current || 0,
    resolvedDoubtsCount,
    resolvedStarsCount,
    sighCount,
    hasOffPeakFocus,
    claimedMilestones: gamProfile?.claimedMilestones || [],
    goldSpent: gamProfile?.goldSpent || 0,
    doubleXpActiveToday: gamProfile?.doubleXpActiveDate === today,
    csProgressPct: progress.csProgressPct,
    daProgressPct: progress.daProgressPct,
  });

  return {
    today,
    settings,
    topics,
    targets,
    todayTargets: targets.filter((t) => t.targetDate === today),
    pyqs,
    mocks: [...mocks].sort((a, b) => b.takenAt.localeCompare(a.takenAt)),
    wellbeingLogs,
    todayWellbeing,
    flexibleStrategy,
    sprintActive,
    sprintDayNumber,
    effectiveStudyMode,
    gamification,
    progress,
    rankedRevisions,
    meanRetrievabilityPct,
    calibration,
    activeSeqMeta,
    orderedSequentialSubjects: orderedWithOptional,
    top3RoiTopics,
    errorBuckets,
    topErrorBucket,
    guessStats: {
      guessedAttempted,
      guessedCorrect,
      hitRatePct:
        guessedAttempted > 0
          ? Number(((guessedCorrect / guessedAttempted) * 100).toFixed(1))
          : null,
      totalNegativeTax: Number(totalNegativeTax.toFixed(2)),
    },
    burnoutSignals,
    burnoutRisk:
      burnoutSignals.length >= 2 ? 'HIGH' : burnoutSignals.length === 1 ? 'ELEVATED' : 'LOW',
    coldResolveQueue,
  };
}
