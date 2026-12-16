import { z } from 'zod';

export const SubjectCodeEnum = z.enum([
  'GA',
  'MATH',
  'PDS_ALGO',
  'DL',
  'COA',
  'OS',
  'DBMS',
  'CN',
  'TOC',
  'CD',
  'ML',
  'AI',
]);
export type SubjectCode = z.infer<typeof SubjectCodeEnum>;

export const TrackEnum = z.enum(['T1_PARALLEL', 'T2_BUCKET1', 'T3_SEQUENTIAL']);
export type Track = z.infer<typeof TrackEnum>;

export const PaperCodeEnum = z.enum(['CS', 'DA']);
export type PaperCode = z.infer<typeof PaperCodeEnum>;

export const SyllabusStatusEnum = z.enum([
  'CORE_2027',
  'NEW_EXPLICIT_2027',
  'REMOVED_2027',
  'CUSTOM',
]);
export type SyllabusStatus = z.infer<typeof SyllabusStatusEnum>;

export const TopicStatusEnum = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'IN_REVISION',
  'MASTERED',
]);
export type TopicStatus = z.infer<typeof TopicStatusEnum>;

export const ConfidenceLevelSchema = z.number().int().min(1).max(5);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const ConfidenceStageEnum = z.enum([
  'INITIAL_PREP',
  'REVISION',
  'PYQ_SESSION',
  'TOPIC_MOCK',
  'SUBJECT_MOCK',
  'FULL_MOCK',
  'CALIBRATION_RESET',
]);
export type ConfidenceStage = z.infer<typeof ConfidenceStageEnum>;

export const ShiftEnum = z.enum(['FN', 'AN']);
export type ExamShift = z.infer<typeof ShiftEnum>;

export const StudyModeEnum = z.enum(['STRATEGY', 'SPRINT', 'CONSOLIDATION', 'MVD']);
export type StudyMode = z.infer<typeof StudyModeEnum>;

export const MockTierEnum = z.enum(['TOPIC_WISE', 'SUBJECT_WISE', 'FULL_LENGTH']);
export type MockTier = z.infer<typeof MockTierEnum>;

export const ErrorBucketEnum = z.enum([
  'CONCEPT',
  'CALC_VCALC',
  'READING_UNIT',
  'TIME_EGO',
]);
export type ErrorBucket = z.infer<typeof ErrorBucketEnum>;

export const ExamTargetSchema = z.object({
  code: PaperCodeEnum,
  label: z.string().min(1).max(80),
  examDateTime: z.string().min(1),
  shift: ShiftEnum,
  targetScore: z.number().min(0).max(1000),
});
export type ExamTarget = z.infer<typeof ExamTargetSchema>;

export const ImplementationIntentionSchema = z.object({
  id: z.string().min(1),
  ifCue: z.string().min(1).max(200),
  thenAction: z.string().min(1).max(240),
  active: z.boolean().default(true),
});
export type ImplementationIntention = z.infer<typeof ImplementationIntentionSchema>;

export const SprintConfigSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalDays: z.number().int().min(1).max(365).default(60),
  planningStyle: z.enum(['GENERAL_STRATEGY', 'INTENSIVE_BLOCK']).default('GENERAL_STRATEGY'),
  activePhaseLabel: z.string().max(80).default('Core Mastery & PYQ Strategy'),
  dailyReviewCap: z.number().int().min(15).max(30).default(20),
  enableCOA: z.boolean().default(false),
  bedtimeHour: z.number().int().min(18).max(23).default(23),
  studyMode: StudyModeEnum.default('STRATEGY'),
  sequentialOrder: z
    .array(SubjectCodeEnum)
    .default(['DL', 'OS', 'DBMS', 'CN', 'TOC', 'CD', 'ML', 'AI']),
  csCalibration: z
    .object({
      Mq: z.number().min(1).max(100).default(30.0),
      Mt: z.number().min(10).max(100).default(77.01),
    })
    .default({ Mq: 30.0, Mt: 77.01 }),
  daCalibration: z
    .object({
      Mq: z.number().min(1).max(100).default(26.4),
      Mt: z.number().min(10).max(100).default(72.01),
    })
    .default({ Mq: 26.4, Mt: 72.01 }),
});
export type SprintConfig = z.infer<typeof SprintConfigSchema>;

export const ConfidenceEventSchema = z.object({
  level: ConfidenceLevelSchema,
  stage: ConfidenceStageEnum,
  sourceId: z.string().optional(),
  recordedAt: z.string(),
});
export type ConfidenceEvent = z.infer<typeof ConfidenceEventSchema>;

