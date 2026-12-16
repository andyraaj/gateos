import { ConfidenceLevel, FsrsState, TopicNodeDTO } from './schemas.js';

export const INITIAL_STABILITY_BY_CONFIDENCE: Record<ConfidenceLevel, number> = {
  1: 0.7,
  2: 1.0,
  3: 1.5,
  4: 2.5,
  5: 4.0,
};

export const INITIAL_DUE_OFFSET_BY_CONFIDENCE: Record<ConfidenceLevel, number> = {
  1: 1,
  2: 1,
  3: 1,
  4: 2,
  5: 3,
};

export const STABILITY_MULTIPLIER_BY_CONFIDENCE: Record<ConfidenceLevel, number> = {
  1: 1.2,
  2: 1.5,
  3: 2.0,
  4: 2.5,
  5: 3.2,
};

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function addDaysIsoDate(isoDateOrTimestamp: string, days: number): string {
  const dateStr = isoDateOrTimestamp.slice(0, 10);
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffDays(fromIso: string, toIso: string): number {
  const f = fromIso.slice(0, 10).split('-').map(Number);
  const t = toIso.slice(0, 10).split('-').map(Number);
  const msFrom = Date.UTC(f[0], f[1] - 1, f[2]);
  const msTo = Date.UTC(t[0], t[1] - 1, t[2]);
  return Math.max(0, (msTo - msFrom) / (1000 * 60 * 60 * 24));
}

export function computeSprintEndDate(startDate: string, totalDays = 15): string {
  return addDaysIsoDate(startDate, Math.max(0, totalDays - 1));
}

export function isSprintActiveOnDate(
  dateStr: string,
  startDate: string,
  totalDays = 15
): boolean {
  const endDate = computeSprintEndDate(startDate, totalDays);
  return dateStr.slice(0, 10) <= endDate;
}

export function initializeFsrsState(
  initialConfidence: ConfidenceLevel,
  completedAtIso: string,
  sprintStartDate: string,
  totalDays = 15,
  flexibleStrategy = false
): FsrsState {
  const completedDate = completedAtIso.slice(0, 10);
  const sprintEnd = computeSprintEndDate(sprintStartDate, totalDays);
  const sprintMode = !flexibleStrategy && completedDate <= sprintEnd;
  const stabilityDays = INITIAL_STABILITY_BY_CONFIDENCE[initialConfidence];
  const offset = INITIAL_DUE_OFFSET_BY_CONFIDENCE[initialConfidence];

  let nextReviewDate = addDaysIsoDate(completedDate, offset);
  if (sprintMode && nextReviewDate > sprintEnd) {
    nextReviewDate = sprintEnd;
  }

  return {
    stabilityDays,
    difficulty: clamp(6.5 - initialConfidence * 0.7, 1, 10),
    reviewCount: 0,
    lapses: 0,
    lastReviewedAt: completedAtIso,
    nextReviewAt: `${nextReviewDate}T08:00:00.000Z`,
  };
}

export function computeRetrievability(elapsedDays: number, stabilityDays: number): number {
  const t = Math.max(0, elapsedDays);
  const S = Math.max(0.1, stabilityDays);
  return Math.pow(1 + (19 / 81) * (t / S), -0.5);
}

export interface FsrsUpdateInput {
  current: FsrsState;
  grade: 1 | 2 | 3 | 4;
  confidence: ConfidenceLevel;
  reviewedAtIso: string;
  sprintStartDate: string;
  totalDays?: number;
  flexibleStrategy?: boolean;
}

export function computeNextFsrsState(input: FsrsUpdateInput): {
  fsrs: FsrsState;
  nextGapDays: number;
  sprintMode: boolean;
} {
  const {
    current,
    grade,
    confidence,
    reviewedAtIso,
    sprintStartDate,
    totalDays = 15,
    flexibleStrategy = false,
  } = input;
  const reviewedDate = reviewedAtIso.slice(0, 10);
  const sprintEnd = computeSprintEndDate(sprintStartDate, totalDays);
  const sprintMode = !flexibleStrategy && reviewedDate <= sprintEnd;

  let S = current.stabilityDays || INITIAL_STABILITY_BY_CONFIDENCE[confidence];
  let D = current.difficulty || 5.0;
  let lapses = current.lapses || 0;
  let nextGapDays = 1;

  if (grade === 1) {
    S = Math.max(0.5, S * 0.45);
    D = Math.min(10, D + 1.2);
    lapses += 1;
    nextGapDays = 1;
  } else {
    const mult = STABILITY_MULTIPLIER_BY_CONFIDENCE[confidence];
    S = Math.min(45, S * mult);
    D = clamp(0.15 * 5 + 0.85 * (D - 0.6 * (grade - 3)), 1, 10);
    const R_target = sprintMode ? 0.88 : 0.9;
    const rawGap = Math.round(((81 * S) / 19) * (Math.pow(R_target, -2) - 1));
    nextGapDays = clamp(rawGap, 1, sprintMode ? 5 : 14);
  }

  let nextReviewDate = addDaysIsoDate(reviewedDate, nextGapDays);
  if (sprintMode && confidence <= 3 && nextReviewDate > sprintEnd) {
    const day14 = addDaysIsoDate(sprintStartDate, Math.max(0, totalDays - 2));
    nextReviewDate = reviewedDate < day14 ? day14 : sprintEnd;
    nextGapDays = Math.max(1, Math.round(diffDays(reviewedDate, nextReviewDate)));
  }

  return {
    fsrs: {
      stabilityDays: Number(S.toFixed(3)),
      difficulty: Number(D.toFixed(3)),
      reviewCount: (current.reviewCount || 0) + 1,
      lapses,
      lastReviewedAt: reviewedAtIso,
      nextReviewAt: `${nextReviewDate}T08:00:00.000Z`,
    },
    nextGapDays,
    sprintMode,
  };
}

export function computeRiskScore(
  examWeight: number,
  retrievability: number,
  confidence: ConfidenceLevel
): number {
  const factor = 1.2 - 0.18 * confidence;
  return Number((examWeight * (1 - retrievability) * factor).toFixed(4));
}

export interface RankedRevisionItem {
  topic: TopicNodeDTO;
  retrievability: number;
  elapsedDays: number;
  riskScore: number;
  overdueDays: number;
}

export function rankAndCapRevisions(
  topics: TopicNodeDTO[],
  asOfDate: string,
  dailyCap = 20
): {
  mandatory: RankedRevisionItem[];
  overflow: RankedRevisionItem[];
  totalDue: number;
} {
  const asOfDay = asOfDate.slice(0, 10);

  const due = topics
    .filter((t) => {
      if (t.syllabusStatus === 'REMOVED_2027') return false;
      if (t.status !== 'IN_REVISION' && t.status !== 'MASTERED') return false;
      if (!t.fsrs?.nextReviewAt) return false;
      return t.fsrs.nextReviewAt.slice(0, 10) <= asOfDay;
    })
    .map((topic): RankedRevisionItem => {
      const last = topic.fsrs.lastReviewedAt || topic.fsrs.nextReviewAt || asOfDay;
      const elapsedDays = diffDays(last, asOfDay);
      const retrievability = computeRetrievability(elapsedDays, topic.fsrs.stabilityDays);
      const riskScore = computeRiskScore(
        topic.examWeight || 2.0,
        retrievability,
        topic.confidence
      );
      const overdueDays = diffDays(topic.fsrs.nextReviewAt || asOfDay, asOfDay);
      return {
        topic,
        retrievability: Number(retrievability.toFixed(4)),
        elapsedDays: Number(elapsedDays.toFixed(2)),
        riskScore,
        overdueDays: Math.round(overdueDays),
      };
    })
    .sort((a, b) => {
      if (b.riskScore !== a.riskScore) return b.riskScore - a.riskScore;
      return b.overdueDays - a.overdueDays;
    });

  const cap = clamp(dailyCap, 15, 30);
  return {
    mandatory: due.slice(0, cap),
    overflow: due.slice(cap),
    totalDue: due.length,
  };
}
