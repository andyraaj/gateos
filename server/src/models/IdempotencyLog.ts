import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IIdempotencyLog extends Document {
  userId: Types.ObjectId;
  key: string;
  responseStatus: number;
  responseBody: unknown;
  createdAt: Date;
}

const IdempotencyLogSchema = new Schema<IIdempotencyLog>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  key: { type: String, required: true },
  responseStatus: { type: Number, required: true },
  responseBody: { type: Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now, expires: 604800 }, // 7-day TTL
});

IdempotencyLogSchema.index({ userId: 1, key: 1 }, { unique: true });

export const IdempotencyLogModel = mongoose.model<IIdempotencyLog>(
  'IdempotencyLog',
  IdempotencyLogSchema
);