export const FsrsStateSchema = z.object({
  stabilityDays: z.number().min(0.1).max(90).default(1.0),
  difficulty: z.number().min(1).max(10).default(5.0),
  reviewCount: z.number().int().min(0).default(0),
  lapses: z.number().int().min(0).default(0),
  lastReviewedAt: z.string().nullable().default(null),
  nextReviewAt: z.string().nullable().default(null),
});
export type FsrsState = z.infer<typeof FsrsStateSchema>;

export const TopicStatsSchema = z.object({
  pyqsSolved: z.number().int().min(0).default(0),
  pyqsCorrect: z.number().int().min(0).default(0),
  mockQsAttempted: z.number().int().min(0).default(0),
  mockQsCorrect: z.number().int().min(0).default(0),
});
export type TopicStats = z.infer<typeof TopicStatsSchema>;

export const TopicNodeSchema = z.object({
  _id: z.string().optional(),
  clientUuid: z.string().min(1),
  subjectCode: SubjectCodeEnum,
  track: TrackEnum,
  paperTags: z.array(PaperCodeEnum).min(1),
  syllabusStatus: SyllabusStatusEnum.default('CORE_2027'),
  title: z.string().min(1).max(200),
  subtag: z.string().max(40).optional(),
  examWeight: z.number().min(0.1).max(40).default(2.0),
  status: TopicStatusEnum.default('NOT_STARTED'),
  confidence: ConfidenceLevelSchema.default(3),
  confidenceHistory: z.array(ConfidenceEventSchema).default([]),
  fsrs: FsrsStateSchema.default({
    stabilityDays: 1.0,
    difficulty: 5.0,
    reviewCount: 0,
    lapses: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
  }),
  stats: TopicStatsSchema.default({
    pyqsSolved: 0,
    pyqsCorrect: 0,
    mockQsAttempted: 0,
    mockQsCorrect: 0,
  }),
  microNoteMarkdown: z.string().max(12000).default(''),
  lastBlurtingText: z.string().max(5000).default(''),
  __v: z.number().int().min(0).optional(),
});
export type TopicNodeDTO = z.infer<typeof TopicNodeSchema>;

// Request payloads
export const RegisterSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(80),
});

export const LoginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(128),
});

export const CustomRewardSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(100),
  costGold: z.number().int().min(10).max(5000),
  kind: z.enum(['CUSTOM_BREAK', 'STREAK_SHIELD', 'DOUBLE_XP']).default('CUSTOM_BREAK'),
  redeemedCount: z.number().int().min(0).default(0),
});
export type CustomReward = z.infer<typeof CustomRewardSchema>;

export const GamificationProfileSchema = z.object({
  claimedMilestones: z.array(z.string()).default([]),
  goldSpent: z.number().int().min(0).default(0),
  doubleXpActiveDate: z.string().nullable().default(null),
  sfxEnabled: z.boolean().default(true),
  customRewards: z.array(CustomRewardSchema).default([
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
  ]),
});
export type GamificationProfile = z.infer<typeof GamificationProfileSchema>;

export const UpdateSettingsSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  examTargets: z.array(ExamTargetSchema).min(1).max(2).optional(),
  sprintConfig: SprintConfigSchema.partial().optional(),
  commandments: z.array(z.string().min(1).max(200)).max(10).optional(),
  implementationIntentions: z.array(ImplementationIntentionSchema).max(12).optional(),
  gamificationProfile: GamificationProfileSchema.partial().optional(),
  streak: z
    .object({
      freezesRemaining: z.number().int().min(0).max(5).optional(),
    })
    .optional(),
});

export const CreateTargetSchema = z.object({
  clientUuid: z.string().min(1),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  subjectCode: SubjectCodeEnum,
  topicTitle: z.string().min(1).max(200),
  topicNodeId: z.string().optional(),
  estimatedMinutes: z.number().int().min(5).max(480).default(45),
  initialConfidence: ConfidenceLevelSchema.default(3),
});

export const CompleteTargetSchema = z.object({
  initialConfidence: ConfidenceLevelSchema.optional(),
  completedAt: z.string().optional(),
});

export const ReviewTopicSchema = z.object({
  grade: z.number().int().min(1).max(4),
  confidence: ConfidenceLevelSchema,
  blurtingText: z.string().max(5000).optional(),
  reviewedAt: z.string().optional(),
});

export const UpdateTopicNotesSchema = z.object({
  microNoteMarkdown: z.string().max(12000).optional(),
  lastBlurtingText: z.string().max(5000).optional(),
  confidence: ConfidenceLevelSchema.optional(),
});

