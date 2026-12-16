import { clamp } from './fsrs.js';
import { MockBreakdownSchema, PaperCode, SubjectCode, TopicNodeDTO } from './schemas.js';
import { SUBJECT_METADATA } from './syllabus2027.js';
import { z } from 'zod';

export type MockBreakdown = z.infer<typeof MockBreakdownSchema>;

export interface ScoreCalibrationParams {
  Mq: number;
  Mt: number;
}

export const DEFAULT_SCORE_CALIBRATION: Record<PaperCode, ScoreCalibrationParams> = {
  CS: { Mq: 30.0, Mt: 77.01 },
  DA: { Mq: 26.4, Mt: 72.01 },
};

export function computeMockMetrics(
  breakdown: MockBreakdown,
  maxMarks: number,
  paper: PaperCode,
  calibration?: ScoreCalibrationParams
): {
  netMarks: number;
  negativeTax: number;
  accuracyPct: number;
  projectedGateScore: number;
  guessHitRatePct: number | null;
  totalAttempted: number;
  totalCorrect: number;
} {
  const positiveMarks =
    breakdown.c1 + 2 * breakdown.c2 + breakdown.msqMarks + breakdown.natMarks;
  const negativeTax = Number((breakdown.w1 / 3 + (2 * breakdown.w2) / 3).toFixed(2));
  const netMarks = Number((positiveMarks - negativeTax).toFixed(2));

  const totalCorrect =
    breakdown.c1 + breakdown.c2 + breakdown.msqCorrect + breakdown.natCorrect;
  const totalWrong =
    breakdown.w1 + breakdown.w2 + breakdown.msqWrong + breakdown.natWrong;
  const totalAttempted = totalCorrect + totalWrong;
  const accuracyPct =
    totalAttempted > 0 ? Number(((totalCorrect / totalAttempted) * 100).toFixed(1)) : 0;

  // Normalize to 100-mark scale when calculating projected GATE score for topic/subject mocks
  const scaledMarks100 = maxMarks > 0 ? (netMarks / maxMarks) * 100 : netMarks;
  const params = calibration || DEFAULT_SCORE_CALIBRATION[paper];
  const projectedGateScore = computeProjectedGateScore(scaledMarks100, params);

  const guessHitRatePct =
    breakdown.guessedAttempted > 0
      ? Number(((breakdown.guessedCorrect / breakdown.guessedAttempted) * 100).toFixed(1))
      : null;

  return {
    netMarks,
    negativeTax,
    accuracyPct,
    projectedGateScore,
    guessHitRatePct,
    totalAttempted,
    totalCorrect,
  };
}

export function computeProjectedGateScore(
  marksOutOf100: number,
  params: ScoreCalibrationParams
): number {
  const denom = Math.max(1, params.Mt - params.Mq);
  const raw = 350 + (550 * (marksOutOf100 - params.Mq)) / denom;
  return Math.round(clamp(raw, 0, 1000));
}

export function computeGuessEV(
  eliminatedOptions: 0 | 1 | 2 | 3,
  questionMarks: 1 | 2
): { winProb: number; evMarks: number; verdict: string } {
  const remainingOptions = 4 - eliminatedOptions;
  const winProb = 1 / remainingOptions;
  const penalty = questionMarks === 1 ? 1 / 3 : 2 / 3;
  const ev = winProb * questionMarks - (1 - winProb) * penalty;
  const evMarks = Number(ev.toFixed(3));
  let verdict = 'Break-even (skip if uncertain)';
  if (evMarks > 0.05) verdict = 'Positive EV (+EV)';
  else if (evMarks < -0.01) verdict = 'Negative EV (-EV)';
  return { winProb: Number(winProb.toFixed(3)), evMarks, verdict };
}

