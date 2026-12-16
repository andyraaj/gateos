import { Router } from 'express';
import crypto from 'node:crypto';
import {
  CreateDoubtSchema,
  CreateFocusSessionSchema,
  CreateParkingLotSchema,
  ResolveDoubtSchema,
  UpdateWellbeingSchema,
} from '@gate-os/shared';
import { WellbeingAndFocusLogModel } from '../models/WellbeingAndFocusLog.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

export const wellbeingRouter = Router();
wellbeingRouter.use(requireAuth);

async function getOrCreateDayLog(userId: string, date: string) {
  let doc = await WellbeingAndFocusLogModel.findOne({ userId, date });
  if (!doc) {
    doc = await WellbeingAndFocusLogModel.create({
      userId,
      clientUuid: `wb-${date}`,
      date,
    });
  }
  return doc;
}

wellbeingRouter.get('/wellbeing/today', async (req: AuthedRequest, res, next) => {
  try {
    const date =
      typeof req.query.date === 'string'
        ? req.query.date
        : new Date().toISOString().slice(0, 10);
    const [today, history] = await Promise.all([
      getOrCreateDayLog(req.user!.userId, date),
      WellbeingAndFocusLogModel.find({ userId: req.user!.userId })
        .sort({ date: -1 })
        .limit(15)
        .lean(),
    ]);
    res.json({ success: true, data: { today, history } });
  } catch (err) {
    next(err);
  }
});

wellbeingRouter.put(
  '/wellbeing/daily',
  validateBody(UpdateWellbeingSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const doc = await getOrCreateDayLog(req.user!.userId, req.body.date);
      if (req.body.sleepHours !== undefined) doc.sleepHours = req.body.sleepHours;
      if (req.body.energyRating !== undefined) doc.energyRating = req.body.energyRating;
      if (req.body.anxietyRating !== undefined) doc.anxietyRating = req.body.anxietyRating;
      if (req.body.sighCount !== undefined) doc.sighCount = req.body.sighCount;
      await doc.save();
      res.json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }
);

wellbeingRouter.post(
  '/focus/sessions',
  validateBody(CreateFocusSessionSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const doc = await getOrCreateDayLog(req.user!.userId, req.body.date);
      const hour = new Date(req.body.startedAt).getHours();
      const bucket = `${String(hour).padStart(2, '0')}:00`;
      doc.focusSessions.push({
        startedAt: req.body.startedAt,
        durationMin: req.body.durationMin,
        mode: req.body.mode,
        subjectCode: req.body.subjectCode,
        timeOfDayBucket: bucket,
        completed: req.body.completed,
      });
      if (req.body.completed) {
        doc.microWins.push({
          id: crypto.randomUUID(),
          text: `Completed ${req.body.durationMin}m ${req.body.mode === 'ULTRADIAN_90' ? 'Ultradian 90/15' : '50/10 Sprint'} block`,
          createdAt: new Date().toISOString(),
        });
      }
      await doc.save();
      res.status(201).json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }
);

wellbeingRouter.post(
  '/doubts',
  validateBody(CreateDoubtSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const doc = await getOrCreateDayLog(req.user!.userId, req.body.date);
      const doubt = {
        id: crypto.randomUUID(),
        subjectCode: req.body.subjectCode,
        topicTitle: req.body.topicTitle,
        questionText: req.body.questionText,
        createdAt: new Date().toISOString(),
        resolvedAt: null,
        resolutionNote: '',
      };
      doc.doubts.push(doubt);
      await doc.save();
      res.status(201).json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }
);

wellbeingRouter.patch(
  '/doubts/:id/resolve',
  validateBody(ResolveDoubtSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const doc = await WellbeingAndFocusLogModel.findOne({
        userId: req.user!.userId,
        'doubts.id': req.params.id,
      });
      if (!doc) {
        res.status(404).json({
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: 'Doubt entry not found' },
        });
        return;
      }
      const target = doc.doubts.find((d) => d.id === req.params.id);
      if (target) {
        target.resolvedAt = new Date().toISOString();
        target.resolutionNote = req.body.resolutionNote;
        doc.microWins.push({
          id: crypto.randomUUID(),
          text: `Cleared 24h Doubt: "${target.topicTitle}"`,
          createdAt: new Date().toISOString(),
        });
      }
      await doc.save();
      res.json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }
);

wellbeingRouter.post(
  '/parking-lot',
  validateBody(CreateParkingLotSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const doc = await getOrCreateDayLog(req.user!.userId, req.body.date);
      doc.parkingLotItems.push({
        id: crypto.randomUUID(),
        text: req.body.text,
        cleared: false,
        createdAt: new Date().toISOString(),
      });
      await doc.save();
      res.status(201).json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }
);

wellbeingRouter.patch('/parking-lot/:id/toggle', async (req: AuthedRequest, res, next) => {
  try {
    const doc = await WellbeingAndFocusLogModel.findOne({
      userId: req.user!.userId,
      'parkingLotItems.id': req.params.id,
    });
    if (!doc) {
      res.status(404).json({
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'Parking lot item not found' },
      });
      return;
    }
    const item = doc.parkingLotItems.find((p) => p.id === req.params.id);
    if (item) item.cleared = !item.cleared;
    await doc.save();
    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
});
