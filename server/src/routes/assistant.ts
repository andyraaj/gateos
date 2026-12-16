import { Router } from 'express';
import { DebriefRequestSchema, computeCalibrationSummary, TopicNodeDTO } from '@gate-os/shared';
import { UserModel } from '../models/User.js';
import { TopicNodeModel } from '../models/TopicNode.js';
import { MockTestModel } from '../models/MockTest.js';
import { WellbeingAndFocusLogModel } from '../models/WellbeingAndFocusLog.js';
import { PyqLogModel } from '../models/PyqLog.js';
import { DailyTargetModel } from '../models/DailyTarget.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { buildDeterministicBriefing } from '../services/coachEngine.js';
import { runBoundedCoachDebrief } from '../services/llmCoachAdapter.js';

export const assistantRouter = Router();
assistantRouter.use(requireAuth);

assistantRouter.get('/assistant/briefing', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const asOfDate =
      typeof req.query.date === 'string'
        ? req.query.date
        : new Date().toISOString().slice(0, 10);

    const [user, topics, mocks, wellbeingLogs, pyqs] = await Promise.all([
      UserModel.findById(userId),
      TopicNodeModel.find({ userId }),
      MockTestModel.find({ userId }).sort({ takenAt: -1 }).limit(30),
      WellbeingAndFocusLogModel.find({ userId }).sort({ date: -1 }).limit(15),
      PyqLogModel.find({ userId }).sort({ loggedAt: -1 }).limit(100),
    ]);

    if (!user) {
      res.status(404).json({
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'User not found' },
      });
      return;
    }

    const briefing = buildDeterministicBriefing({
      user,
      topics,
      mocks,
      wellbeingLogs,
      pyqs,
      asOfDate,
    });

    res.json({ success: true, data: briefing });
  } catch (err) {
    next(err);
  }
});

