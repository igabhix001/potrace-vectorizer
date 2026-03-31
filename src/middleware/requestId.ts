import { Request, Response, NextFunction } from 'express';
import { createRequestId } from '../utils/id';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const requestId = (req.headers['x-request-id'] as string) || createRequestId();
  req.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
}
