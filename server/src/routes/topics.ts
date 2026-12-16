import { Router } from 'express';
import mongoose from 'mongoose';
import {
  ConfidenceLevel,
  ReviewTopicSchema,
  TopicNodeDTO,
  UpdateTopicNotesSchema,
  computeNextFsrsState,
  rankAndCapRevisions,
} from '@gate-os/shared';
import { TopicNodeModel } from '../models/TopicNode.js';
import { UserModel } from '../models/User.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { idempotencyMiddleware } from '../middleware/idempotency.js';
import { parseIfMatchVersion } from '../middleware/errorHandler.js';

export const topicsRouter = Router();
topicsRouter.use(requireAuth);

function mapTopicFilter(userId: string, idOrUuid: string) {
  return mongoose.isValidObjectId(idOrUuid)
    ? { $or: [{ _id: idOrUuid }, { clientUuid: idOrUuid }], userId }
    : { clientUuid: idOrUuid, userId };
}

topicsRouter.get('/topics', async (req: AuthedRequest, res, next) => {
  try {
    const filter: Record<string, unknown> = { userId: req.user!.userId };
    if (typeof req.query.subject === 'string' && req.query.subject) {
      filter.subjectCode = req.query.subject;
    }
    if (typeof req.query.track === 'string' && req.query.track) {
      filter.track = req.query.track;
    }
    if (typeof req.query.paper === 'string' && req.query.paper) {
      filter.paperTags = req.query.paper;
    }
    const topics = await TopicNodeModel.find(filter).sort({ subjectCode: 1, title: 1 }).lean();
    res.json({ success: true, data: topics });
  } catch (err) {
    next(err);
  }
});

topicsRouter.get('/revisions/due', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const asOfDate =
      typeof req.query.date === 'string'
        ? req.query.date
        : new Date().toISOString().slice(0, 10);

    const [user, topics] = await Promise.all([
      UserModel.findById(userId).lean(),
      TopicNodeModel.find({
        userId,
        status: { $in: ['IN_REVISION', 'MASTERED'] },
      }).lean(),
    ]);

    const cap = user?.sprintConfig?.dailyReviewCap || 20;
    const dtoList = topics.map((t) => ({
      ...t,
      _id: String(t._id),
    })) as unknown as TopicNodeDTO[];

    const ranked = rankAndCapRevisions(dtoList, asOfDate, cap);
    res.json({
      success: true,
      data: ranked,
      meta: { asOfDate, dailyCap: cap },
    });
  } catch (err) {
    next(err);
  }
});

topicsRouter.get('/revisions/interleaved-drill', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const topics = await TopicNodeModel.find({
      userId,
      syllabusStatus: { $ne: 'REMOVED_2027' },
    }).lean();

    const pickOne = (track: string) => {
      const pool = topics.filter((t) => t.track === track);
      if (pool.length === 0) return null;
      // Prefer topics in revision or lower confidence
      const sorted = [...pool].sort((a, b) => {
        const aScore = (a.status === 'IN_REVISION' ? -2 : 0) + a.confidence;
        const bScore = (b.status === 'IN_REVISION' ? -2 : 0) + b.confidence;
        return aScore - bScore;
      });
      return sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];
    };

    const drill = {
      durationMinutes: 30,
      items: [pickOne('T1_PARALLEL'), pickOne('T2_BUCKET1'), pickOne('T3_SEQUENTIAL')].filter(
        Boolean
      ),
    };
    res.json({ success: true, data: drill });
  } catch (err) {
    next(err);
  }
});

