import { Router } from 'express';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import {
  CompleteTargetSchema,
  ConfidenceLevel,
  CreateTargetSchema,
  SUBJECT_METADATA,
  SubjectCode,
  addDaysIsoDate,
  initializeFsrsState,
} from '@gate-os/shared';
import { DailyTargetModel } from '../models/DailyTarget.js';
import { TopicNodeModel } from '../models/TopicNode.js';
import { UserModel } from '../models/User.js';
import { WellbeingAndFocusLogModel } from '../models/WellbeingAndFocusLog.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { idempotencyMiddleware } from '../middleware/idempotency.js';

export const targetsRouter = Router();

targetsRouter.use(requireAuth);

targetsRouter.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const date = typeof req.query.date === 'string' ? req.query.date : undefined;
    const filter: Record<string, unknown> = { userId: req.user!.userId };
    if (date) filter.targetDate = date;

    const targets = await DailyTargetModel.find(filter)
      .sort({ targetDate: -1, isCompleted: 1, createdAt: 1 })
      .lean();
    res.json({ success: true, data: targets });
  } catch (err) {
    next(err);
  }
});

targetsRouter.post(
  '/',
  idempotencyMiddleware,
  validateBody(CreateTargetSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user!.userId;
      const body = req.body;
      let existing = await DailyTargetModel.findOne({
        userId,
        clientUuid: body.clientUuid,
      });
      if (existing) {
        res.status(200).json({ success: true, data: existing });
        return;
      }

      const target = await DailyTargetModel.create({
        userId,
        clientUuid: body.clientUuid,
        targetDate: body.targetDate,
        subjectCode: body.subjectCode,
        topicTitle: body.topicTitle,
        topicNodeId:
          body.topicNodeId && mongoose.isValidObjectId(body.topicNodeId)
            ? body.topicNodeId
            : undefined,
        estimatedMinutes: body.estimatedMinutes,
        initialConfidence: body.initialConfidence,
        isCompleted: false,
      });

      res.status(201).json({ success: true, data: target });
    } catch (err) {
      next(err);
    }
  }
);

