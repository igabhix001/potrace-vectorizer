import mongoose from 'mongoose';
import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { ensureTempDir } from './utils/file';
import { closeQueues } from './queues';

const log = logger.child({ component: 'server' });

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
    // Ensure temp directory exists
    await ensureTempDir();

    // Connect to database
    await connectDatabase();

    // Create and start server
    const app = createApp();
    const server = app.listen(config.server.port, config.server.host, () => {
      log.info(
        { port: config.server.port, host: config.server.host, env: config.env },
        'Server started'
      );
    });

    // Handle server errors
    server.on('error', (error) => {
      log.error({ error }, 'Server error');
      process.exit(1);
    });

    // Graceful shutdown handlers
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Unhandled rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      log.error({ reason, promise }, 'Unhandled rejection');
    });

    // Uncaught exception handler
    process.on('uncaughtException', (error) => {
      log.error({ error }, 'Uncaught exception');
      process.exit(1);
    });

  } catch (error) {
    log.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

main();
