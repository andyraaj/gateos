import { Router } from 'express';
import mongoose from 'mongoose';
import { CreatePyqLogSchema, addDaysIsoDate } from '@gate-os/shared';
import { PyqLogModel } from '../models/PyqLog.js';
import { TopicNodeModel } from '../models/TopicNode.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { idempotencyMiddleware } from '../middleware/idempotency.js';

export const pyqsRouter = Router();
pyqsRouter.use(requireAuth);

pyqsRouter.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const filter: Record<string, unknown> = { userId: req.user!.userId };
    if (typeof req.query.subject === 'string' && req.query.subject) {
      filter.subjectCode = req.query.subject;
    }
    const logs = await PyqLogModel.find(filter).sort({ loggedAt: -1 }).lean();
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

pyqsRouter.get('/summary', async (req: AuthedRequest, res, next) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user!.userId);
    const bySubject = await PyqLogModel.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: '$subjectCode',
          totalSolved: { $sum: '$countSolved' },
          totalCorrect: { $sum: '$countCorrect' },
          totalStarred: { $sum: '$starredCount' },
          sessions: { $sum: 1 },
        },
      },
      { $sort: { totalSolved: -1 } },
    ]);

    const byTopic = await PyqLogModel.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: { subjectCode: '$subjectCode', topicTitle: '$topicTitle' },
          totalSolved: { $sum: '$countSolved' },
          totalCorrect: { $sum: '$countCorrect' },
          totalStarred: { $sum: '$starredCount' },
        },
      },
      { $sort: { totalSolved: -1 } },
      { $limit: 40 },
    ]);

    res.json({ success: true, data: { bySubject, byTopic } });
  } catch (err) {
    next(err);
  }
});

pyqsRouter.get('/red-stars', async (req: AuthedRequest, res, next) => {
  try {
    const items = await PyqLogModel.find({
      userId: req.user!.userId,
      starredCount: { $gt: 0 },
      resolvedAt: null,
    })
      .sort({ nextResolveAt: 1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

pyqsRouter.post(
  '/',
  idempotencyMiddleware,
  validateBody(CreatePyqLogSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user!.userId;
      const body = req.body;
      const existing = await PyqLogModel.findOne({ userId, clientUuid: body.clientUuid });
      if (existing) {
        res.status(200).json({ success: true, data: existing });
        return;
      }

      const loggedAt = body.loggedAt || new Date().toISOString();
      const nextResolveAt =
        body.starredCount > 0 ? `${addDaysIsoDate(loggedAt, 3)}T09:00:00.000Z` : null;

      let topicNode =
        body.topicNodeId && mongoose.isValidObjectId(body.topicNodeId)
          ? await TopicNodeModel.findOne({ _id: body.topicNodeId, userId })
          : await TopicNodeModel.findOne({
              userId,
              subjectCode: body.subjectCode,
              title: {
                $regex: `^${body.topicTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
                $options: 'i',
              },
            });

      const pyqLog = await PyqLogModel.create({
        userId,
        clientUuid: body.clientUuid,
        subjectCode: body.subjectCode,
        topicTitle: body.topicTitle,
        topicNodeId: topicNode?._id,
        countSolved: body.countSolved,
        countCorrect: Math.min(body.countCorrect, body.countSolved),
        questionMix: body.questionMix,
        yearRange: body.yearRange,
        durationMinutes: body.durationMinutes,
        confidenceAfter: body.confidenceAfter,
        starredCount: body.starredCount,
        starredNotes: body.starredNotes || '',
        nextResolveAt,
        loggedAt,
      });

      if (topicNode) {
        topicNode.stats.pyqsSolved += body.countSolved;
        topicNode.stats.pyqsCorrect += Math.min(body.countCorrect, body.countSolved);
        topicNode.confidence = body.confidenceAfter;
        topicNode.confidenceHistory.push({
          level: body.confidenceAfter,
          stage: 'PYQ_SESSION',
          sourceId: String(pyqLog._id),
          recordedAt: loggedAt,
        });
        await topicNode.save();
      }

      res.status(201).json({ success: true, data: pyqLog });
    } catch (err) {
      next(err);
    }
  }
);

pyqsRouter.patch('/:id/resolve-star', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const idOrUuid = req.params.id;
    const query = mongoose.isValidObjectId(idOrUuid)
      ? { $or: [{ _id: idOrUuid }, { clientUuid: idOrUuid }], userId }
      : { clientUuid: idOrUuid, userId };

    const updated = await PyqLogModel.findOneAndUpdate(
      query,
      { $set: { resolvedAt: new Date().toISOString() }, $inc: { __v: 1 } },
      { new: true }
    );
    if (!updated) {
      res.status(404).json({
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'PYQ log not found' },
      });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});
