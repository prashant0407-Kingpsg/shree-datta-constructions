import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { DatabaseNotConfiguredError } from '../db/pool';

export class HttpError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'HttpError';
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed.',
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof DatabaseNotConfiguredError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (typeof err === 'object' && err !== null) {
    const pgCode = (err as { code?: string }).code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'A record with this unique value already exists.' });
      return;
    }
    if (pgCode === '22P02') {
      res.status(400).json({ error: 'Invalid identifier or input format.' });
      return;
    }
    if (pgCode === '23503') {
      res.status(400).json({ error: 'Referenced record does not exist.' });
      return;
    }
    if (pgCode === '42P01' || pgCode === '42703') {
      console.warn('[db] Schema not initialized or out of date:', (err as { message?: string }).message);
      res.status(503).json({
        error:
          'Database schema is not initialized yet. Run supabase/schema.sql in Supabase SQL Editor and restart the server.',
      });
      return;
    }
    if ((err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    if ((err as { message?: string }).message === 'Not allowed by CORS') {
      res.status(403).json({ error: 'Origin is not permitted by CORS policy.' });
      return;
    }
  }

  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'An internal server error occurred.' });
}
