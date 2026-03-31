import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, isAppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { ApiResponse } from '../types';

export const errorHandler: ErrorRequestHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const requestId = req.requestId || 'unknown';
  const log = logger.child({ requestId, path: req.path, method: req.method });

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.errors.map(e => ({
          path: e.path.join('.'),
          message: e.message,
        })),
      },
      requestId,
    };

    log.warn({ errors: err.errors }, 'Validation error');
    res.status(400).json(response);
    return;
  }

  // Handle known application errors
  if (isAppError(err)) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
      requestId,
    };

    if (err.statusCode >= 500) {
      log.error({ error: err }, 'Application error');
    } else {
      log.warn({ error: err.message, code: err.code }, 'Client error');
    }

    res.status(err.statusCode).json(response);
    return;
  }

  // Handle unknown errors
  log.error({ error: err, stack: err.stack }, 'Unhandled error');

  const response: ApiResponse = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
    requestId,
  };

  res.status(500).json(response);
};

// 404 handler
export function notFoundHandler(req: Request, res: Response): void {
  const response: ApiResponse = {
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
    requestId: req.requestId || 'unknown',
  };

  res.status(404).json(response);
}
