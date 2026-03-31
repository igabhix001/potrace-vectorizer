import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const startTime = Date.now();
  const log = logger.child({
    requestId: req.requestId,
    method: req.method,
    path: req.path,
  });

  log.info({ query: req.query }, 'Incoming request');

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const logData = {
      statusCode: res.statusCode,
      duration: `${duration}ms`,
    };

    if (res.statusCode >= 500) {
      log.error(logData, 'Request completed with error');
    } else if (res.statusCode >= 400) {
      log.warn(logData, 'Request completed with client error');
    } else {
      log.info(logData, 'Request completed');
    }
  });

  next();
}
