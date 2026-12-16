import { ConfidenceLevel, TopicNodeDTO } from './schemas.js';

export type CalibrationQuadrant =
  | 'ILLUSION_OF_COMPETENCE'
  | 'CALIBRATED_MASTER'
  | 'HIDDEN_STRENGTH'
  | 'KNOWN_GAP'
  | 'INSUFFICIENT_DATA';

export interface TopicCalibrationResult {
  topicId: string;
  clientUuid: string;
  title: string;
  subjectCode: string;
  confidence: ConfidenceLevel;
  cProb: number;
  accProb: number | null;
  totalQuestions: number;
  calibrationGap: number | null;
  squaredError: number | null;
  quadrant: CalibrationQuadrant;
  triggerHypercorrection: boolean;
}

export function computeEmpiricalAccuracy(topic: TopicNodeDTO): {
  accProb: number | null;
  totalQuestions: number;
} {
  const pyqTotal = topic.stats?.pyqsSolved || 0;
  const pyqCorrect = topic.stats?.pyqsCorrect || 0;
  const mockTotal = topic.stats?.mockQsAttempted || 0;
  const mockCorrect = topic.stats?.mockQsCorrect || 0;
  const totalQuestions = pyqTotal + mockTotal;

  if (totalQuestions < 5) {
    return { accProb: null, totalQuestions };
  }

  const pyqAcc = pyqTotal > 0 ? pyqCorrect / pyqTotal : null;
  const mockAcc = mockTotal > 0 ? mockCorrect / mockTotal : null;

  let accProb: number;
  if (mockAcc !== null && pyqAcc !== null) {
    accProb = 0.6 * mockAcc + 0.4 * pyqAcc;
  } else if (mockAcc !== null) {
    accProb = mockAcc;
  } else {
    accProb = pyqAcc ?? 0;
  }

  return {
    accProb: Number(Math.max(0, Math.min(1, accProb)).toFixed(4)),
    totalQuestions,
  };
}

export function classifyCalibrationQuadrant(
  cProb: number,
  accProb: number | null
): CalibrationQuadrant {
  if (accProb === null) return 'INSUFFICIENT_DATA';
  if (cProb >= 0.7 && accProb < 0.65) return 'ILLUSION_OF_COMPETENCE';
  if (cProb >= 0.7 && accProb >= 0.65) return 'CALIBRATED_MASTER';
  if (cProb < 0.7 && accProb >= 0.65) return 'HIDDEN_STRENGTH';
  return 'KNOWN_GAP';
}

export function evaluateTopicCalibration(topic: TopicNodeDTO): TopicCalibrationResult {
  const cProb = Number((topic.confidence * 0.2).toFixed(2));
  const { accProb, totalQuestions } = computeEmpiricalAccuracy(topic);
  const quadrant = classifyCalibrationQuadrant(cProb, accProb);
  const calibrationGap = accProb !== null ? Number((cProb - accProb).toFixed(4)) : null;
  const squaredError =
    calibrationGap !== null ? Number(Math.pow(calibrationGap, 2).toFixed(4)) : null;

  return {
    topicId: topic._id || topic.clientUuid,
    clientUuid: topic.clientUuid,
    title: topic.title,
    subjectCode: topic.subjectCode,
    confidence: topic.confidence,
    cProb,
    accProb,
    totalQuestions,
    calibrationGap,
    squaredError,
    quadrant,
    triggerHypercorrection: quadrant === 'ILLUSION_OF_COMPETENCE',
  };
}

export function computeCalibrationSummary(topics: TopicNodeDTO[]): {
  items: TopicCalibrationResult[];
  brierAnalog: number | null;
  illusionCount: number;
  masterCount: number;
  hiddenStrengthCount: number;
  knownGapCount: number;
} {
  const items = topics
    .filter((t) => t.syllabusStatus !== 'REMOVED_2027')
    .map(evaluateTopicCalibration);

  const calibrated = items.filter((i) => i.squaredError !== null);
  const brierAnalog =
    calibrated.length > 0
      ? Number(
          (
            calibrated.reduce((sum, i) => sum + (i.squaredError || 0), 0) /
            calibrated.length
          ).toFixed(4)
        )
      : null;

  return {
    items,
    brierAnalog,
    illusionCount: items.filter((i) => i.quadrant === 'ILLUSION_OF_COMPETENCE').length,
    masterCount: items.filter((i) => i.quadrant === 'CALIBRATED_MASTER').length,
    hiddenStrengthCount: items.filter((i) => i.quadrant === 'HIDDEN_STRENGTH').length,
    knownGapCount: items.filter((i) => i.quadrant === 'KNOWN_GAP').length,
  };
}

export function applyHypercorrectionReset(stabilityDays: number): number {
  return Number(Math.max(0.5, stabilityDays * 0.6).toFixed(3));
}
