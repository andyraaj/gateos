import { describe, expect, it } from 'vitest';
import {
  GATE_2027_SYLLABUS_SEED,
  applyHypercorrectionReset,
  classifyCalibrationQuadrant,
  computeCalibrationSummary,
  computeDualPaperProgress,
  computeGamificationStats,
  computeGuessEV,
  computeMockMetrics,
  computeNextFsrsState,
  computeProjectedGateScore,
  computeRetrievability,
  evaluateTopicCalibration,
  initializeFsrsState,
  rankAndCapRevisions,
} from '../src/index.js';
import type { TopicNodeDTO } from '../src/index.js';

function makeTopic(overrides: Partial<TopicNodeDTO> = {}): TopicNodeDTO {
  return {
    clientUuid: overrides.clientUuid || 't-1',
    subjectCode: overrides.subjectCode || 'OS',
    track: overrides.track || 'T3_SEQUENTIAL',
    paperTags: overrides.paperTags || ['CS'],
    syllabusStatus: overrides.syllabusStatus || 'CORE_2027',
    title: overrides.title || 'Virtual Memory',
    examWeight: overrides.examWeight ?? 4.5,
    status: overrides.status || 'IN_REVISION',
    confidence: overrides.confidence ?? 3,
    confidenceHistory: [],
    fsrs: overrides.fsrs || {
      stabilityDays: 1.5,
      difficulty: 4.4,
      reviewCount: 0,
      lapses: 0,
      lastReviewedAt: '2026-12-16T08:00:00.000Z',
      nextReviewAt: '2026-12-17T08:00:00.000Z',
    },
    stats: overrides.stats || {
      pyqsSolved: 0,
      pyqsCorrect: 0,
      mockQsAttempted: 0,
      mockQsCorrect: 0,
    },
    microNoteMarkdown: '',
    lastBlurtingText: '',
  };
}

describe('FSRS-Ebbinghaus 15-Day Engine', () => {
  it('initializes stability and due offset based on initial confidence', () => {
    const s1 = initializeFsrsState(1, '2026-12-16T09:00:00.000Z', '2026-12-16', 15);
    expect(s1.stabilityDays).toBe(0.7);
    expect(s1.nextReviewAt?.slice(0, 10)).toBe('2026-12-17');

    const s5 = initializeFsrsState(5, '2026-12-16T09:00:00.000Z', '2026-12-16', 15);
    expect(s5.stabilityDays).toBe(4.0);
    expect(s5.nextReviewAt?.slice(0, 10)).toBe('2026-12-19');
  });

  it('clamps initial due date inside Day 15 during sprint mode', () => {
    // Sprint starts 2026-12-16 => Day 15 is 2026-12-30
    const sLate = initializeFsrsState(5, '2026-12-29T10:00:00.000Z', '2026-12-16', 15);
    expect(sLate.nextReviewAt?.slice(0, 10)).toBe('2026-12-30');
  });

  it('computes exact power-law retrievability R(t=S, S) = 0.90', () => {
    const rAtS = computeRetrievability(2.5, 2.5);
    expect(rAtS).toBeCloseTo(0.9, 5);
    expect(computeRetrievability(0, 2.5)).toBe(1);
  });

  it('handles grade=1 lapse reset and grade>=2 sprint vs post-sprint clamp', () => {
    const initial = initializeFsrsState(4, '2026-12-16T08:00:00.000Z', '2026-12-16', 15);
    const lapsed = computeNextFsrsState({
      current: initial,
      grade: 1,
      confidence: 2,
      reviewedAtIso: '2026-12-18T08:00:00.000Z',
      sprintStartDate: '2026-12-16',
    });
    expect(lapsed.nextGapDays).toBe(1);
    expect(lapsed.fsrs.lapses).toBe(1);
    expect(lapsed.fsrs.stabilityDays).toBeCloseTo(2.5 * 0.45, 3);

    const sprintGood = computeNextFsrsState({
      current: { ...initial, stabilityDays: 10 },
      grade: 4,
      confidence: 5,
      reviewedAtIso: '2026-12-18T08:00:00.000Z',
      sprintStartDate: '2026-12-16',
    });
    expect(sprintGood.sprintMode).toBe(true);
    expect(sprintGood.nextGapDays).toBeLessThanOrEqual(5);

    const postSprintGood = computeNextFsrsState({
      current: { ...initial, stabilityDays: 10 },
      grade: 4,
      confidence: 5,
      reviewedAtIso: '2027-01-05T08:00:00.000Z',
      sprintStartDate: '2026-12-16',
    });
    expect(postSprintGood.sprintMode).toBe(false);
    expect(postSprintGood.nextGapDays).toBe(14);
  });

  it('caps daily revisions at 20 risk-ranked topics and safely rolls over excess', () => {
    const dueTopics: TopicNodeDTO[] = Array.from({ length: 27 }, (_, idx) =>
      makeTopic({
        clientUuid: `due-${idx}`,
        title: `Topic ${idx}`,
        examWeight: idx === 26 ? 10 : 1 + (idx % 5),
        confidence: (idx === 26 ? 1 : 3) as 1 | 3,
        fsrs: {
          stabilityDays: 1.0,
          difficulty: 5.0,
          reviewCount: 1,
          lapses: 0,
          lastReviewedAt: '2026-12-16T08:00:00.000Z',
          nextReviewAt: '2026-12-18T08:00:00.000Z',
        },
      })
    );

    const ranked = rankAndCapRevisions(dueTopics, '2026-12-19', 20);
    expect(ranked.totalDue).toBe(27);
    expect(ranked.mandatory).toHaveLength(20);
    expect(ranked.overflow).toHaveLength(7);
    // Highest risk topic (idx 26 with weight 10, conf 1) must be #1
    expect(ranked.mandatory[0].topic.clientUuid).toBe('due-26');
  });
});

