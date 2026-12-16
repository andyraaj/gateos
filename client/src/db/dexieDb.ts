import Dexie, { Table } from 'dexie';
import type {
  ExamTarget,
  GamificationProfile,
  ImplementationIntention,
  SprintConfig,
  TopicNodeDTO,
} from '@gate-os/shared';
import {
  DEFAULT_COMMANDMENTS,
  DEFAULT_EXAM_TARGETS,
  DEFAULT_IMPLEMENTATION_INTENTIONS,
  GATE_2027_SYLLABUS_SEED,
  GamificationProfileSchema,
} from '@gate-os/shared';

export type SyncState = 'synced' | 'pending' | 'conflict';

export interface LocalTopicRecord extends TopicNodeDTO {
  id?: string;
  syncState: SyncState;
}

export interface LocalTargetRecord {
  _id?: string;
  clientUuid: string;
  targetDate: string;
  subjectCode: string;
  topicTitle: string;
  topicNodeId?: string;
  estimatedMinutes: number;
  initialConfidence: number;
  isCompleted: boolean;
  completedAt?: string;
  shiftedToRevisionAt?: string;
  previousTopicSnapshot?: {
    existed: boolean;
    topicClientUuid: string;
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
  syncState: SyncState;
}

export interface LocalPyqRecord {
  _id?: string;
  clientUuid: string;
  subjectCode: string;
  topicTitle: string;
  topicNodeId?: string;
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
  syncState: SyncState;
}

export interface LocalMockRecord {
  _id?: string;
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
    topicNodeId?: string;
    topicTitle?: string;
    bucket: 'CONCEPT' | 'CALC_VCALC' | 'READING_UNIT' | 'TIME_EGO';
    marksLost: number;
    rootCause: string;
    preventionRule: string;
    redStarred: boolean;
  }[];
  syncState: SyncState;
}

export interface LocalWellbeingRecord {
  date: string;
  sleepHours?: number;
  energyRating?: number;
  anxietyRating?: number;
  sighCount: number;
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
  microWins: {
    id: string;
    text: string;
    createdAt: string;
  }[];
  syncState: SyncState;
}

export interface LocalSettingsRecord {
  id: string; // 'active'
  name: string;
  email: string;
  examTargets: ExamTarget[];
  sprintConfig: SprintConfig;
  streak: {
    current: number;
    best: number;
    freezesRemaining: number;
    lastActiveDate: string | null;
  };
  commandments: string[];
  implementationIntentions: ImplementationIntention[];
  gamificationProfile: GamificationProfile;
  darkMode: boolean;
  syncMode: 'ONLINE_AUTH' | 'LOCAL_FIRST';
}

export interface OutboxItem {
  seq?: number;
  clientMutationId: string;
  entityType: 'target' | 'topic' | 'pyq' | 'mock' | 'wellbeing' | 'settings';
  entityId: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  endpoint: string;
  payload: Record<string, unknown>;
  baseVersion?: number;
  status: 'PENDING' | 'IN_FLIGHT' | 'CONFLICT' | 'FAILED';
  retryCount: number;
  lastError?: string;
  createdAt: string;
}

export class GateOSLocalDB extends Dexie {
  topics!: Table<LocalTopicRecord, string>;
  targets!: Table<LocalTargetRecord, string>;
  pyqs!: Table<LocalPyqRecord, string>;
  mocks!: Table<LocalMockRecord, string>;
  wellbeing!: Table<LocalWellbeingRecord, string>;
  settings!: Table<LocalSettingsRecord, string>;
  outbox!: Table<OutboxItem, number>;

  constructor() {
    super('GateOSLocalDB');
    this.version(1).stores({
      topics: 'clientUuid, _id, subjectCode, track, status, fsrs.nextReviewAt, syncState',
      targets: 'clientUuid, _id, targetDate, subjectCode, isCompleted, syncState',
      pyqs: 'clientUuid, _id, subjectCode, loggedAt, nextResolveAt, syncState',
      mocks: 'clientUuid, _id, tier, paper, takenAt, syncState',
      wellbeing: 'date, syncState',
      settings: 'id',
      outbox: '++seq, clientMutationId, entityType, entityId, status, createdAt',
    });
  }
}