export const CreatePyqLogSchema = z.object({
  clientUuid: z.string().min(1),
  subjectCode: SubjectCodeEnum,
  topicTitle: z.string().min(1).max(200),
  topicNodeId: z.string().optional(),
  countSolved: z.number().int().min(1).max(500),
  countCorrect: z.number().int().min(0).max(500),
  questionMix: z
    .object({
      mcq: z.number().int().min(0).default(0),
      msq: z.number().int().min(0).default(0),
      nat: z.number().int().min(0).default(0),
    })
    .default({ mcq: 0, msq: 0, nat: 0 }),
  yearRange: z.string().max(40).default('2015-2026'),
  durationMinutes: z.number().int().min(1).max(600).default(45),
  confidenceAfter: ConfidenceLevelSchema.default(3),
  starredCount: z.number().int().min(0).max(100).default(0),
  starredNotes: z.string().max(1000).optional(),
  loggedAt: z.string().optional(),
});

export const MockBreakdownSchema = z.object({
  c1: z.number().int().min(0).default(0),
  w1: z.number().int().min(0).default(0),
  c2: z.number().int().min(0).default(0),
  w2: z.number().int().min(0).default(0),
  msqCorrect: z.number().int().min(0).default(0),
  msqWrong: z.number().int().min(0).default(0),
  msqMarks: z.number().min(0).max(100).default(0),
  natCorrect: z.number().int().min(0).default(0),
  natWrong: z.number().int().min(0).default(0),
  natMarks: z.number().min(0).max(100).default(0),
  unattempted: z.number().int().min(0).default(0),
  guessedAttempted: z.number().int().min(0).default(0),
  guessedCorrect: z.number().int().min(0).default(0),
});

export const MockErrorLogEntrySchema = z.object({
  questionRef: z.string().min(1).max(60),
  subjectCode: SubjectCodeEnum,
  topicNodeId: z.string().optional(),
  topicTitle: z.string().max(200).optional(),
  bucket: ErrorBucketEnum,
  marksLost: z.number().min(0).max(10),
  rootCause: z.string().min(1).max(400),
  preventionRule: z.string().min(1).max(300),
  redStarred: z.boolean().default(false),
});

export const CreateMockTestSchema = z.object({
  clientUuid: z.string().min(1),
  tier: MockTierEnum,
  paper: PaperCodeEnum,
  subjectCode: SubjectCodeEnum.optional(),
  topicTitle: z.string().max(200).optional(),
  testName: z.string().min(1).max(150),
  takenAt: z.string(),
  shiftAligned: z.boolean().default(true),
  durationMinutes: z.number().int().min(1).max(240),
  maxMarks: z.number().min(1).max(100).default(100),
  breakdown: MockBreakdownSchema,
  preMockWorryText: z.string().max(4000).optional(),
  errorLogs: z.array(MockErrorLogEntrySchema).max(65).default([]),
  topicConfidenceUpdates: z
    .array(
      z.object({
        topicNodeId: z.string().min(1),
        newConfidence: ConfidenceLevelSchema,
        attempted: z.number().int().min(0).default(1),
        correct: z.number().int().min(0).default(0),
      })
    )
    .default([]),
});

export const UpdateWellbeingSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sleepHours: z.number().min(0).max(16).optional(),
  energyRating: z.number().int().min(1).max(5).optional(),
  anxietyRating: z.number().int().min(1).max(5).optional(),
  sighCount: z.number().int().min(0).max(100).optional(),
});

export const CreateFocusSessionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startedAt: z.string(),
  durationMin: z.number().int().min(1).max(180),
  mode: z.enum(['ULTRADIAN_90', 'POMODORO_50']),
  subjectCode: SubjectCodeEnum.optional(),
  completed: z.boolean().default(true),
});

export const CreateDoubtSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  subjectCode: SubjectCodeEnum,
  topicTitle: z.string().min(1).max(200),
  questionText: z.string().min(1).max(1000),
});

export const ResolveDoubtSchema = z.object({
  resolutionNote: z.string().min(1).max(1000),
});

export const CreateParkingLotSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  text: z.string().min(1).max(400),
});

export const SyncOperationSchema = z.object({
  clientMutationId: z.string().min(1),
  entityType: z.enum(['target', 'topic', 'pyq', 'mock', 'wellbeing', 'settings']),
  entityId: z.string().min(1),
  method: z.enum(['POST', 'PATCH', 'PUT', 'DELETE']),
  endpoint: z.string().min(1),
  payload: z.record(z.unknown()),
  baseVersion: z.number().int().min(0).optional(),
  createdAt: z.string(),
});

export const SyncBatchSchema = z.object({
  operations: z.array(SyncOperationSchema).max(100),
});

export const DebriefRequestSchema = z.object({
  mode: z.enum(['FEYNMAN_CRITIQUE', 'ERROR_PATTERN', 'MNEMONIC']),
  subjectCode: SubjectCodeEnum,
  topicTitle: z.string().min(1).max(200),
  studentText: z.string().min(1).max(3000),
});

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}