describe('Metacognitive Calibration & Hypercorrection Engine', () => {
  it('classifies all 4 quadrants and triggers hypercorrection on Illusion of Competence', () => {
    expect(classifyCalibrationQuadrant(0.8, 0.4)).toBe('ILLUSION_OF_COMPETENCE');
    expect(classifyCalibrationQuadrant(0.8, 0.85)).toBe('CALIBRATED_MASTER');
    expect(classifyCalibrationQuadrant(0.4, 0.75)).toBe('HIDDEN_STRENGTH');
    expect(classifyCalibrationQuadrant(0.4, 0.4)).toBe('KNOWN_GAP');

    const illusionTopic = makeTopic({
      confidence: 5, // cProb = 1.0
      stats: { pyqsSolved: 10, pyqsCorrect: 4, mockQsAttempted: 0, mockQsCorrect: 0 }, // acc = 0.4
    });
    const evalRes = evaluateTopicCalibration(illusionTopic);
    expect(evalRes.quadrant).toBe('ILLUSION_OF_COMPETENCE');
    expect(evalRes.triggerHypercorrection).toBe(true);
    expect(applyHypercorrectionReset(5.0)).toBe(3.0);

    const summary = computeCalibrationSummary([illusionTopic]);
    expect(summary.illusionCount).toBe(1);
    expect(summary.brierAnalog).toBeCloseTo(0.36, 4);
  });
});

