import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMockTest extends Document {
  userId: Types.ObjectId;
  clientUuid: string;
  tier: 'TOPIC_WISE' | 'SUBJECT_WISE' | 'FULL_LENGTH';
  paper: 'CS' | 'DA';
  subjectCode?: string;
  topicTitle?: string;
  testName: string;
  takenAt: string;
  shiftAligned: boolean;
  durationMinutes: number;
  maxMarks: number;
  breakdown: {
    c1: number;
    w1: number;
    c2: number;
    w2: number;
    msqCorrect: number;
    msqWrong: number;
    msqMarks: number;
    natCorrect: number;
    natWrong: number;
    natMarks: number;
    unattempted: number;
    guessedAttempted: number;
    guessedCorrect: number;
  };
  netMarks: number;
  negativeTax: number;
  accuracyPct: number;
  projectedGateScore: number;
  preMockWorryText?: string;
  errorLogs: {
    questionRef: string;
    subjectCode: string;
    topicNodeId?: Types.ObjectId;
    topicTitle?: string;
    bucket: 'CONCEPT' | 'CALC_VCALC' | 'READING_UNIT' | 'TIME_EGO';
    marksLost: number;
    rootCause: string;
    preventionRule: string;
    redStarred: boolean;
    resolvedAt?: string | null;
  }[];
  topicConfidenceUpdates: {
    topicNodeId: Types.ObjectId;
    newConfidence: number;
  }[];
  __v: number;
}

const MockTestSchema = new Schema<IMockTest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientUuid: { type: String, required: true },
    tier: {
      type: String,
      enum: ['TOPIC_WISE', 'SUBJECT_WISE', 'FULL_LENGTH'],
      required: true,
    },
    paper: { type: String, enum: ['CS', 'DA'], required: true },
    subjectCode: { type: String },
    topicTitle: { type: String },
    testName: { type: String, required: true, trim: true },
    takenAt: { type: String, required: true },
    shiftAligned: { type: Boolean, default: true },
    durationMinutes: { type: Number, required: true },
    maxMarks: { type: Number, default: 100 },
    breakdown: {
      c1: { type: Number, default: 0 },
      w1: { type: Number, default: 0 },
      c2: { type: Number, default: 0 },
      w2: { type: Number, default: 0 },
      msqCorrect: { type: Number, default: 0 },
      msqWrong: { type: Number, default: 0 },
      msqMarks: { type: Number, default: 0 },
      natCorrect: { type: Number, default: 0 },
      natWrong: { type: Number, default: 0 },
      natMarks: { type: Number, default: 0 },
      unattempted: { type: Number, default: 0 },
      guessedAttempted: { type: Number, default: 0 },
      guessedCorrect: { type: Number, default: 0 },
    },
    netMarks: { type: Number, required: true },
    negativeTax: { type: Number, required: true },
    accuracyPct: { type: Number, required: true },
    projectedGateScore: { type: Number, required: true },
    preMockWorryText: { type: String, default: '' },
    errorLogs: [
      {
        questionRef: { type: String, required: true },
        subjectCode: { type: String, required: true },
        topicNodeId: { type: Schema.Types.ObjectId, ref: 'TopicNode' },
        topicTitle: { type: String },
        bucket: {
          type: String,
          enum: ['CONCEPT', 'CALC_VCALC', 'READING_UNIT', 'TIME_EGO'],
          required: true,
        },
        marksLost: { type: Number, required: true },
        rootCause: { type: String, required: true },
        preventionRule: { type: String, required: true },
        redStarred: { type: Boolean, default: false },
        resolvedAt: { type: String, default: null },
      },
    ],
    topicConfidenceUpdates: [
      {
        topicNodeId: { type: Schema.Types.ObjectId, ref: 'TopicNode' },
        newConfidence: { type: Number, min: 1, max: 5 },
      },
    ],
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

MockTestSchema.index({ userId: 1, tier: 1, takenAt: -1 });
MockTestSchema.index({ userId: 1, paper: 1, tier: 1, takenAt: -1 });
MockTestSchema.index({ userId: 1, clientUuid: 1 }, { unique: true });

export const MockTestModel = mongoose.model<IMockTest>('MockTest', MockTestSchema);
