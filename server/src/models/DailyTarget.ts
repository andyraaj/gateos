import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDailyTarget extends Document {
  userId: Types.ObjectId;
  clientUuid: string;
  targetDate: string;
  subjectCode: string;
  topicTitle: string;
  topicNodeId?: Types.ObjectId;
  estimatedMinutes: number;
  initialConfidence: number;
  isCompleted: boolean;
  completedAt?: string;
  shiftedToRevisionAt?: string;
  previousTopicSnapshot?: {
    existed: boolean;
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'IN_REVISION' | 'MASTERED';
    confidence: number;
    fsrs: {
      stabilityDays: number;
      difficulty: number;
      reviewCount: number;
      lapses: number;
      lastReviewedAt: string | null;
      nextReviewAt: string | null;
    };
  } | null;
  __v: number;
}

const DailyTargetSchema = new Schema<IDailyTarget>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientUuid: { type: String, required: true },
    targetDate: { type: String, required: true },
    subjectCode: { type: String, required: true },
    topicTitle: { type: String, required: true, trim: true },
    topicNodeId: { type: Schema.Types.ObjectId, ref: 'TopicNode' },
    estimatedMinutes: { type: Number, default: 45 },
    initialConfidence: { type: Number, min: 1, max: 5, default: 3 },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: String },
    shiftedToRevisionAt: { type: String },
    previousTopicSnapshot: {
      type: {
        existed: { type: Boolean },
        status: { type: String },
        confidence: { type: Number },
        fsrs: {
          stabilityDays: { type: Number },
          difficulty: { type: Number },
          reviewCount: { type: Number },
          lapses: { type: Number },
          lastReviewedAt: { type: String, default: null },
          nextReviewAt: { type: String, default: null },
        },
      },
      default: null,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

DailyTargetSchema.index({ userId: 1, targetDate: -1, isCompleted: 1 });
DailyTargetSchema.index({ userId: 1, clientUuid: 1 }, { unique: true });

export const DailyTargetModel = mongoose.model<IDailyTarget>(
  'DailyTarget',
  DailyTargetSchema
);
