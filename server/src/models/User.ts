import mongoose, { Document, Schema } from 'mongoose';
import {
  DEFAULT_COMMANDMENTS,
  DEFAULT_EXAM_TARGETS,
  DEFAULT_IMPLEMENTATION_INTENTIONS,
} from '@gate-os/shared';

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  name: string;
  examTargets: {
    code: 'CS' | 'DA';
    label: string;
    examDateTime: string;
    shift: 'FN' | 'AN';
    targetScore: number;
  }[];
  sprintConfig: {
    startDate: string;
    totalDays: number;
    planningStyle: 'GENERAL_STRATEGY' | 'INTENSIVE_BLOCK';
    activePhaseLabel: string;
    dailyReviewCap: number;
    enableCOA: boolean;
    bedtimeHour: number;
    studyMode: 'STRATEGY' | 'SPRINT' | 'CONSOLIDATION' | 'MVD';
    sequentialOrder: string[];
    csCalibration: { Mq: number; Mt: number };
    daCalibration: { Mq: number; Mt: number };
  };
  streak: {
    current: number;
    best: number;
    freezesRemaining: number;
    lastActiveDate: string | null;
  };
  commandments: string[];
  implementationIntentions: {
    id: string;
    ifCue: string;
    thenAction: string;
    active: boolean;
  }[];
  gamificationProfile: {
    claimedMilestones: string[];
    goldSpent: number;
    doubleXpActiveDate: string | null;
    sfxEnabled: boolean;
    customRewards: {
      id: string;
      title: string;
      costGold: number;
      kind: 'CUSTOM_BREAK' | 'STREAK_SHIELD' | 'DOUBLE_XP';
      redeemedCount: number;
    }[];
  };
  refreshTokenHash?: string | null;
  __v: number;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    examTargets: {
      type: [
        {
          code: { type: String, enum: ['CS', 'DA'], required: true },
          label: { type: String, required: true },
          examDateTime: { type: String, required: true },
          shift: { type: String, enum: ['FN', 'AN'], default: 'FN' },
          targetScore: { type: Number, default: 800 },
        },
      ],
      default: () => DEFAULT_EXAM_TARGETS,
    },
    sprintConfig: {
      startDate: { type: String, default: () => new Date().toISOString().slice(0, 10) },
      totalDays: { type: Number, default: 60 },
      planningStyle: {
        type: String,
        enum: ['GENERAL_STRATEGY', 'INTENSIVE_BLOCK'],
        default: 'GENERAL_STRATEGY',
      },
      activePhaseLabel: {
        type: String,
        default: 'Core Mastery & PYQ Strategy',
      },
      dailyReviewCap: { type: Number, default: 20, min: 15, max: 30 },
      enableCOA: { type: Boolean, default: false },
      bedtimeHour: { type: Number, default: 23 },
      studyMode: {
        type: String,
        enum: ['STRATEGY', 'SPRINT', 'CONSOLIDATION', 'MVD'],
        default: 'STRATEGY',
      },
      sequentialOrder: {
        type: [String],
        default: () => ['DL', 'OS', 'DBMS', 'CN', 'TOC', 'CD', 'ML', 'AI'],
      },
      csCalibration: {
        Mq: { type: Number, default: 30.0 },
        Mt: { type: Number, default: 77.01 },
      },
      daCalibration: {
        Mq: { type: Number, default: 26.4 },
        Mt: { type: Number, default: 72.01 },
      },
    },
    streak: {
      current: { type: Number, default: 0 },
      best: { type: Number, default: 0 },
      freezesRemaining: { type: Number, default: 2 },
      lastActiveDate: { type: String, default: null },
    },
    commandments: {
      type: [String],
      default: () => DEFAULT_COMMANDMENTS,
    },
    implementationIntentions: {
      type: [
        {
          id: { type: String, required: true },
          ifCue: { type: String, required: true },
          thenAction: { type: String, required: true },
          active: { type: Boolean, default: true },
        },
      ],
      default: () => DEFAULT_IMPLEMENTATION_INTENTIONS,
    },
    gamificationProfile: {
      claimedMilestones: { type: [String], default: () => [] },
      goldSpent: { type: Number, default: 0 },
      doubleXpActiveDate: { type: String, default: null },
      sfxEnabled: { type: Boolean, default: true },
      customRewards: {
        type: [
          {
            id: { type: String, required: true },
            title: { type: String, required: true },
            costGold: { type: Number, required: true },
            kind: {
              type: String,
              enum: ['CUSTOM_BREAK', 'STREAK_SHIELD', 'DOUBLE_XP'],
              default: 'CUSTOM_BREAK',
            },
            redeemedCount: { type: Number, default: 0 },
          },
        ],
        default: () => [
          {
            id: 'rew-shield',
            title: 'Streak Shield Refill (+1 Freeze)',
            costGold: 120,
            kind: 'STREAK_SHIELD',
            redeemedCount: 0,
          },
          {
            id: 'rew-elixir',
            title: '2x XP Focus Elixir (Today)',
            costGold: 150,
            kind: 'DOUBLE_XP',
            redeemedCount: 0,
          },
          {
            id: 'rew-coffee',
            title: 'Guilt-Free Coffee / Chai Treat',
            costGold: 80,
            kind: 'CUSTOM_BREAK',
            redeemedCount: 0,
          },
          {
            id: 'rew-gaming',
            title: '30-Min Guilt-Free Gaming / Episode',
            costGold: 140,
            kind: 'CUSTOM_BREAK',
            redeemedCount: 0,
          },
        ],
      },
    },
    refreshTokenHash: { type: String, default: null },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

export const UserModel = mongoose.model<IUser>('User', UserSchema);