export function computeDualPaperProgress(
  topics: TopicNodeDTO[],
  enableCOA = false
): {
  csProgressPct: number;
  daProgressPct: number;
  bySubject: Record<
    SubjectCode,
    {
      totalTopics: number;
      completedTopics: number;
      masteredTopics: number;
      progressPct: number;
      avgConfidence: number;
    }
  >;
  sharedOverlapCount: number;
} {
  const activeTopics = topics.filter((t) => {
    if (t.syllabusStatus === 'REMOVED_2027') return false;
    if (!enableCOA && t.subjectCode === 'COA') return false;
    return true;
  });

  const isDone = (t: TopicNodeDTO) =>
    t.status === 'IN_REVISION' || t.status === 'MASTERED';

  const calcPaperPct = (paper: PaperCode) => {
    const relevant = activeTopics.filter((t) => t.paperTags.includes(paper));
    const totalWeight = relevant.reduce((s, t) => s + (t.examWeight || 1), 0);
    if (totalWeight === 0) return 0;
    const doneWeight = relevant
      .filter(isDone)
      .reduce((s, t) => s + (t.examWeight || 1), 0);
    return Number(((doneWeight / totalWeight) * 100).toFixed(1));
  };

  const subjectCodes = Object.keys(SUBJECT_METADATA) as SubjectCode[];
  const bySubject = {} as Record<
    SubjectCode,
    {
      totalTopics: number;
      completedTopics: number;
      masteredTopics: number;
      progressPct: number;
      avgConfidence: number;
    }
  >;

  for (const code of subjectCodes) {
    const subTopics = activeTopics.filter((t) => t.subjectCode === code);
    const completed = subTopics.filter(isDone).length;
    const mastered = subTopics.filter((t) => t.status === 'MASTERED').length;
    const avgConfidence =
      subTopics.length > 0
        ? Number(
            (subTopics.reduce((s, t) => s + t.confidence, 0) / subTopics.length).toFixed(2)
          )
        : 0;
    bySubject[code] = {
      totalTopics: subTopics.length,
      completedTopics: completed,
      masteredTopics: mastered,
      progressPct:
        subTopics.length > 0
          ? Number(((completed / subTopics.length) * 100).toFixed(1))
          : 0,
      avgConfidence,
    };
  }

  const sharedOverlapCount = activeTopics.filter(
    (t) => t.paperTags.includes('CS') && t.paperTags.includes('DA') && isDone(t)
  ).length;

  return {
    csProgressPct: calcPaperPct('CS'),
    daProgressPct: calcPaperPct('DA'),
    bySubject,
    sharedOverlapCount,
  };
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  xpBonus: number;
  unlocked: boolean;
  isSecret?: boolean;
  progress: number;
  target: number;
  iconAsset: string;
  completionTag: string;
}

export interface ProgressMilestone {
  id: string;
  title: string;
  requirementLabel: string;
  rewardXp: number;
  rewardGold: number;
  completionTag: string;
  unlocked: boolean;
  claimed: boolean;
  progressPct: number;
}

export interface WeeklyBossState {
  tier: number;
  name: string;
  maxHp: number;
  currentHp: number;
  damageDealt: number;
  defeatedCount: number;
}

export interface GamificationStats {
  totalXp: number;
  goldEarned: number;
  goldSpent: number;
  goldBalance: number;
  level: number;
  rankTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPct: number;
  comboMultiplier: number;
  doubleXpActiveToday: boolean;
  achievements: AchievementBadge[];
  milestones: ProgressMilestone[];
  weeklyBoss: WeeklyBossState;
}

