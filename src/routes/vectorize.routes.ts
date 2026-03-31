import { Router } from 'express';
import { vectorizeController } from '../controllers/vectorize.controller';
import { validate } from '../middleware/validate';
import { vectorizeRateLimiter } from '../middleware/rateLimiter';
import { vectorizeRequestSchema, jobIdParamSchema } from '../validators/vectorize';

const router = Router();

// POST /api/v1/vectorize - Create a new vectorization job
router.post(
  '/',
  vectorizeRateLimiter,
  validate(vectorizeRequestSchema, 'body'),
  vectorizeController.createJob.bind(vectorizeController)
);

// GET /api/v1/vectorize/:jobId - Get job status
router.get(
  '/:jobId',
  validate(jobIdParamSchema, 'params'),
  vectorizeController.getJob.bind(vectorizeController)
);

// DELETE /api/v1/vectorize/:jobId - Delete job and SVG
router.delete(
  '/:jobId',
  validate(jobIdParamSchema, 'params'),
  vectorizeController.deleteJob.bind(vectorizeController)
);

export default router;
