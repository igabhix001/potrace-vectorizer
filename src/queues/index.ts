import { Queue, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config';
import { JobData } from '../types';

// Create Redis connection for queues
export const createRedisConnection = () => {
  return new IORedis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
};

// Queue names
export const QUEUE_NAMES = {
  VECTORIZE: 'vectorize',
  CLEANUP: 'cleanup',
} as const;

// Vectorization queue
export const vectorizeQueue = new Queue<JobData>(QUEUE_NAMES.VECTORIZE, {
  connection: createRedisConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: {
      age: 3600, // Keep completed jobs for 1 hour
      count: 1000,
    },
    removeOnFail: {
      age: 86400, // Keep failed jobs for 24 hours
    },
  },
});

// Cleanup queue for deleting expired SVGs
export interface CleanupJobData {
  jobId: string;
  publicId: string;
  scheduledAt: Date;
}

export const cleanupQueue = new Queue<CleanupJobData>(QUEUE_NAMES.CLEANUP, {
  connection: createRedisConnection(),
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 10000,
    },
    removeOnComplete: true,
    removeOnFail: {
      age: 86400,
    },
  },
});

// Queue events for monitoring
export const vectorizeQueueEvents = new QueueEvents(QUEUE_NAMES.VECTORIZE, {
  connection: createRedisConnection(),
});

export const cleanupQueueEvents = new QueueEvents(QUEUE_NAMES.CLEANUP, {
  connection: createRedisConnection(),
});

// Helper to add vectorization job
export async function addVectorizeJob(data: JobData): Promise<string> {
  const job = await vectorizeQueue.add('vectorize', data, {
    jobId: data.jobId,
  });
  return job.id ?? data.jobId;
}

// Helper to schedule cleanup job
export async function scheduleCleanupJob(
  jobId: string,
  publicId: string,
  deleteAt: Date
): Promise<void> {
  const delay = Math.max(0, deleteAt.getTime() - Date.now());
  
  await cleanupQueue.add(
    'cleanup',
    {
      jobId,
      publicId,
      scheduledAt: new Date(),
    },
    {
      jobId: `cleanup_${jobId}`,
      delay,
    }
  );
}

// Graceful shutdown
export async function closeQueues(): Promise<void> {
  await Promise.all([
    vectorizeQueue.close(),
    cleanupQueue.close(),
    vectorizeQueueEvents.close(),
    cleanupQueueEvents.close(),
  ]);
}
