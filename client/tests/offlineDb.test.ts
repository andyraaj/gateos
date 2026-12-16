import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, ensureLocalSeedData } from '../src/db/dexieDb.js';
import { initializeFsrsState, rankAndCapRevisions } from '@gate-os/shared';

describe('Offline-First Dexie Storage & Outbox Queue', () => {
  beforeEach(async () => {
    await db.open();
    await Promise.all(db.tables.map((t) => t.clear()));
    await ensureLocalSeedData();
  });

  it('seeds GATE 2027 syllabus without preset targets and supports manual target check/revert', async () => {
    const topics = await db.topics.toArray();
    expect(topics.length).toBeGreaterThanOrEqual(25);
    const settings = await db.settings.get('active');
    expect(settings?.sprintConfig.dailyReviewCap).toBe(20);
    expect(settings?.sprintConfig.enableCOA).toBe(false);
    expect(settings?.sprintConfig.planningStyle).toBe('GENERAL_STRATEGY');

    const today = new Date().toISOString().slice(0, 10);
    // Today's targets start empty (purely manual)
    expect(await db.targets.where('targetDate').equals(today).count()).toBe(0);
  });

  it('persists manual target completion, instant shift to Revision Planner, and revert in IndexedDB', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const sampleTopic = await db.topics.filter((t) => t.subjectCode === 'MATH').first();
    expect(sampleTopic).toBeTruthy();

    const tgt = {
      clientUuid: 'manual-tgt-1',
      targetDate: today,
      subjectCode: 'MATH',
      topicTitle: sampleTopic!.title,
      topicNodeId: sampleTopic!.clientUuid,
      estimatedMinutes: 60,
      initialConfidence: 3,
      isCompleted: false,
      syncState: 'pending' as const,
    };
    await db.targets.put(tgt);

    const nowIso = `${today}T10:00:00.000Z`;
    const fsrs = initializeFsrsState(3, nowIso, today, 60, true);

    await db.targets.update(tgt.clientUuid, {
      isCompleted: true,
      completedAt: nowIso,
      shiftedToRevisionAt: nowIso,
      syncState: 'pending',
    });

    await db.topics.update(sampleTopic!.clientUuid, {
      status: 'IN_REVISION',
      confidence: 3,
      fsrs,
      syncState: 'pending',
    });

    await db.outbox.add({
      clientMutationId: 'mut-offline-1',
      entityType: 'target',
      entityId: tgt.clientUuid,
      method: 'PATCH',
      endpoint: `/targets/${tgt.clientUuid}/complete`,
      payload: { initialConfidence: 3, completedAt: nowIso },
      status: 'PENDING',
      retryCount: 0,
      createdAt: nowIso,
    });

    const dueTomorrow = fsrs.nextReviewAt!.slice(0, 10);
    const ranked = rankAndCapRevisions(await db.topics.toArray(), dueTomorrow, 20);
    expect(ranked.mandatory.some((r) => r.topic.clientUuid === sampleTopic!.clientUuid)).toBe(true);
    expect(await db.outbox.count()).toBe(1);

    // Revert target & topic back to original state
    await db.targets.update(tgt.clientUuid, {
      isCompleted: false,
      completedAt: undefined,
      shiftedToRevisionAt: undefined,
      syncState: 'pending',
    });
    await db.topics.update(sampleTopic!.clientUuid, {
      status: 'NOT_STARTED',
      fsrs: {
        stabilityDays: 1.5,
        difficulty: 4.4,
        reviewCount: 0,
        lapses: 0,
        lastReviewedAt: null,
        nextReviewAt: null,
      },
      syncState: 'pending',
    });
    const rankedAfterRevert = rankAndCapRevisions(await db.topics.toArray(), dueTomorrow, 20);
    expect(
      rankedAfterRevert.mandatory.some((r) => r.topic.clientUuid === sampleTopic!.clientUuid)
    ).toBe(false);
  });
});
