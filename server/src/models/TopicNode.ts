import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITopicNode extends Document {
  userId: Types.ObjectId;
  clientUuid: string;
  subjectCode: string;
  track: 'T1_PARALLEL' | 'T2_BUCKET1' | 'T3_SEQUENTIAL';
  paperTags: ('CS' | 'DA')[];
  syllabusStatus: 'CORE_2027' | 'NEW_EXPLICIT_2027' | 'REMOVED_2027' | 'CUSTOM';
  title: string;
  subtag?: string;
  examWeight: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'IN_REVISION' | 'MASTERED';
  confidence: number;
  confidenceHistory: {
    level: number;
    stage: string;
    sourceId?: string;
    recordedAt: string;
  }[];
  fsrs: {
    stabilityDays: number;
    difficulty: number;
    reviewCount: number;
    lapses: number;
    lastReviewedAt: string | null;
    nextReviewAt: string | null;
  };
  stats: {
    pyqsSolved: number;
    pyqsCorrect: number;
    mockQsAttempted: number;
    mockQsCorrect: number;
  };
  microNoteMarkdown: string;
  lastBlurtingText: string;
  __v: number;
}

const TopicNodeSchema = new Schema<ITopicNode>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientUuid: { type: String, required: true },
    subjectCode: { type: String, required: true },
    track: {
      type: String,
      enum: ['T1_PARALLEL', 'T2_BUCKET1', 'T3_SEQUENTIAL'],
      required: true,
    },
    paperTags: [{ type: String, enum: ['CS', 'DA'] }],
    syllabusStatus: {
      type: String,
      enum: ['CORE_2027', 'NEW_EXPLICIT_2027', 'REMOVED_2027', 'CUSTOM'],
      default: 'CORE_2027',
    },
    title: { type: String, required: true, trim: true },
    subtag: { type: String, default: '' },
    examWeight: { type: Number, default: 2.0 },
    status: {
      type: String,
      enum: ['NOT_STARTED', 'IN_PROGRESS', 'IN_REVISION', 'MASTERED'],
      default: 'NOT_STARTED',
    },
    confidence: { type: Number, min: 1, max: 5, default: 3 },
    confidenceHistory: [
      {
        level: { type: Number, min: 1, max: 5, required: true },
        stage: { type: String, required: true },
        sourceId: { type: String },
        recordedAt: { type: String, required: true },
      },
    ],
    fsrs: {
      stabilityDays: { type: Number, default: 1.0 },
      difficulty: { type: Number, default: 5.0 },
      reviewCount: { type: Number, default: 0 },
      lapses: { type: Number, default: 0 },
      lastReviewedAt: { type: String, default: null },
      nextReviewAt: { type: String, default: null },
    },
    stats: {
      pyqsSolved: { type: Number, default: 0 },
      pyqsCorrect: { type: Number, default: 0 },
      mockQsAttempted: { type: Number, default: 0 },
      mockQsCorrect: { type: Number, default: 0 },
    },
    microNoteMarkdown: { type: String, default: '' },
    lastBlurtingText: { type: String, default: '' },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

// ESR Compound Indexes
TopicNodeSchema.index(
  { userId: 1, status: 1, 'fsrs.nextReviewAt': 1 },
  { partialFilterExpression: { status: 'IN_REVISION' } }
);
TopicNodeSchema.index({ userId: 1, subjectCode: 1, confidence: 1 });
TopicNodeSchema.index({ userId: 1, clientUuid: 1 }, { unique: true });

export const TopicNodeModel = mongoose.model<ITopicNode>('TopicNode', TopicNodeSchema);