export function computeGamificationStats(params: {
  completedTargetsCount: number;
  topics: TopicNodeDTO[];
  totalPyqsSolved: number;
  totalPyqsCorrect: number;
  mocks: { tier: string; negativeTax: number; errorLogs?: { bucket: string }[] }[];
  completedFocusCount: number;
  streakDays: number;
  resolvedDoubtsCount?: number;
  resolvedStarsCount?: number;
  sighCount?: number;
  hasOffPeakFocus?: boolean;
  claimedMilestones?: string[];
  goldSpent?: number;
  doubleXpActiveToday?: boolean;
  csProgressPct?: number;
  daProgressPct?: number;
}): GamificationStats {
  const {
    completedTargetsCount,
    topics,
    totalPyqsSolved,
    totalPyqsCorrect,
    mocks,
    completedFocusCount,
    streakDays,
    resolvedDoubtsCount = 0,
    resolvedStarsCount = 0,
    sighCount = 0,
    hasOffPeakFocus = false,
    claimedMilestones = [],
    goldSpent = 0,
    doubleXpActiveToday = false,
    csProgressPct = 0,
    daProgressPct = 0,
  } = params;

  const baseCombo =
    streakDays >= 7 ? 1.5 : streakDays >= 3 ? 1.25 : streakDays >= 1 ? 1.1 : 1.0;
  const comboMultiplier = doubleXpActiveToday ? Number((baseCombo * 2).toFixed(2)) : baseCombo;

  const totalReviews = topics.reduce((s, t) => s + (t.fsrs?.reviewCount || 0), 0);
  const masteredCount = topics.filter((t) => t.status === 'MASTERED').length;
  const sharedActiveCount = topics.filter(
    (t) =>
      t.paperTags.includes('CS') &&
      t.paperTags.includes('DA') &&
      (t.status === 'IN_REVISION' || t.status === 'MASTERED')
  ).length;

  const mockXp = mocks.reduce(
    (s, m) => s + (m.tier === 'FULL_LENGTH' ? 350 : 150),
    0
  );

  const zeroEgoMocks = mocks.filter(
    (m) => !(m.errorLogs || []).some((e) => e.bucket === 'TIME_EGO')
  ).length;

  const achievements: AchievementBadge[] = [
    {
      id: 'FIRST_QUEST',
      title: 'Quest Initiated',
      description: 'Complete your first manual study target',
      xpBonus: 75,
      unlocked: completedTargetsCount >= 1,
      progress: Math.min(1, completedTargetsCount),
      target: 1,
      iconAsset: '/assets/badge-quest-seal.jpg',
      completionTag: 'Quest Pioneer',
    },
    {
      id: 'RECALL_SPARK',
      title: 'Memory Shield',
      description: 'Clear 5+ FSRS active-recall reviews',
      xpBonus: 120,
      unlocked: totalReviews >= 5,
      progress: Math.min(5, totalReviews),
      target: 5,
      iconAsset: '/assets/badge-quest-seal.jpg',
      completionTag: 'Recall Guardian',
    },
    {
      id: 'PYQ_HUNTER',
      title: 'PYQ Slayer',
      description: 'Solve 50+ Past Year Questions',
      xpBonus: 150,
      unlocked: totalPyqsSolved >= 50,
      progress: Math.min(50, totalPyqsSolved),
      target: 50,
      iconAsset: '/assets/badge-boss-slayer.jpg',
      completionTag: 'Archive Hunter',
    },
    {
      id: 'MOCK_SURVIVOR',
      title: 'Arena Veteran',
      description: 'Complete and debrief a timed mock',
      xpBonus: 180,
      unlocked: mocks.length >= 1,
      progress: Math.min(1, mocks.length),
      target: 1,
      iconAsset: '/assets/badge-boss-slayer.jpg',
      completionTag: 'Arena Challenger',
    },
    {
      id: 'ZERO_TAX_SNIPER',
      title: 'Disciplined Sniper',
      description: 'Finish a mock with <= 1.5 negative-mark tax',
      xpBonus: 200,
      unlocked: mocks.some((m) => m.negativeTax <= 1.5),
      progress: mocks.some((m) => m.negativeTax <= 1.5) ? 1 : 0,
      target: 1,
      iconAsset: '/assets/badge-boss-slayer.jpg',
      completionTag: 'Precision Sniper',
    },
    {
      id: 'DUAL_SYNERGY',
      title: 'Double-Credit Tactician',
      description: 'Advance 3+ Shared CS+DA nodes',
      xpBonus: 140,
      unlocked: sharedActiveCount >= 3,
      progress: Math.min(3, sharedActiveCount),
      target: 3,
      iconAsset: '/assets/badge-grandmaster-crown.jpg',
      completionTag: 'Dual Strategist',
    },
    {
      id: 'DEEP_MONK',
      title: 'Ultradian Monk',
      description: 'Finish 3+ deep-focus blocks',
      xpBonus: 130,
      unlocked: completedFocusCount >= 3,
      progress: Math.min(3, completedFocusCount),
      target: 3,
      iconAsset: '/assets/badge-quest-seal.jpg',
      completionTag: 'Flow Monk',
    },
    {
      id: 'COLD_RESOLVER',
      title: 'Cold Re-Solve Master',
      description: 'Clear 3+ Red-Star tricky problems cold',
      xpBonus: 160,
      unlocked: resolvedStarsCount >= 3,
      progress: Math.min(3, resolvedStarsCount),
      target: 3,
      iconAsset: '/assets/badge-boss-slayer.jpg',
      completionTag: 'Red-Star Conqueror',
    },
    {
      id: 'DOUBT_BUSTER',
      title: '24h Doubt Buster',
      description: 'Resolve 3+ blockers inside Doubt Diary',
      xpBonus: 125,
      unlocked: resolvedDoubtsCount >= 3,
      progress: Math.min(3, resolvedDoubtsCount),
      target: 3,
      iconAsset: '/assets/badge-quest-seal.jpg',
      completionTag: 'Clarity Seeker',
    },
    // Secret Mystery Badges
    {
      id: 'SECRET_ZEN',
      title: 'Zen Breath',
      description: 'Use the 60s Physiological Sigh to calm exam nerves',
      xpBonus: 90,
      unlocked: sighCount >= 1,
      isSecret: true,
      progress: Math.min(1, sighCount),
      target: 1,
      iconAsset: '/assets/badge-grandmaster-crown.jpg',
      completionTag: 'Stoic Mind',
    },
    {
      id: 'SECRET_OWL_DAWN',
      title: 'Dawn / Owl Warrior',
      description: 'Log a deep-focus session before 7 AM or after 10 PM',
      xpBonus: 110,
      unlocked: hasOffPeakFocus,
      isSecret: true,
      progress: hasOffPeakFocus ? 1 : 0,
      target: 1,
      iconAsset: '/assets/badge-grandmaster-crown.jpg',
      completionTag: 'Relentless Scholar',
    },
    {
      id: 'SECRET_NO_EGO',
      title: 'Zero-Ego Tactician',
      description: 'Complete 3+ mocks with zero TIME_EGO sunk-cost traps',
      xpBonus: 220,
      unlocked: zeroEgoMocks >= 3,
      isSecret: true,
      progress: Math.min(3, zeroEgoMocks),
      target: 3,
      iconAsset: '/assets/badge-grandmaster-crown.jpg',
      completionTag: 'Ego-Free Strategist',
    },
  ];

  // Weekly Boss Progression
  const totalBossDamage =
    completedTargetsCount * 60 +
    totalReviews * 40 +
    totalPyqsSolved * 5 +
    mocks.length * 180 +
    completedFocusCount * 50;

  const bossTiers = [
    { name: 'Procrastination Imp', hp: 500 },
    { name: 'Negative-Tax Hydra', hp: 1200 },
    { name: 'Syllabus Leviathan', hp: 2500 },
    { name: 'GATE Rank Dragon', hp: 4500 },
  ];
  let remDamage = totalBossDamage;
  let bossTierIdx = 0;
  let defeatedCount = 0;
  while (bossTierIdx < bossTiers.length - 1 && remDamage >= bossTiers[bossTierIdx].hp) {
    remDamage -= bossTiers[bossTierIdx].hp;
    bossTierIdx += 1;
    defeatedCount += 1;
  }
  const activeBoss = bossTiers[bossTierIdx];
  const currentHp = Math.max(0, activeBoss.hp - remDamage);
  if (bossTierIdx === bossTiers.length - 1 && currentHp === 0) {
    defeatedCount = bossTiers.length;
  }

  const weeklyBoss: WeeklyBossState = {
    tier: bossTierIdx + 1,
    name: activeBoss.name,
    maxHp: activeBoss.hp,
    currentHp,
    damageDealt: Math.min(activeBoss.hp, remDamage),
    defeatedCount,
  };

  // Pre-milestone XP so milestone chests can check level
  const badgeXp = achievements.reduce((s, a) => s + (a.unlocked ? a.xpBonus : 0), 0);
  const baseXp =
    completedTargetsCount * 50 +
    totalReviews * 35 +
    totalPyqsSolved * 3 +
    totalPyqsCorrect * 2 +
    mockXp +
    completedFocusCount * 60 +
    masteredCount * 120 +
    resolvedDoubtsCount * 40 +
    resolvedStarsCount * 45 +
    sighCount * 15;

  const preChestXp = Math.round(baseXp * comboMultiplier) + badgeXp;
  const preLevel = Math.floor(Math.sqrt(preChestXp / 100)) + 1;
  const peakPaperPct = Math.max(csProgressPct, daProgressPct);

  const milestoneDefs: Omit<ProgressMilestone, 'claimed'>[] = [
    {
      id: 'ms-lv2',
      title: 'Initiate Chest (Level 2)',
      requirementLabel: 'Reach Aspirant Level 2',
      rewardXp: 100,
      rewardGold: 75,
      completionTag: 'Verified Initiate',
      unlocked: preLevel >= 2,
      progressPct: Math.min(100, Math.round((preChestXp / 100) * 100)),
    },
    {
      id: 'ms-lv4',
      title: 'Ranger Cache (Level 4)',
      requirementLabel: 'Reach Aspirant Level 4',
      rewardXp: 200,
      rewardGold: 150,
      completionTag: 'Field Ranger',
      unlocked: preLevel >= 4,
      progressPct: Math.min(100, Math.round((preChestXp / 900) * 100)),
    },
    {
      id: 'ms-25pct',
      title: 'Quarter-Syllabus Vault',
      requirementLabel: 'Reach 25% CS or DA Mastery',
      rewardXp: 250,
      rewardGold: 180,
      completionTag: 'Quarter Conqueror',
      unlocked: peakPaperPct >= 25,
      progressPct: Math.min(100, Math.round((peakPaperPct / 25) * 100)),
    },
    {
      id: 'ms-50pct',
      title: 'Halfway Citadel Chest',
      requirementLabel: 'Reach 50% CS or DA Mastery',
      rewardXp: 400,
      rewardGold: 300,
      completionTag: 'Halfway Titan',
      unlocked: peakPaperPct >= 50,
      progressPct: Math.min(100, Math.round((peakPaperPct / 50) * 100)),
    },
    {
      id: 'ms-pyq100',
      title: 'Centurion PYQ Armory',
      requirementLabel: 'Solve 100+ PYQs across subjects',
      rewardXp: 300,
      rewardGold: 220,
      completionTag: 'PYQ Centurion',
      unlocked: totalPyqsSolved >= 100,
      progressPct: Math.min(100, totalPyqsSolved),
    },
    {
      id: 'ms-boss1',
      title: 'Boss Slayer Spoils',
      requirementLabel: 'Defeat 1+ Weekly Strategy Boss',
      rewardXp: 250,
      rewardGold: 200,
      completionTag: 'Boss Slayer',
      unlocked: defeatedCount >= 1,
      progressPct: defeatedCount >= 1 ? 100 : Math.min(99, Math.round((remDamage / 500) * 100)),
    },
  ];

  const milestones: ProgressMilestone[] = milestoneDefs.map((m) => ({
    ...m,
    claimed: claimedMilestones.includes(m.id),
  }));

  const claimedXp = milestones
    .filter((m) => m.claimed)
    .reduce((s, m) => s + m.rewardXp, 0);
  const claimedGold = milestones
    .filter((m) => m.claimed)
    .reduce((s, m) => s + m.rewardGold, 0);

  const totalXp = preChestXp + claimedXp;
  const goldEarned = Math.round(totalXp * 0.4) + claimedGold;
  const goldBalance = Math.max(0, goldEarned - goldSpent);

  const level = Math.floor(Math.sqrt(totalXp / 100)) + 1;
  const currentLevelFloor = 100 * Math.pow(level - 1, 2);
  const nextLevelFloor = 100 * Math.pow(level, 2);
  const span = Math.max(100, nextLevelFloor - currentLevelFloor);
  const xpIntoLevel = totalXp - currentLevelFloor;
  const levelProgressPct = Math.min(100, Math.round((xpIntoLevel / span) * 100));

  const rankTitle =
    level >= 12
      ? 'GATE Grandmaster'
      : level >= 8
        ? 'IIT Rank Challenger'
        : level >= 5
          ? 'Systems Paladin'
          : level >= 3
            ? 'Algorithm Ranger'
            : 'Apprentice Tactician';

  return {
    totalXp,
    goldEarned,
    goldSpent,
    goldBalance,
    level,
    rankTitle,
    xpIntoLevel,
    xpForNextLevel: span,
    levelProgressPct,
    comboMultiplier,
    doubleXpActiveToday,
    achievements,
    milestones,
    weeklyBoss,
  };
}