topicsRouter.post(
  '/revisions/:topicId/review',
  idempotencyMiddleware,
  validateBody(ReviewTopicSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user!.userId;
      const expectedVersion = parseIfMatchVersion(req.header('If-Match'));
      const query = mapTopicFilter(userId, String(req.params.topicId));
      const topic = await TopicNodeModel.findOne(query);

      if (!topic) {
        res.status(404).json({
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: 'Topic not found' },
        });
        return;
      }

      if (expectedVersion !== undefined && topic.__v !== expectedVersion) {
        res.status(409).json({
          success: false,
          data: null,
          error: {
            code: 'OCC_CONFLICT',
            message: 'Topic was updated elsewhere. Merge required.',
            details: { serverVersion: topic.__v, serverDoc: topic.toObject() },
          },
        });
        return;
      }

      const user = await UserModel.findById(userId).lean();
      const reviewedAtIso = req.body.reviewedAt || new Date().toISOString();
      const grade = req.body.grade as 1 | 2 | 3 | 4;
      const confidence = req.body.confidence as ConfidenceLevel;

      const updatedFsrs = computeNextFsrsState({
        current: topic.fsrs,
        grade,
        confidence,
        reviewedAtIso,
        sprintStartDate: user?.sprintConfig?.startDate || new Date().toISOString().slice(0, 10),
        totalDays: user?.sprintConfig?.totalDays || 60,
        flexibleStrategy: user?.sprintConfig?.planningStyle !== 'INTENSIVE_BLOCK',
      });

      const nextStatus =
        updatedFsrs.fsrs.reviewCount >= 3 && confidence >= 4 && grade >= 3
          ? 'MASTERED'
          : 'IN_REVISION';

      const atomicFilter: Record<string, unknown> = {
        _id: topic._id,
        userId,
      };
      if (expectedVersion !== undefined) atomicFilter.__v = expectedVersion;

      const updated = await TopicNodeModel.findOneAndUpdate(
        atomicFilter,
        {
          $set: {
            status: nextStatus,
            confidence,
            fsrs: updatedFsrs.fsrs,
            ...(req.body.blurtingText !== undefined
              ? { lastBlurtingText: req.body.blurtingText }
              : {}),
          },
          $push: {
            confidenceHistory: {
              level: confidence,
              stage: 'REVISION',
              recordedAt: reviewedAtIso,
            },
          },
          $inc: { __v: 1 },
        },
        { new: true }
      );

      if (!updated) {
        res.status(409).json({
          success: false,
          data: null,
          error: { code: 'OCC_CONFLICT', message: 'Concurrent modification detected' },
        });
        return;
      }

      res.setHeader('ETag', `"${updated.__v}"`);
      res.json({
        success: true,
        data: updated,
        meta: { nextGapDays: updatedFsrs.nextGapDays, sprintMode: updatedFsrs.sprintMode },
      });
    } catch (err) {
      next(err);
    }
  }
);

topicsRouter.patch(
  '/topics/:id/notes',
  validateBody(UpdateTopicNotesSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user!.userId;
      const expectedVersion = parseIfMatchVersion(req.header('If-Match'));
      const baseQuery = mapTopicFilter(userId, String(req.params.id));

      const existing = await TopicNodeModel.findOne(baseQuery);
      if (!existing) {
        res.status(404).json({
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: 'Topic not found' },
        });
        return;
      }

      if (expectedVersion !== undefined && existing.__v !== expectedVersion) {
        res.status(409).json({
          success: false,
          data: null,
          error: {
            code: 'OCC_CONFLICT',
            message: 'Topic notes were modified concurrently.',
            details: { serverVersion: existing.__v, serverDoc: existing.toObject() },
          },
        });
        return;
      }

      const updateFields: Record<string, unknown> = {};
      if (req.body.microNoteMarkdown !== undefined) {
        updateFields.microNoteMarkdown = req.body.microNoteMarkdown;
      }
      if (req.body.lastBlurtingText !== undefined) {
        updateFields.lastBlurtingText = req.body.lastBlurtingText;
      }
      if (req.body.confidence !== undefined) {
        updateFields.confidence = req.body.confidence;
      }

      const atomicQuery: Record<string, unknown> = { _id: existing._id, userId };
      if (expectedVersion !== undefined) atomicQuery.__v = expectedVersion;

      const updated = await TopicNodeModel.findOneAndUpdate(
        atomicQuery,
        { $set: updateFields, $inc: { __v: 1 } },
        { new: true }
      );

      if (!updated) {
        res.status(409).json({
          success: false,
          data: null,
          error: { code: 'OCC_CONFLICT', message: 'Concurrent modification detected' },
        });
        return;
      }

      res.setHeader('ETag', `"${updated.__v}"`);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);
