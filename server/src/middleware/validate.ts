import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';

export function sanitizeNoSql(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(sanitizeNoSql);
  }
  if (obj && typeof obj === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      clean[key] = sanitizeNoSql(val);
    }
    return clean;
  }
  return obj;
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const sanitized = sanitizeNoSql(req.body);
    const parsed = schema.safeParse(sanitized);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        data: null,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request payload',
          details: parsed.error.flatten(),
        },
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}
