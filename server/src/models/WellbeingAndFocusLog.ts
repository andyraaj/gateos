import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IWellbeingAndFocusLog extends Document {
  userId: Types.ObjectId;
  clientUuid: string;
  date: string;
  sleepHours?: number;
  energyRating?: number;
  anxietyRating?: number;
  focusSessions: {
    startedAt: string;
    durationMin: number;
    mode: 'ULTRADIAN_90' | 'POMODORO_50';
    subjectCode?: string;
    timeOfDayBucket: string;
    completed: boolean;
  }[];
  doubts: {
    id: string;
    subjectCode: string;
    topicTitle: string;
    questionText: string;
    createdAt: string;
    resolvedAt: string | null;
    resolutionNote: string;
  }[];
  parkingLotItems: {
    id: string;
    text: string;
    cleared: boolean;
    createdAt: string;
  }[];
  sighCount: number;
  microWins: {
    id: string;
    text: string;
    createdAt: string;
  }[];
  __v: number;
}

const WellbeingAndFocusLogSchema = new Schema<IWellbeingAndFocusLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientUuid: { type: String, required: true },
    date: { type: String, required: true },
    sleepHours: { type: Number },
    energyRating: { type: Number, min: 1, max: 5 },
    anxietyRating: { type: Number, min: 1, max: 5 },
    focusSessions: [
      {
        startedAt: { type: String, required: true },
        durationMin: { type: Number, required: true },
        mode: { type: String, enum: ['ULTRADIAN_90', 'POMODORO_50'], required: true },
        subjectCode: { type: String },
        timeOfDayBucket: { type: String, required: true },
        completed: { type: Boolean, default: true },
      },
    ],
    doubts: [
      {
        id: { type: String, required: true },
        subjectCode: { type: String, required: true },
        topicTitle: { type: String, required: true },
        questionText: { type: String, required: true },
        createdAt: { type: String, required: true },
        resolvedAt: { type: String, default: null },
        resolutionNote: { type: String, default: '' },
      },
    ],
    parkingLotItems: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        cleared: { type: Boolean, default: false },
        createdAt: { type: String, required: true },
      },
    ],
    sighCount: { type: Number, default: 0 },
    microWins: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        createdAt: { type: String, required: true },
      },
    ],
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

WellbeingAndFocusLogSchema.index({ userId: 1, date: -1 }, { unique: true });

export const WellbeingAndFocusLogModel = mongoose.model<IWellbeingAndFocusLog>(
  'WellbeingAndFocusLog',
  WellbeingAndFocusLogSchema
);
