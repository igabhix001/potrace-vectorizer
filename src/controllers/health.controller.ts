import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { createRedisConnection } from '../queues';
import { cloudinaryService } from '../services/cloudinary/cloudinary.service';
import { jobService } from '../services/job/job.service';
import { HealthCheckResponse, ApiResponse } from '../types';
import { logger } from '../utils/logger';

const packageJson = require('../../package.json');

export class HealthController {
  async healthCheck(
    req: Request,
    res: Response<ApiResponse<HealthCheckResponse>>
  ): Promise<void> {
    const log = logger.child({ requestId: req.requestId });

    try {
      // Check MongoDB
      const dbStatus = mongoose.connection.readyState === 1 ? 'up' : 'down';

      // Check Redis
      let redisStatus: 'up' | 'down' = 'down';
      try {
        const redis = createRedisConnection();
        await redis.ping();
        await redis.quit();
        redisStatus = 'up';
      } catch {
        redisStatus = 'down';
      }

      // Check Cloudinary
      let cloudinaryStatus: 'up' | 'down' = 'down';
      try {
        const isHealthy = await cloudinaryService.checkHealth();
        cloudinaryStatus = isHealthy ? 'up' : 'down';
      } catch {
        cloudinaryStatus = 'down';
      }

      const allUp = dbStatus === 'up' && redisStatus === 'up' && cloudinaryStatus === 'up';
      const anyDown = dbStatus === 'down' || redisStatus === 'down' || cloudinaryStatus === 'down';

      const healthData: HealthCheckResponse = {
        status: allUp ? 'healthy' : anyDown ? 'degraded' : 'unhealthy',
        timestamp: new Date().toISOString(),
        version: packageJson.version,
        services: {
          database: dbStatus,
          redis: redisStatus,
          cloudinary: cloudinaryStatus,
        },
      };

      const response: ApiResponse<HealthCheckResponse> = {
        success: true,
        data: healthData,
        requestId: req.requestId,
      };

      const statusCode = healthData.status === 'healthy' ? 200 : 503;
      res.status(statusCode).json(response);
    } catch (error) {
      log.error({ error }, 'Health check failed');

      const response: ApiResponse<HealthCheckResponse> = {
        success: false,
        data: {
          status: 'unhealthy',
          timestamp: new Date().toISOString(),
          version: packageJson.version,
          services: {
            database: 'down',
            redis: 'down',
            cloudinary: 'down',
          },
        },
        requestId: req.requestId,
      };

      res.status(503).json(response);
    }
  }

  async readiness(req: Request, res: Response): Promise<void> {
    const dbReady = mongoose.connection.readyState === 1;

    if (dbReady) {
      res.status(200).json({ status: 'ready', requestId: req.requestId });
    } else {
      res.status(503).json({ status: 'not ready', requestId: req.requestId });
    }
  }

  async liveness(req: Request, res: Response): Promise<void> {
    res.status(200).json({ status: 'alive', requestId: req.requestId });
  }

  async stats(
    req: Request,
    res: Response<ApiResponse<{ counts: Record<string, number>; queueHealth: boolean }>>
  ): Promise<void> {
    try {
      const stats = await jobService.getJobStats();

      const response: ApiResponse<{ counts: Record<string, number>; queueHealth: boolean }> = {
        success: true,
        data: stats,
        requestId: req.requestId,
      };

      res.status(200).json(response);
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'STATS_ERROR',
          message: 'Failed to retrieve stats',
        },
        requestId: req.requestId,
      });
    }
  }
}

export const healthController = new HealthController();
