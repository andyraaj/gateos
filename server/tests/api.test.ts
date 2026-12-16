import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { TopicNodeModel } from '../src/models/TopicNode.js';

let replSet: MongoMemoryReplSet;
let app: ReturnType<typeof createApp>;
let accessToken = '';

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  app = createApp();

  const reg = await request(app).post('/api/v1/auth/register').send({
    email: 'tester@gate2027.dev',
    password: 'StrongPassword123',
    name: 'Test Aspirant',
  });
  expect(reg.status).toBe(201);
  accessToken = reg.body.data.accessToken;
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
});

describe('GATE-OS 2027 Server API Integration', () => {
  it('seeds GATE 2027 CS+DA syllabus on register and returns deterministic briefing', async () => {
    const topicsRes = await request(app)
      .get('/api/v1/topics')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(topicsRes.status).toBe(200);
    expect(topicsRes.body.data.length).toBeGreaterThanOrEqual(25);

    const briefingRes = await request(app)
      .get('/api/v1/assistant/briefing?date=2026-12-16')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(briefingRes.status).toBe(200);
    expect(briefingRes.body.data.phase).toBe('STRATEGY');
    expect(briefingRes.body.data.activeSequentialSubject.code).toBe('DL');
    expect(briefingRes.body.data.warnings.coaRescueActive).toBe(false);
  });

  it('atomically completes a target into TopicNode revision queue and honors X-Idempotency-Key', async () => {
    const idempKey = 'idemp-target-create-1';
    const createRes1 = await request(app)
      .post('/api/v1/targets')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send({
        clientUuid: 'tgt-atomic-1',
        targetDate: '2026-12-16',
        subjectCode: 'DL',
        topicTitle: 'Boolean Algebra, Algebraic Minimization, K-Map & Tabular (Quine-McCluskey) Method',
        estimatedMinutes: 60,
        initialConfidence: 4,
      });
    expect(createRes1.status).toBe(201);
    const targetId = createRes1.body.data._id;

    // Replay same idempotency key -> returns cached 201 without duplicate
    const createRes2 = await request(app)
      .post('/api/v1/targets')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send({
        clientUuid: 'tgt-atomic-1',
        targetDate: '2026-12-16',
        subjectCode: 'DL',
        topicTitle: 'Boolean Algebra, Algebraic Minimization, K-Map & Tabular (Quine-McCluskey) Method',
        estimatedMinutes: 60,
        initialConfidence: 4,
      });
    expect(createRes2.status).toBe(201);
    expect(createRes2.body.data._id).toBe(targetId);

    // Atomic complete -> shifts into IN_REVISION
    const completeRes = await request(app)
      .patch(`/api/v1/targets/${targetId}/complete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('X-Idempotency-Key', 'idemp-complete-1')
      .send({ initialConfidence: 4, completedAt: '2026-12-16T10:00:00.000Z' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.target.isCompleted).toBe(true);
    expect(completeRes.body.data.topicNode.status).toBe('IN_REVISION');
    expect(completeRes.body.data.topicNode.confidenceHistory[0].stage).toBe('INITIAL_PREP');
    expect(completeRes.body.data.streak.current).toBe(1);

    // Uncomplete (revert) -> restores Target and TopicNode back out of IN_REVISION
    const uncompleteRes = await request(app)
      .patch(`/api/v1/targets/${targetId}/uncomplete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('X-Idempotency-Key', 'idemp-uncomplete-1')
      .send({});
    expect(uncompleteRes.status).toBe(200);
    expect(uncompleteRes.body.data.target.isCompleted).toBe(false);
    expect(uncompleteRes.body.data.topicNode.status).toBe('NOT_STARTED');
    expect(uncompleteRes.body.data.topicNode.confidenceHistory).toHaveLength(0);
  });

  it('enforces OCC If-Match version checks returning 409 Conflict on stale update', async () => {
    const topic = await TopicNodeModel.findOne({ subjectCode: 'OS' });
    expect(topic).toBeTruthy();

    const okRes = await request(app)
      .patch(`/api/v1/topics/${topic!._id}/notes`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('If-Match', `"${topic!.__v}"`)
      .send({ microNoteMarkdown: 'Updated EMAT formula' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.__v).toBe(topic!.__v + 1);

    // Stale version -> 409 Conflict
    const staleRes = await request(app)
      .patch(`/api/v1/topics/${topic!._id}/notes`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('If-Match', `"${topic!.__v}"`)
      .send({ microNoteMarkdown: 'Stale overwrite attempt' });
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.error.code).toBe('OCC_CONFLICT');
  });

  it('logs PYQs, computes Mock scores & 4-bucket error analytics, and handles offline batch sync', async () => {
    const pyqRes = await request(app)
      .post('/api/v1/pyqs')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        clientUuid: 'pyq-1',
        subjectCode: 'DL',
        topicTitle: 'Boolean Algebra, Algebraic Minimization, K-Map & Tabular (Quine-McCluskey) Method',
        countSolved: 10,
        countCorrect: 2,
        questionMix: { mcq: 6, msq: 2, nat: 2 },
        confidenceAfter: 5, // High confidence + low accuracy -> triggers Illusion of Competence in mock
        starredCount: 3,
      });
    expect(pyqRes.status).toBe(201);

    const dlTopic = await TopicNodeModel.findOne({
      subjectCode: 'DL',
      title: /Quine-McCluskey/i,
    });

    const mockRes = await request(app)
      .post('/api/v1/mocks')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        clientUuid: 'mock-1',
        tier: 'FULL_LENGTH',
        paper: 'CS',
        testName: 'GateOS Baseline CS FLT 1',
        takenAt: '2026-12-16T09:30:00+05:30',
        shiftAligned: true,
        durationMinutes: 180,
        maxMarks: 100,
        breakdown: {
          c1: 15,
          w1: 6,
          c2: 18,
          w2: 3,
          msqCorrect: 3,
          msqWrong: 1,
          msqMarks: 5,
          natCorrect: 4,
          natWrong: 1,
          natMarks: 7,
          unattempted: 10,
          guessedAttempted: 4,
          guessedCorrect: 1,
        },
        errorLogs: [
          {
            questionRef: 'Q14',
            subjectCode: 'DL',
            bucket: 'READING_UNIT',
            marksLost: 2.67,
            rootCause: 'Missed active-low enable bit',
            preventionRule: 'Circle active-low bubbles before truth table',
            redStarred: true,
          },
        ],
        topicConfidenceUpdates: [
          {
            topicNodeId: String(dlTopic!._id),
            newConfidence: 5,
            attempted: 4,
            correct: 1,
          },
        ],
      });
    expect(mockRes.status).toBe(201);
    expect(mockRes.body.data.negativeTax).toBe(4);
    expect(mockRes.body.meta.hypercorrectionTriggered.length).toBe(1);

    const analyticsRes = await request(app)
      .get('/api/v1/mocks/error-analytics')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.buckets.READING_UNIT.marksLost).toBe(2.67);
  });

  it('covers V-Model integration: revisions, wellbeing/doubts, debrief, backup & batch sync', async () => {
    // 1. Settings update with gamificationProfile
    const settingsRes = await request(app)
      .patch('/api/v1/auth/settings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        gamificationProfile: {
          claimedMilestones: ['ms-lv2'],
          goldSpent: 80,
          sfxEnabled: true,
        },
      });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.gamificationProfile.claimedMilestones).toContain('ms-lv2');

    // 2. Revision review + OCC check
    const topic = await TopicNodeModel.findOne({ subjectCode: 'DL', title: /Quine-McCluskey/i });
    const revRes = await request(app)
      .post(`/api/v1/revisions/${topic!._id}/review`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('If-Match', `"${topic!.__v}"`)
      .send({
        grade: 3,
        confidence: 4,
        blurtingText: 'Prime implicants and essential prime implicants via tabular grouping.',
      });
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.fsrs.reviewCount).toBe(1);

    const dueRes = await request(app)
      .get('/api/v1/revisions/due?date=2030-01-01')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(dueRes.status).toBe(200);
    expect(dueRes.body.data.mandatory.length).toBeGreaterThanOrEqual(1);

    const drillRes = await request(app)
      .get('/api/v1/revisions/interleaved-drill')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(drillRes.status).toBe(200);
    expect(drillRes.body.data.items).toHaveLength(3);

    // 3. Wellbeing, Focus, Doubts & Parking Lot
    const today = new Date().toISOString().slice(0, 10);
    const wbPut = await request(app)
      .put('/api/v1/wellbeing/daily')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ date: today, sleepHours: 7.5, energyRating: 4, anxietyRating: 2, sighCount: 1 });
    expect(wbPut.status).toBe(200);

    const focusRes = await request(app)
      .post('/api/v1/focus/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        date: today,
        startedAt: `${today}T09:30:00.000Z`,
        durationMin: 90,
        mode: 'ULTRADIAN_90',
        subjectCode: 'DL',
        completed: true,
      });
    expect(focusRes.status).toBe(201);

    const doubtRes = await request(app)
      .post('/api/v1/doubts')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        date: today,
        subjectCode: 'DL',
        topicTitle: 'Quine-McCluskey',
        questionText: 'How to handle don’t-care minterms in Petrick’s method?',
      });
    expect(doubtRes.status).toBe(201);
    const doubtId = doubtRes.body.data.doubts[0].id;

    const resolveDoubtRes = await request(app)
      .patch(`/api/v1/doubts/${doubtId}/resolve`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ resolutionNote: 'Include don’t-cares in grouping, omit from prime implicant chart.' });
    expect(resolveDoubtRes.status).toBe(200);

    // 4. Deterministic Coach Debrief & JSON Backup Export
    const debriefRes = await request(app)
      .post('/api/v1/assistant/debrief')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        mode: 'FEYNMAN_CRITIQUE',
        subjectCode: 'DL',
        topicTitle: 'Quine-McCluskey',
        studentText: 'Group minterms by 1-count, combine adjacent pairs, extract essential prime implicants.',
      });
    expect(debriefRes.status).toBe(200);
    expect(debriefRes.body.data.usedFallback).toBe(true);

    const exportRes = await request(app)
      .get('/api/v1/backup/export')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.schemaVersion).toBe('gate-os-2027-v1');

    // 5. Batch Sync with APPLIED + DUPLICATE
    const batchPayload = {
      operations: [
        {
          clientMutationId: 'batch-sync-op-1',
          entityType: 'target',
          entityId: 'tgt-batch-1',
          method: 'POST',
          endpoint: '/targets',
          payload: {
            clientUuid: 'tgt-batch-1',
            targetDate: today,
            subjectCode: 'GA',
            topicTitle: 'Spatial Aptitude Rotation',
            estimatedMinutes: 30,
            initialConfidence: 4,
          },
          createdAt: new Date().toISOString(),
        },
      ],
    };
    const sync1 = await request(app)
      .post('/api/v1/sync/batch')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(batchPayload);
    expect(sync1.status).toBe(200);
    expect(sync1.body.data.results[0].status).toBe('APPLIED');

    const sync2 = await request(app)
      .post('/api/v1/sync/batch')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(batchPayload);
    expect(sync2.status).toBe(200);
    expect(sync2.body.data.results[0].status).toBe('DUPLICATE');
  });
});
