import { Router } from 'express';
import {
  SyncBatchSchema,
  CreateTargetSchema,
  CreatePyqLogSchema,
  CreateMockTestSchema,
  computeMockMetrics,
  initializeFsrsState,
  SUBJECT_METADATA,
  SubjectCode,
  ConfidenceLevel,
  addDaysIsoDate,
  computeNextFsrsState,
} from '@gate-os/shared';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { IdempotencyLogModel } from '../models/IdempotencyLog.js';
import { DailyTargetModel } from '../models/DailyTarget.js';
import { TopicNodeModel } from '../models/TopicNode.js';
import { PyqLogModel } from '../models/PyqLog.js';
import { MockTestModel } from '../models/MockTest.js';
import { UserModel } from '../models/User.js';

export const syncRouter = Router();
syncRouter.use(requireAuth);

syncRouter.post(
  '/batch',
  validateBody(SyncBatchSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user!.userId;
      const results: {
        clientMutationId: string;
        status: 'APPLIED' | 'DUPLICATE' | 'CONFLICT' | 'ERROR';
        serverDoc?: unknown;
        error?: string;
      }[] = [];

      const user = await UserModel.findById(userId);

      for (const op of req.body.operations) {
        const alreadyLogged = await IdempotencyLogModel.findOne({
          userId,
          key: op.clientMutationId,
        }).lean();

        if (alreadyLogged) {
          results.push({
            clientMutationId: op.clientMutationId,
            status: 'DUPLICATE',
            serverDoc: alreadyLogged.responseBody,
          });
          continue;
        }

        try {
          let serverDoc: unknown = null;

          if (op.entityType === 'target' && op.method === 'POST') {
            const parsed = CreateTargetSchema.parse(op.payload);
            const existing = await DailyTargetModel.findOne({
              userId,
              clientUuid: parsed.clientUuid,
            });
            serverDoc =
              existing ||
              (await DailyTargetModel.create({
                userId,
                clientUuid: parsed.clientUuid,
                targetDate: parsed.targetDate,
                subjectCode: parsed.subjectCode,
                topicTitle: parsed.topicTitle,
                estimatedMinutes: parsed.estimatedMinutes,
                initialConfidence: parsed.initialConfidence,
                isCompleted: false,
              }));
          } else if (
            op.entityType === 'target' &&
            op.method === 'PATCH' &&
            op.endpoint.includes('/complete')
          ) {
            const target = await DailyTargetModel.findOne({
              $or: [
                ...(mongoose.isValidObjectId(op.entityId) ? [{ _id: op.entityId }] : []),
                { clientUuid: op.entityId },
              ],
              userId,
            });
            if (!target) {
              results.push({
                clientMutationId: op.clientMutationId,
                status: 'ERROR',
                error: 'Target not found',
              });
              continue;
            }
            const nowIso = (op.payload.completedAt as string) || new Date().toISOString();
            const conf = ((op.payload.initialConfidence as number) ||
              target.initialConfidence ||
              3) as ConfidenceLevel;
            target.isCompleted = true;
            target.completedAt = nowIso;
            target.shiftedToRevisionAt = nowIso;
            target.initialConfidence = conf;

            const fsrs = initializeFsrsState(
              conf,
              nowIso,
              user?.sprintConfig.startDate || new Date().toISOString().slice(0, 10),
              user?.sprintConfig.totalDays || 60,
              user?.sprintConfig.planningStyle !== 'INTENSIVE_BLOCK'
            );
            let topicNode = await TopicNodeModel.findOne({
              userId,
              subjectCode: target.subjectCode,
              title: target.topicTitle,
            });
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
              topicNode.confidence = conf;
              topicNode.fsrs = fsrs;
              topicNode.confidenceHistory.push({
                level: conf,
                stage: 'INITIAL_PREP',
                sourceId: String(target._id),
                recordedAt: nowIso,
              });
              await topicNode.save();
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
              topicNode = await TopicNodeModel.create({
                userId,
                clientUuid: `custom-${crypto.randomUUID()}`,
                subjectCode: target.subjectCode,
                track: meta.track,
                paperTags: meta.paperTags,
                syllabusStatus: 'CUSTOM',
                title: target.topicTitle,
                examWeight: 2.0,
                status: 'IN_REVISION',
                confidence: conf,
                confidenceHistory: [
                  { level: conf, stage: 'INITIAL_PREP', sourceId: String(target._id), recordedAt: nowIso },
                ],
                fsrs,
              });
            }
            target.topicNodeId = topicNode._id as mongoose.Types.ObjectId;
            await target.save();
            serverDoc = { target, topicNode };
          } else if (
            op.entityType === 'target' &&
            op.method === 'PATCH' &&
            op.endpoint.includes('/uncomplete')
          ) {
            const target = await DailyTargetModel.findOne({
              $or: [
                ...(mongoose.isValidObjectId(op.entityId) ? [{ _id: op.entityId }] : []),
                { clientUuid: op.entityId },
              ],
              userId,
            });
            if (!target) {
              results.push({
                clientMutationId: op.clientMutationId,
                status: 'ERROR',
                error: 'Target not found',
              });
              continue;
            }
            const prevSnap = target.previousTopicSnapshot;
            const topicNode = target.topicNodeId
              ? await TopicNodeModel.findOne({ _id: target.topicNodeId, userId })
              : await TopicNodeModel.findOne({
                  userId,
                  subjectCode: target.subjectCode,
                  title: target.topicTitle,
                });

            if (topicNode) {
              if (
                prevSnap?.existed === false &&
                topicNode.syllabusStatus === 'CUSTOM' &&
                topicNode.fsrs.reviewCount === 0 &&
                topicNode.stats.pyqsSolved === 0
              ) {
                await TopicNodeModel.deleteOne({ _id: topicNode._id });
                target.topicNodeId = undefined;
              } else {
                topicNode.status = prevSnap?.status || 'NOT_STARTED';
                topicNode.confidence = prevSnap?.confidence || 3;
                topicNode.fsrs = prevSnap?.fsrs || {
                  stabilityDays: 1.5,
                  difficulty: 4.4,
                  reviewCount: 0,
                  lapses: 0,
                  lastReviewedAt: null,
                  nextReviewAt: null,
                };
                topicNode.confidenceHistory = topicNode.confidenceHistory.filter(
                  (ev) =>
                    !(
                      ev.stage === 'INITIAL_PREP' &&
                      (ev.sourceId === String(target._id) || ev.sourceId === target.clientUuid)
                    )
                );
                await topicNode.save();
              }
            }
            target.isCompleted = false;
            target.completedAt = undefined;
            target.shiftedToRevisionAt = undefined;
            target.previousTopicSnapshot = null;
            await target.save();
            serverDoc = { target, topicNode };
          } else if (op.entityType === 'topic' && op.endpoint.includes('/review')) {
            const topic = await TopicNodeModel.findOne({
              $or: [
                ...(mongoose.isValidObjectId(op.entityId) ? [{ _id: op.entityId }] : []),
                { clientUuid: op.entityId },
              ],
              userId,
            });
            if (!topic) {
              results.push({
                clientMutationId: op.clientMutationId,
                status: 'ERROR',
                error: 'Topic not found',
              });
              continue;
            }
            if (op.baseVersion !== undefined && topic.__v !== op.baseVersion) {
              results.push({
                clientMutationId: op.clientMutationId,
                status: 'CONFLICT',
                serverDoc: topic.toObject(),
              });
              continue;
            }
            const grade = (op.payload.grade as 1 | 2 | 3 | 4) || 3;
            const confidence = (op.payload.confidence as ConfidenceLevel) || 3;
            const reviewedAtIso = (op.payload.reviewedAt as string) || new Date().toISOString();
            const nextFsrs = computeNextFsrsState({
              current: topic.fsrs,
              grade,
              confidence,
              reviewedAtIso,
              sprintStartDate: user?.sprintConfig.startDate || new Date().toISOString().slice(0, 10),
              totalDays: user?.sprintConfig.totalDays || 60,
              flexibleStrategy: user?.sprintConfig.planningStyle !== 'INTENSIVE_BLOCK',
            });
            topic.fsrs = nextFsrs.fsrs;
            topic.confidence = confidence;
            if (typeof op.payload.blurtingText === 'string') {
              topic.lastBlurtingText = op.payload.blurtingText;
            }
            topic.confidenceHistory.push({
              level: confidence,
              stage: 'REVISION',
              recordedAt: reviewedAtIso,
            });
            await topic.save();
            serverDoc = topic;
          } else if (op.entityType === 'pyq' && op.method === 'POST') {
            const parsed = CreatePyqLogSchema.parse(op.payload);
            const loggedAt = parsed.loggedAt || new Date().toISOString();
            serverDoc =
              (await PyqLogModel.findOne({ userId, clientUuid: parsed.clientUuid })) ||
              (await PyqLogModel.create({
                userId,
                ...parsed,
                nextResolveAt:
                  parsed.starredCount > 0 ? `${addDaysIsoDate(loggedAt, 3)}T09:00:00.000Z` : null,
                loggedAt,
              }));
          } else if (op.entityType === 'mock' && op.method === 'POST') {
            const parsed = CreateMockTestSchema.parse(op.payload);
            const existingMock = await MockTestModel.findOne({
              userId,
              clientUuid: parsed.clientUuid,
            });
            if (existingMock) {
              serverDoc = existingMock;
            } else {
              const metrics = computeMockMetrics(parsed.breakdown, parsed.maxMarks, parsed.paper);
              serverDoc = await MockTestModel.create({
                userId,
                ...parsed,
                netMarks: metrics.netMarks,
                negativeTax: metrics.negativeTax,
                accuracyPct: metrics.accuracyPct,
                projectedGateScore: metrics.projectedGateScore,
              });
            }
          } else if (op.entityType === 'target' && op.method === 'DELETE') {
            await DailyTargetModel.findOneAndDelete({
              $or: [
                ...(mongoose.isValidObjectId(op.entityId) ? [{ _id: op.entityId }] : []),
                { clientUuid: op.entityId },
              ],
              userId,
            });
            serverDoc = { deleted: true };
          } else if (
            op.entityType === 'pyq' &&
            op.method === 'PATCH' &&
            op.endpoint.includes('/resolve-star')
          ) {
            serverDoc = await PyqLogModel.findOneAndUpdate(
              {
                $or: [
                  ...(mongoose.isValidObjectId(op.entityId) ? [{ _id: op.entityId }] : []),
                  { clientUuid: op.entityId },
                ],
                userId,
              },
              {
                $set: {
                  resolvedAt: (op.payload.resolvedAt as string) || new Date().toISOString(),
                },
                $inc: { __v: 1 },
              },
              { new: true }
            );
          } else if (
            op.entityType === 'topic' &&
            op.method === 'PATCH' &&
            op.endpoint.includes('/notes')
          ) {
            const topic = await TopicNodeModel.findOne({
              $or: [
                ...(mongoose.isValidObjectId(op.entityId) ? [{ _id: op.entityId }] : []),
                { clientUuid: op.entityId },
              ],
              userId,
            });
            if (topic) {
              if (op.baseVersion !== undefined && topic.__v !== op.baseVersion) {
                results.push({
                  clientMutationId: op.clientMutationId,
                  status: 'CONFLICT',
                  serverDoc: topic.toObject(),
                });
                continue;
              }
              if (typeof op.payload.microNoteMarkdown === 'string') {
                topic.microNoteMarkdown = op.payload.microNoteMarkdown;
              }
              if (typeof op.payload.confidence === 'number') {
                topic.confidence = op.payload.confidence;
              }
              await topic.save();
              serverDoc = topic;
            }
          } else if (op.entityType === 'settings' && op.method === 'PATCH') {
            if (user) {
              if (op.payload.sprintConfig && typeof op.payload.sprintConfig === 'object') {
                user.sprintConfig = {
                  ...user.sprintConfig,
                  ...(op.payload.sprintConfig as Record<string, unknown>),
                } as typeof user.sprintConfig;
              }
              if (
                op.payload.gamificationProfile &&
                typeof op.payload.gamificationProfile === 'object'
              ) {
                user.gamificationProfile = {
                  ...user.gamificationProfile,
                  ...(op.payload.gamificationProfile as Record<string, unknown>),
                } as typeof user.gamificationProfile;
              }
              await user.save();
              serverDoc = user;
            }
          }

          await IdempotencyLogModel.create({
            userId,
            key: op.clientMutationId,
            responseStatus: 200,
            responseBody: serverDoc,
          }).catch(() => {});

          results.push({
            clientMutationId: op.clientMutationId,
            status: 'APPLIED',
            serverDoc,
          });
        } catch (err) {
          results.push({
            clientMutationId: op.clientMutationId,
            status: 'ERROR',
            error: err instanceof Error ? err.message : 'Batch operation failed',
          });
        }
      }

      res.json({ success: true, data: { results } });
    } catch (err) {
      next(err);
    }
  }
);