assistantRouter.post(
  '/assistant/debrief',
  validateBody(DebriefRequestSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const userId = req.user!.userId;
      const [user, topics, mocks] = await Promise.all([
        UserModel.findById(userId).lean(),
        TopicNodeModel.find({ userId }).lean(),
        MockTestModel.find({ userId }).sort({ takenAt: -1 }).limit(5).lean(),
      ]);

      const calib = computeCalibrationSummary(
        topics.map((t) => ({ ...t, _id: String(t._id) })) as unknown as TopicNodeDTO[]
      );

      let topBucket: string | undefined;
      let maxLost = 0;
      for (const m of mocks) {
        for (const e of m.errorLogs || []) {
          if (e.marksLost > maxLost) {
            maxLost = e.marksLost;
            topBucket = e.bucket;
          }
        }
      }

      const result = await runBoundedCoachDebrief({
        mode: req.body.mode,
        subjectCode: req.body.subjectCode,
        topicTitle: req.body.topicTitle,
        studentText: req.body.studentText,
        deterministicContext: {
          phase: user?.sprintConfig?.studyMode || 'SPRINT',
          topErrorBucket: topBucket,
          calibrationGap: calib.brierAnalog,
        },
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

assistantRouter.get('/backup/export', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const [user, topics, targets, pyqs, mocks, wellbeing] = await Promise.all([
      UserModel.findById(userId).select('-passwordHash -refreshTokenHash').lean(),
      TopicNodeModel.find({ userId }).lean(),
      DailyTargetModel.find({ userId }).lean(),
      PyqLogModel.find({ userId }).lean(),
      MockTestModel.find({ userId }).lean(),
      WellbeingAndFocusLogModel.find({ userId }).lean(),
    ]);

    res.json({
      success: true,
      data: {
        exportedAt: new Date().toISOString(),
        schemaVersion: 'gate-os-2027-v1',
        user,
        topics,
        targets,
        pyqs,
        mocks,
        wellbeing,
      },
    });
  } catch (err) {
    next(err);
  }
});

assistantRouter.post('/backup/import', async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const data = req.body;
    if (!data || data.schemaVersion !== 'gate-os-2027-v1') {
      res.status(400).json({
        success: false,
        data: null,
        error: { code: 'INVALID_BACKUP', message: 'Unsupported backup schema version' },
      });
      return;
    }

    let restoredCounts = { topics: 0, targets: 0, pyqs: 0, mocks: 0 };

    if (Array.isArray(data.topics)) {
      for (const t of data.topics) {
        if (!t.clientUuid) continue;
        await TopicNodeModel.findOneAndUpdate(
          { userId, clientUuid: t.clientUuid },
          {
            $set: {
              subjectCode: t.subjectCode,
              track: t.track,
              paperTags: t.paperTags,
              syllabusStatus: t.syllabusStatus,
              title: t.title,
              subtag: t.subtag || '',
              examWeight: t.examWeight || 2,
              status: t.status || 'NOT_STARTED',
              confidence: t.confidence || 3,
              confidenceHistory: t.confidenceHistory || [],
              fsrs: t.fsrs,
              stats: t.stats,
              microNoteMarkdown: t.microNoteMarkdown || '',
              lastBlurtingText: t.lastBlurtingText || '',
            },
          },
          { upsert: true }
        );
        restoredCounts.topics += 1;
      }
    }

    if (Array.isArray(data.targets)) {
      for (const tgt of data.targets) {
        if (!tgt.clientUuid) continue;
        await DailyTargetModel.findOneAndUpdate(
          { userId, clientUuid: tgt.clientUuid },
          {
            $set: {
              targetDate: tgt.targetDate,
              subjectCode: tgt.subjectCode,
              topicTitle: tgt.topicTitle,
              estimatedMinutes: tgt.estimatedMinutes || 45,
              initialConfidence: tgt.initialConfidence || 3,
              isCompleted: Boolean(tgt.isCompleted),
              completedAt: tgt.completedAt,
              shiftedToRevisionAt: tgt.shiftedToRevisionAt,
            },
          },
          { upsert: true }
        );
        restoredCounts.targets += 1;
      }
    }

    if (Array.isArray(data.pyqs)) {
      for (const p of data.pyqs) {
        if (!p.clientUuid) continue;
        await PyqLogModel.findOneAndUpdate(
          { userId, clientUuid: p.clientUuid },
          {
            $set: {
              subjectCode: p.subjectCode,
              topicTitle: p.topicTitle,
              countSolved: p.countSolved,
              countCorrect: p.countCorrect,
              questionMix: p.questionMix,
              yearRange: p.yearRange,
              durationMinutes: p.durationMinutes,
              confidenceAfter: p.confidenceAfter,
              starredCount: p.starredCount || 0,
              starredNotes: p.starredNotes || '',
              nextResolveAt: p.nextResolveAt,
              resolvedAt: p.resolvedAt,
              loggedAt: p.loggedAt,
            },
          },
          { upsert: true }
        );
        restoredCounts.pyqs += 1;
      }
    }

    if (Array.isArray(data.mocks)) {
      for (const m of data.mocks) {
        if (!m.clientUuid) continue;
        await MockTestModel.findOneAndUpdate(
          { userId, clientUuid: m.clientUuid },
          {
            $set: {
              tier: m.tier,
              paper: m.paper,
              subjectCode: m.subjectCode,
              topicTitle: m.topicTitle,
              testName: m.testName,
              takenAt: m.takenAt,
              shiftAligned: m.shiftAligned,
              durationMinutes: m.durationMinutes,
              maxMarks: m.maxMarks,
              breakdown: m.breakdown,
              netMarks: m.netMarks,
              negativeTax: m.negativeTax,
              accuracyPct: m.accuracyPct,
              projectedGateScore: m.projectedGateScore,
              preMockWorryText: m.preMockWorryText,
              errorLogs: m.errorLogs || [],
            },
          },
          { upsert: true }
        );
        restoredCounts.mocks += 1;
      }
    }

    res.json({ success: true, data: { restoredCounts } });
  } catch (err) {
    next(err);
  }
});
