import mongoose from 'mongoose';
import { config } from './config';
import { logger } from './utils/logger';
import { ensureTempDir } from './utils/file';
import { closeQueues } from './queues';
import { createVectorizeWorker } from './workers/vectorize.worker';
import { createCleanupWorker, startCleanupScanner } from './workers/cleanup.worker';

const log = logger.child({ component: 'worker' });

async function connectDatabase(): Promise<void> {
  try {
    await mongoose.connect(config.mongodb.uri);
    log.info('Connected to MongoDB');
  } catch (error) {
    log.error({ error }, 'Failed to connect to MongoDB');
    throw error;
  }
}

async function gracefulShutdown(signal: string): Promise<void> {
  log.info({ signal }, 'Received shutdown signal');

  try {
    // Close queues
    await closeQueues();
    log.info('Closed queue connections');

    // Close database
    await mongoose.connection.close();
    log.info('Closed database connection');

    process.exit(0);
  } catch (error) {
    log.error({ error }, 'Error during shutdown');
    process.exit(1);
  }
}

async function main(): Promise<void> {
  try {
    log.info('Starting worker process');

    // Ensure temp directory exists
    await ensureTempDir();

    // Connect to database
    await connectDatabase();

    // Start workers
    const vectorizeWorker = createVectorizeWorker();
    log.info('Vectorize worker started');

    const cleanupWorker = createCleanupWorker();
    log.info('Cleanup worker started');

    // Start cleanup scanner for missed jobs
    const scannerInterval = startCleanupScanner();
    log.info('Cleanup scanner started');

    // Graceful shutdown handlers
    process.on('SIGTERM', async () => {
      clearInterval(scannerInterval);
      await vectorizeWorker.close();
      await cleanupWorker.close();
      await gracefulShutdown('SIGTERM');
    });

    process.on('SIGINT', async () => {
      clearInterval(scannerInterval);
      await vectorizeWorker.close();
      await cleanupWorker.close();
      await gracefulShutdown('SIGINT');
    });

    // Unhandled rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      log.error({ reason, promise }, 'Unhandled rejection');
    });

    // Uncaught exception handler
    process.on('uncaughtException', (error) => {
      log.error({ error }, 'Uncaught exception');
      process.exit(1);
    });

    log.info('Worker process ready');

  } catch (error) {
    log.error({ error }, 'Failed to start worker');
    process.exit(1);
  }
}

main();