describe('GATE Score, Negative Marking & Syllabus 2027 Seed', () => {
  it('computes netMarks, negativeTax, and projected GATE Score accurately', () => {
    const metrics = computeMockMetrics(
      {
        c1: 15,
        w1: 3, // -1.0
        c2: 20,
        w2: 3, // -2.0
        msqCorrect: 4,
        msqWrong: 1,
        msqMarks: 7,
        natCorrect: 5,
        natWrong: 2,
        natMarks: 9,
        unattempted: 12,
        guessedAttempted: 4,
        guessedCorrect: 1,
      },
      100,
      'CS'
    );

    // 15 + 40 + 7 + 9 = 71 positive; 1 + 2 = 3 negative tax => 68.0
    expect(metrics.negativeTax).toBe(3);
    expect(metrics.netMarks).toBe(68);
    expect(metrics.guessHitRatePct).toBe(25);
    const expectedScore = computeProjectedGateScore(68, { Mq: 30.0, Mt: 77.01 });
    expect(metrics.projectedGateScore).toBe(expectedScore);
    expect(expectedScore).toBeGreaterThan(790);
  });

  it('validates MCQ Guess EV break-even at 0 options eliminated and positive EV at >=1 eliminated', () => {
    expect(computeGuessEV(0, 1).evMarks).toBeCloseTo(0, 2);
    expect(computeGuessEV(1, 1).evMarks).toBeCloseTo(0.111, 2);
    expect(computeGuessEV(2, 2).evMarks).toBeCloseTo(0.667, 2);
  });

  it('contains 2027 revised badges for DL/COA/CN and REMOVED_2027 legacy filters', () => {
    const removedCN = GATE_2027_SYLLABUS_SEED.filter(
      (t) => t.subjectCode === 'CN' && t.syllabusStatus === 'REMOVED_2027'
    );
    expect(removedCN.length).toBeGreaterThanOrEqual(2);

    const newDL = GATE_2027_SYLLABUS_SEED.filter(
      (t) => t.subjectCode === 'DL' && t.syllabusStatus === 'NEW_EXPLICIT_2027'
    );
    expect(newDL.length).toBe(2);

    const progress = computeDualPaperProgress(
      GATE_2027_SYLLABUS_SEED.map((s) =>
        makeTopic({
          clientUuid: s.clientUuid,
          subjectCode: s.subjectCode,
          track: s.track,
          paperTags: s.paperTags,
          syllabusStatus: s.syllabusStatus,
          examWeight: s.examWeight,
          status: s.paperTags.includes('CS') && s.paperTags.includes('DA') ? 'IN_REVISION' : 'NOT_STARTED',
        })
      ),
      false
    );
    expect(progress.sharedOverlapCount).toBeGreaterThan(0);
    expect(progress.csProgressPct).toBeGreaterThan(0);
    expect(progress.daProgressPct).toBeGreaterThan(0);
  });

  it('supports flexible general strategy FSRS intervals and computes RPG XP/badges', () => {
    const flexInit = initializeFsrsState(4, '2026-12-16T08:00:00.000Z', '2026-12-16', 15, true);
    const flexNext = computeNextFsrsState({
      current: { ...flexInit, stabilityDays: 10 },
      grade: 4,
      confidence: 5,
      reviewedAtIso: '2026-12-18T08:00:00.000Z',
      sprintStartDate: '2026-12-16',
      flexibleStrategy: true,
    });
    expect(flexNext.sprintMode).toBe(false);
    expect(flexNext.nextGapDays).toBe(14);

    const rpg = computeGamificationStats({
      completedTargetsCount: 2,
      topics: [
        makeTopic({
          clientUuid: 's-1',
          paperTags: ['CS', 'DA'],
          fsrs: {
            stabilityDays: 4,
            difficulty: 4,
            reviewCount: 5,
            lapses: 0,
            lastReviewedAt: null,
            nextReviewAt: null,
          },
        }),
        makeTopic({ clientUuid: 's-2', paperTags: ['CS', 'DA'] }),
        makeTopic({ clientUuid: 's-3', paperTags: ['CS', 'DA'] }),
      ],
      totalPyqsSolved: 105,
      totalPyqsCorrect: 80,
      mocks: [
        { tier: 'FULL_LENGTH', negativeTax: 1.0, errorLogs: [] },
        { tier: 'SUBJECT_WISE', negativeTax: 0.5, errorLogs: [] },
        { tier: 'TOPIC_WISE', negativeTax: 0.0, errorLogs: [] },
      ],
      completedFocusCount: 3,
      streakDays: 3,
      resolvedDoubtsCount: 3,
      resolvedStarsCount: 3,
      sighCount: 1,
      hasOffPeakFocus: true,
      claimedMilestones: ['ms-lv2'],
      goldSpent: 50,
      doubleXpActiveToday: true,
      csProgressPct: 30,
      daProgressPct: 26,
    });
    expect(rpg.totalXp).toBeGreaterThan(2000);
    expect(rpg.level).toBeGreaterThanOrEqual(4);
    expect(rpg.comboMultiplier).toBe(2.5); // 1.25x streak * 2x elixir
    expect(rpg.achievements).toHaveLength(12);
    expect(rpg.achievements.every((a) => a.unlocked)).toBe(true);
    expect(rpg.milestones.find((m) => m.id === 'ms-lv2')?.claimed).toBe(true);
    expect(rpg.milestones.find((m) => m.id === 'ms-25pct')?.unlocked).toBe(true);
    expect(rpg.weeklyBoss.defeatedCount).toBeGreaterThanOrEqual(1);
    expect(rpg.goldBalance).toBe(rpg.goldEarned - 50);
  });
});
