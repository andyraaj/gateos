import { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const message = err instanceof Error ? err.message : 'Internal server error';
  const name = err instanceof Error ? err.name : 'Error';

  if (name === 'VersionError') {
    res.status(409).json({
      success: false,
      data: null,
      error: {
        code: 'OCC_CONFLICT',
        message: 'Document was modified concurrently. Please refresh and merge.',
      },
    });
    return;
  }

  logger.error({ err }, 'Unhandled API error');
  res.status(500).json({
    success: false,
    data: null,
    error: {
      code: 'INTERNAL_ERROR',
      message,
    },
  });
}

export function parseIfMatchVersion(ifMatchHeader?: string): number | undefined {
  if (!ifMatchHeader) return undefined;
  const cleaned = ifMatchHeader.replace(/W\/|"/g, '').trim();
  const parsed = Number(cleaned);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}