targetsRouter.patch(
  '/:id/complete',
  idempotencyMiddleware,
  validateBody(CompleteTargetSchema),
  async (req: AuthedRequest, res, next) => {
    const session = await mongoose.startSession();
    try {
      const userId = req.user!.userId;
      const idOrUuid = req.params.id;
      let resultPayload: { target: unknown; topicNode: unknown; streak: unknown } | null = null;

      await session.withTransaction(async () => {
        const query = mongoose.isValidObjectId(idOrUuid)
          ? { $or: [{ _id: idOrUuid }, { clientUuid: idOrUuid }], userId }
          : { clientUuid: idOrUuid, userId };

        const target = await DailyTargetModel.findOne(query).session(session);
        if (!target) {
          throw Object.assign(new Error('Target not found'), { statusCode: 404 });
        }

        const user = await UserModel.findById(userId).session(session);
        if (!user) {
          throw Object.assign(new Error('User not found'), { statusCode: 404 });
        }

        const nowIso = req.body.completedAt || new Date().toISOString();
        const confidence = (req.body.initialConfidence ||
          target.initialConfidence ||
          3) as ConfidenceLevel;

        if (!target.isCompleted) {
          target.isCompleted = true;
          target.completedAt = nowIso;
          target.shiftedToRevisionAt = nowIso;
          target.initialConfidence = confidence;
        }

        const fsrs = initializeFsrsState(
          confidence,
          nowIso,
          user.sprintConfig.startDate || new Date().toISOString().slice(0, 10),
          user.sprintConfig.totalDays || 60,
          user.sprintConfig.planningStyle !== 'INTENSIVE_BLOCK'
        );

        let topicNode = target.topicNodeId
          ? await TopicNodeModel.findOne({ _id: target.topicNodeId, userId }).session(session)
          : null;

        if (!topicNode) {
          topicNode = await TopicNodeModel.findOne({
            userId,
            subjectCode: target.subjectCode,
            title: { $regex: `^${target.topicTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
          }).session(session);
        }

        const confidenceEvent = {
          level: confidence,
          stage: 'INITIAL_PREP',
          sourceId: String(target._id),
          recordedAt: nowIso,
        };

        if (topicNode) {
          if (!target.previousTopicSnapshot) {
            target.previousTopicSnapshot = {
              existed: true,
              status: topicNode.status,
              confidence: topicNode.confidence,
              fsrs: { ...topicNode.fsrs },
            };
          }
          topicNode.status = 'IN_REVISION';
          topicNode.confidence = confidence;
          topicNode.confidenceHistory.push(confidenceEvent);
          topicNode.fsrs = fsrs;
          await topicNode.save({ session });
        } else {
          target.previousTopicSnapshot = {
            existed: false,
            status: 'NOT_STARTED',
            confidence: 3,
            fsrs: {
              stabilityDays: 1.5,
              difficulty: 4.4,
              reviewCount: 0,
              lapses: 0,
              lastReviewedAt: null,
              nextReviewAt: null,
            },
          };
          const meta = SUBJECT_METADATA[target.subjectCode as SubjectCode] || SUBJECT_METADATA.DL;
          const created = await TopicNodeModel.create(
            [
              {
                userId,
                clientUuid: `custom-${crypto.randomUUID()}`,
                subjectCode: target.subjectCode,
                track: meta.track,
                paperTags: meta.paperTags,
                syllabusStatus: 'CUSTOM',
                title: target.topicTitle,
                subtag: 'Custom',
                examWeight: 2.0,
                status: 'IN_REVISION',
                confidence,
                confidenceHistory: [confidenceEvent],
                fsrs,
                stats: { pyqsSolved: 0, pyqsCorrect: 0, mockQsAttempted: 0, mockQsCorrect: 0 },
                microNoteMarkdown: '',
                lastBlurtingText: '',
              },
            ],
            { session }
          );
          topicNode = created[0];
        }

        target.topicNodeId = topicNode._id as mongoose.Types.ObjectId;
        await target.save({ session });

        // Update streak & micro-win feed atomically
        const todayStr = nowIso.slice(0, 10);
        const lastActive = user.streak.lastActiveDate;
        if (!lastActive) {
          user.streak.current = 1;
          user.streak.best = Math.max(user.streak.best, 1);
          user.streak.lastActiveDate = todayStr;
        } else if (lastActive !== todayStr) {
          const yesterday = addDaysIsoDate(todayStr, -1);
          if (lastActive === yesterday) {
            user.streak.current += 1;
          } else if (user.streak.freezesRemaining > 0) {
            user.streak.freezesRemaining -= 1;
            user.streak.current += 1;
          } else {
            user.streak.current = 1;
          }
          user.streak.best = Math.max(user.streak.best, user.streak.current);
          user.streak.lastActiveDate = todayStr;
        }
        await user.save({ session });

        await WellbeingAndFocusLogModel.findOneAndUpdate(
          { userId, date: todayStr },
          {
            $setOnInsert: {
              userId,
              clientUuid: `wb-${todayStr}`,
              date: todayStr,
            },
            $push: {
              microWins: {
                id: crypto.randomUUID(),
                text: `Completed "${target.topicTitle}" (${target.subjectCode}) -> shifted to FSRS Revision Queue`,
                createdAt: nowIso,
              },
            },
          },
          { upsert: true, session }
        );

        resultPayload = {
          target: target.toObject(),
          topicNode: topicNode.toObject(),
          streak: user.streak,
        };
      });

      res.json({ success: true, data: resultPayload });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'statusCode' in err && err.statusCode === 404) {
        res.status(404).json({
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: (err as unknown as Error).message },
        });
        return;
      }
      next(err);
    } finally {
      await session.endSession();
    }
  }
);

targetsRouter.patch(
  '/:id/uncomplete',
  idempotencyMiddleware,
  async (req: AuthedRequest, res, next) => {
    const session = await mongoose.startSession();
    try {
      const userId = req.user!.userId;
      const idOrUuid = String(req.params.id);
      let resultPayload: { target: unknown; topicNode: unknown | null } | null = null;

      await session.withTransaction(async () => {
        const query = mongoose.isValidObjectId(idOrUuid)
          ? { $or: [{ _id: idOrUuid }, { clientUuid: idOrUuid }], userId }
          : { clientUuid: idOrUuid, userId };

        const target = await DailyTargetModel.findOne(query).session(session);
        if (!target) {
          throw Object.assign(new Error('Target not found'), { statusCode: 404 });
        }

        const prevSnap = target.previousTopicSnapshot;
        let topicNode = target.topicNodeId
          ? await TopicNodeModel.findOne({ _id: target.topicNodeId, userId }).session(session)
          : null;

        if (!topicNode) {
          topicNode = await TopicNodeModel.findOne({
            userId,
            subjectCode: target.subjectCode,
            title: {
              $regex: `^${target.topicTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
              $options: 'i',
            },
          }).session(session);
        }

        let resultingTopic: unknown | null = null;
        if (topicNode) {
          const isCustomOnly =
            prevSnap?.existed === false &&
            topicNode.syllabusStatus === 'CUSTOM' &&
            topicNode.fsrs.reviewCount === 0 &&
            topicNode.stats.pyqsSolved === 0;

          if (isCustomOnly) {
            await TopicNodeModel.deleteOne({ _id: topicNode._id }).session(session);
            target.topicNodeId = undefined;
          } else {
            topicNode.status = prevSnap?.status || 'NOT_STARTED';
            topicNode.confidence = prevSnap?.confidence || 3;
            if (prevSnap?.fsrs) {
              topicNode.fsrs = prevSnap.fsrs;
            } else {
              topicNode.fsrs = {
                stabilityDays: 1.5,
                difficulty: 4.4,
                reviewCount: 0,
                lapses: 0,
                lastReviewedAt: null,
                nextReviewAt: null,
              };
            }
            topicNode.confidenceHistory = topicNode.confidenceHistory.filter(
              (ev) =>
                !(
                  ev.stage === 'INITIAL_PREP' &&
                  (ev.sourceId === String(target._id) || ev.sourceId === target.clientUuid)
                )
            );
            await topicNode.save({ session });
            resultingTopic = topicNode.toObject();
          }
        }

        const completedDate = (target.completedAt || new Date().toISOString()).slice(0, 10);
        target.isCompleted = false;
        target.completedAt = undefined;
        target.shiftedToRevisionAt = undefined;
        target.previousTopicSnapshot = null;
        await target.save({ session });

        await WellbeingAndFocusLogModel.updateOne(
          { userId, date: completedDate },
          {
            $pull: {
              microWins: {
                text: `Completed "${target.topicTitle}" (${target.subjectCode}) -> shifted to FSRS Revision Queue`,
              },
            },
          },
          { session }
        );

        resultPayload = {
          target: target.toObject(),
          topicNode: resultingTopic,
        };
      });

      res.json({ success: true, data: resultPayload });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'statusCode' in err && err.statusCode === 404) {
        res.status(404).json({
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: (err as unknown as Error).message },
        });
        return;
      }
      next(err);
    } finally {
      await session.endSession();
    }
  }
);

targetsRouter.delete('/:id', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const idOrUuid = req.params.id;
    const query = mongoose.isValidObjectId(idOrUuid)
      ? { $or: [{ _id: idOrUuid }, { clientUuid: idOrUuid }], userId }
      : { clientUuid: idOrUuid, userId };

    const deleted = await DailyTargetModel.findOneAndDelete(query);
    if (!deleted) {
      res.status(404).json({
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'Target not found' },
      });
      return;
    }
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});
