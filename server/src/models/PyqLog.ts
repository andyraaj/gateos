import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPyqLog extends Document {
  userId: Types.ObjectId;
  clientUuid: string;
  subjectCode: string;
  topicTitle: string;
  topicNodeId?: Types.ObjectId;
  countSolved: number;
  countCorrect: number;
  questionMix: { mcq: number; msq: number; nat: number };
  yearRange: string;
  durationMinutes: number;
  confidenceAfter: number;
  starredCount: number;
  starredNotes?: string;
  nextResolveAt?: string | null;
  resolvedAt?: string | null;
  loggedAt: string;
  __v: number;
}

const PyqLogSchema = new Schema<IPyqLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientUuid: { type: String, required: true },
    subjectCode: { type: String, required: true },
    topicTitle: { type: String, required: true, trim: true },
    topicNodeId: { type: Schema.Types.ObjectId, ref: 'TopicNode' },
    countSolved: { type: Number, required: true, min: 1 },
    countCorrect: { type: Number, required: true, min: 0 },
    questionMix: {
      mcq: { type: Number, default: 0 },
      msq: { type: Number, default: 0 },
      nat: { type: Number, default: 0 },
    },
    yearRange: { type: String, default: '2015-2026' },
    durationMinutes: { type: Number, default: 45 },
    confidenceAfter: { type: Number, min: 1, max: 5, default: 3 },
    starredCount: { type: Number, default: 0 },
    starredNotes: { type: String, default: '' },
    nextResolveAt: { type: String, default: null },
    resolvedAt: { type: String, default: null },
    loggedAt: { type: String, required: true },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

PyqLogSchema.index({ userId: 1, subjectCode: 1, loggedAt: -1 });
PyqLogSchema.index(
  { userId: 1, nextResolveAt: 1 },
  { partialFilterExpression: { starredCount: { $gt: 0 } } }
);
PyqLogSchema.index({ userId: 1, clientUuid: 1 }, { unique: true });

export const PyqLogModel = mongoose.model<IPyqLog>('PyqLog', PyqLogSchema);
