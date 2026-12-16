import { NextFunction, Response } from 'express';
import { IdempotencyLogModel } from '../models/IdempotencyLog.js';
import { AuthedRequest } from './auth.js';

export async function idempotencyMiddleware(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const key = req.header('X-Idempotency-Key');
  if (!key || !req.user?.userId) {
    next();
    return;
  }

  try {
    const existing = await IdempotencyLogModel.findOne({
      userId: req.user.userId,
      key,
    }).lean();

    if (existing) {
      res.status(existing.responseStatus).json(existing.responseBody);
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        IdempotencyLogModel.create({
          userId: req.user!.userId,
          key,
          responseStatus: res.statusCode,
          responseBody: body,
        }).catch(() => {
          // Ignore duplicate race if concurrent identical request arrived
        });
      }
      return originalJson(body);
    };

    next();
  } catch (err) {
    next(err);
  }
}
