import { Router } from 'express';
import { healthController } from '../controllers/health.controller';

const router = Router();

// GET /health - Full health check
router.get('/', healthController.healthCheck.bind(healthController));

// GET /health/ready - Readiness probe
router.get('/ready', healthController.readiness.bind(healthController));

// GET /health/live - Liveness probe
router.get('/live', healthController.liveness.bind(healthController));

// GET /health/stats - Job statistics
router.get('/stats', healthController.stats.bind(healthController));

export default router;