export const db = new GateOSLocalDB();

export async function ensureLocalSeedData(): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const existingSettings = await db.settings.get('active');
  if (!existingSettings) {
    await db.settings.put({
      id: 'active',
      name: 'GATE 2027 Dual Aspirant',
      email: 'local@gate2027.dev',
      examTargets: DEFAULT_EXAM_TARGETS,
      sprintConfig: {
        startDate: today,
        totalDays: 60,
        planningStyle: 'GENERAL_STRATEGY',
        activePhaseLabel: 'Core Mastery & PYQ Strategy',
        dailyReviewCap: 20,
        enableCOA: false,
        bedtimeHour: 23,
        studyMode: 'STRATEGY',
        sequentialOrder: ['DL', 'OS', 'DBMS', 'CN', 'TOC', 'CD', 'ML', 'AI'],
        csCalibration: { Mq: 30.0, Mt: 77.01 },
        daCalibration: { Mq: 26.4, Mt: 72.01 },
      },
      streak: {
        current: 0,
        best: 0,
        freezesRemaining: 2,
        lastActiveDate: null,
      },
      commandments: DEFAULT_COMMANDMENTS,
      implementationIntentions: DEFAULT_IMPLEMENTATION_INTENTIONS,
      gamificationProfile: GamificationProfileSchema.parse({}),
      darkMode: false,
      syncMode: 'LOCAL_FIRST',
    });
  } else {
    const patch: Partial<LocalSettingsRecord> = {};
    if (!existingSettings.sprintConfig.planningStyle) {
      patch.sprintConfig = {
        ...existingSettings.sprintConfig,
        planningStyle: 'GENERAL_STRATEGY',
        activePhaseLabel: 'Core Mastery & PYQ Strategy',
        studyMode:
          existingSettings.sprintConfig.studyMode === 'SPRINT'
            ? 'STRATEGY'
            : existingSettings.sprintConfig.studyMode,
      };
    }
    if (!existingSettings.gamificationProfile) {
      patch.gamificationProfile = GamificationProfileSchema.parse({});
    }
    if (Object.keys(patch).length > 0) {
      await db.settings.update('active', patch);
    }
  }

  // Remove any legacy auto-seeded starter targets that were never completed
  const legacyStarterTargets = await db.targets
    .filter((t) => t.clientUuid.startsWith('starter-tgt-') && !t.isCompleted)
    .toArray();
  if (legacyStarterTargets.length > 0) {
    await db.targets.bulkDelete(legacyStarterTargets.map((t) => t.clientUuid));
  }

  const topicCount = await db.topics.count();
  if (topicCount === 0) {
    const initialTopics: LocalTopicRecord[] = GATE_2027_SYLLABUS_SEED.map((seed) => ({
      clientUuid: seed.clientUuid,
      subjectCode: seed.subjectCode,
      track: seed.track,
      paperTags: seed.paperTags,
      syllabusStatus: seed.syllabusStatus,
      title: seed.title,
      subtag: seed.subtag,
      examWeight: seed.examWeight,
      status: 'NOT_STARTED',
      confidence: 3,
      confidenceHistory: [],
      fsrs: {
        stabilityDays: 1.5,
        difficulty: 4.4,
        reviewCount: 0,
        lapses: 0,
        lastReviewedAt: null,
        nextReviewAt: null,
      },
      stats: {
        pyqsSolved: 0,
        pyqsCorrect: 0,
        mockQsAttempted: 0,
        mockQsCorrect: 0,
      },
      microNoteMarkdown: seed.microNoteMarkdown,
      lastBlurtingText: '',
      __v: 0,
      syncState: 'synced',
    }));
    await db.topics.bulkPut(initialTopics);
  }

  const wbToday = await db.wellbeing.get(today);
  if (!wbToday) {
    await db.wellbeing.put({
      date: today,
      sighCount: 0,
      focusSessions: [],
      doubts: [],
      parkingLotItems: [],
      microWins: [],
      syncState: 'synced',
    });
  }
}
