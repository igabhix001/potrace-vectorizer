import { Router } from 'express';
import vectorizeRoutes from './vectorize.routes';
import healthRoutes from './health.routes';

const router = Router();

// API v1 routes
router.use('/api/v1/vectorize', vectorizeRoutes);

// Health routes (not versioned)
router.use('/health', healthRoutes);

export default router;
