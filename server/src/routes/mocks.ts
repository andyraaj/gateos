import { Router } from 'express';
import mongoose from 'mongoose';
import {
  CreateMockTestSchema,
  TopicNodeDTO,
  applyHypercorrectionReset,
  computeMockMetrics,
  evaluateTopicCalibration,
} from '@gate-os/shared';
import { MockTestModel } from '../models/MockTest.js';
import { TopicNodeModel } from '../models/TopicNode.js';
import { UserModel } from '../models/User.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { idempotencyMiddleware } from '../middleware/idempotency.js';

export const mocksRouter = Router();
mocksRouter.use(requireAuth);

mocksRouter.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const filter: Record<string, unknown> = { userId: req.user!.userId };
    if (typeof req.query.tier === 'string' && req.query.tier) {
      filter.tier = req.query.tier;
    }
    if (typeof req.query.paper === 'string' && req.query.paper) {
      filter.paper = req.query.paper;
    }
    const mocks = await MockTestModel.find(filter).sort({ takenAt: -1 }).lean();
    res.json({ success: true, data: mocks });
  } catch (err) {
    next(err);
  }
});

mocksRouter.get('/error-analytics', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const mocks = await MockTestModel.find({ userId }).sort({ takenAt: -1 }).lean();

    const buckets: Record<string, { count: number; marksLost: number }> = {
      CONCEPT: { count: 0, marksLost: 0 },
      CALC_VCALC: { count: 0, marksLost: 0 },
      READING_UNIT: { count: 0, marksLost: 0 },
      TIME_EGO: { count: 0, marksLost: 0 },
    };

    const repeatedRules: Record<string, { rule: string; bucket: string; count: number; marksLost: number }> = {};

    let totalGuessed = 0;
    let totalGuessedCorrect = 0;
    let totalNegativeTax = 0;

    for (const m of mocks) {
      totalGuessed += m.breakdown?.guessedAttempted || 0;
      totalGuessedCorrect += m.breakdown?.guessedCorrect || 0;
      totalNegativeTax += m.negativeTax || 0;

      for (const err of m.errorLogs || []) {
        if (buckets[err.bucket]) {
          buckets[err.bucket].count += 1;
          buckets[err.bucket].marksLost = Number(
            (buckets[err.bucket].marksLost + err.marksLost).toFixed(2)
          );
        }
        const key = `${err.bucket}:${err.preventionRule.toLowerCase().trim()}`;
        if (!repeatedRules[key]) {
          repeatedRules[key] = {
            rule: err.preventionRule,
            bucket: err.bucket,
            count: 0,
            marksLost: 0,
          };
        }
        repeatedRules[key].count += 1;
        repeatedRules[key].marksLost = Number(
          (repeatedRules[key].marksLost + err.marksLost).toFixed(2)
        );
      }
    }

    const topMistakes = Object.values(repeatedRules)
      .sort((a, b) => b.marksLost - a.marksLost)
      .slice(0, 8);

    res.json({
      success: true,
      data: {
        buckets,
        topMistakes,
        guessStats: {
          guessedAttempted: totalGuessed,
          guessedCorrect: totalGuessedCorrect,
          hitRatePct:
            totalGuessed > 0
              ? Number(((totalGuessedCorrect / totalGuessed) * 100).toFixed(1))
              : null,
          totalNegativeTax: Number(totalNegativeTax.toFixed(2)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

mocksRouter.post(
  '/',
  idempotencyMiddleware,
  validateBody(CreateMockTestSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user!.userId;
      const body = req.body;

      const existing = await MockTestModel.findOne({ userId, clientUuid: body.clientUuid });
      if (existing) {
        res.status(200).json({ success: true, data: existing });
        return;
      }

      const user = await UserModel.findById(userId).lean();
      const calibParams =
        body.paper === 'CS'
          ? user?.sprintConfig?.csCalibration
          : user?.sprintConfig?.daCalibration;

      const metrics = computeMockMetrics(
        body.breakdown,
        body.maxMarks,
        body.paper,
        calibParams
      );

      const stage =
        body.tier === 'FULL_LENGTH'
          ? 'FULL_MOCK'
          : body.tier === 'SUBJECT_WISE'
            ? 'SUBJECT_MOCK'
            : 'TOPIC_MOCK';

      const mock = await MockTestModel.create({
        userId,
        clientUuid: body.clientUuid,
        tier: body.tier,
        paper: body.paper,
        subjectCode: body.subjectCode,
        topicTitle: body.topicTitle,
        testName: body.testName,
        takenAt: body.takenAt,
        shiftAligned: body.shiftAligned,
        durationMinutes: body.durationMinutes,
        maxMarks: body.maxMarks,
        breakdown: body.breakdown,
        netMarks: metrics.netMarks,
        negativeTax: metrics.negativeTax,
        accuracyPct: metrics.accuracyPct,
        projectedGateScore: metrics.projectedGateScore,
        preMockWorryText: body.preMockWorryText || '',
        errorLogs: body.errorLogs.map((e: Record<string, unknown>) => ({
          ...e,
          topicNodeId:
            typeof e.topicNodeId === 'string' && mongoose.isValidObjectId(e.topicNodeId)
              ? e.topicNodeId
              : undefined,
        })),
        topicConfidenceUpdates: body.topicConfidenceUpdates
          .filter((u: { topicNodeId: string }) => mongoose.isValidObjectId(u.topicNodeId))
          .map((u: { topicNodeId: string; newConfidence: number }) => ({
            topicNodeId: u.topicNodeId,
            newConfidence: u.newConfidence,
          })),
      });

      const hypercorrectionTriggered: string[] = [];

      for (const upd of body.topicConfidenceUpdates) {
        const query = mongoose.isValidObjectId(upd.topicNodeId)
          ? { $or: [{ _id: upd.topicNodeId }, { clientUuid: upd.topicNodeId }], userId }
          : { clientUuid: upd.topicNodeId, userId };
        const topic = await TopicNodeModel.findOne(query);
        if (!topic) continue;

        topic.stats.mockQsAttempted += upd.attempted || 1;
        topic.stats.mockQsCorrect += upd.correct || 0;
        topic.confidence = upd.newConfidence;
        topic.confidenceHistory.push({
          level: upd.newConfidence,
          stage,
          sourceId: String(mock._id),
          recordedAt: body.takenAt,
        });

        const evalRes = evaluateTopicCalibration({
          ...topic.toObject(),
          _id: String(topic._id),
        } as unknown as TopicNodeDTO);

        if (evalRes.triggerHypercorrection) {
          topic.fsrs.stabilityDays = applyHypercorrectionReset(topic.fsrs.stabilityDays);
          topic.fsrs.nextReviewAt = new Date().toISOString();
          topic.confidenceHistory.push({
            level: Math.max(1, upd.newConfidence - 1),
            stage: 'CALIBRATION_RESET',
            sourceId: String(mock._id),
            recordedAt: new Date().toISOString(),
          });
          hypercorrectionTriggered.push(topic.title);
        }

        await topic.save();
      }

      res.status(201).json({
        success: true,
        data: mock,
        meta: {
          hypercorrectionTriggered,
          negativeTaxWarning: metrics.negativeTax > 4.0,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
