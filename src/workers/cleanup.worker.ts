import { Worker, Job } from 'bullmq';
import { createRedisConnection, QUEUE_NAMES, CleanupJobData, scheduleCleanupJob } from '../queues';
import { jobRepository } from '../repositories/job.repository';
import { cloudinaryService } from '../services/cloudinary/cloudinary.service';
import { config } from '../config';
import { logger } from '../utils/logger';

const log = logger.child({ worker: 'cleanup' });

async function processCleanupJob(job: Job<CleanupJobData>): Promise<void> {
  const { jobId, publicId } = job.data;
  const jobLog = log.child({ jobId, publicId });

  jobLog.info('Starting cleanup job');

  try {
    // Check if job still exists and needs cleanup
    const existingJob = await jobRepository.findByJobId(jobId);
    
    if (!existingJob) {
      jobLog.warn('Job not found, skipping cleanup');
      return;
    }

    if (existingJob.status === 'deleted') {
      jobLog.info('Job already deleted, skipping');
      return;
    }

    if (!existingJob.publicId) {
      jobLog.warn('No publicId found, marking as deleted');
      await jobRepository.markDeleted(jobId);
      return;
    }

    // Delete from Cloudinary
    const deleted = await cloudinaryService.deleteSvg(existingJob.publicId);

    if (deleted) {
      await jobRepository.markDeleted(jobId);
      jobLog.info('Cleanup completed successfully');
    } else {
      throw new Error('Cloudinary deletion returned false');
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    jobLog.error({ error }, 'Cleanup failed');

    // Mark as deletion failed for retry tracking
    const updatedJob = await jobRepository.markDeletionFailed(jobId, errorMessage);

    // If we've exceeded max retries, log it but don't throw
    if (updatedJob.retryCount >= config.cleanup.maxRetries) {
      jobLog.error(
        { retryCount: updatedJob.retryCount },
        'Max cleanup retries exceeded, manual intervention required'
      );
      return;
    }

    throw error;
  }
}

export function createCleanupWorker(): Worker<CleanupJobData> {
  const worker = new Worker<CleanupJobData>(
    QUEUE_NAMES.CLEANUP,
    processCleanupJob,
    {
      connection: createRedisConnection(),
      concurrency: 10,
      limiter: {
        max: 20,
        duration: 1000,
      },
    }
  );

  worker.on('completed', (job) => {
    log.info({ jobId: job.data.jobId }, 'Cleanup job completed');
  });

  worker.on('failed', (job, error) => {
    log.error({ jobId: job?.data.jobId, error: error.message }, 'Cleanup job failed');
  });

  worker.on('error', (error) => {
    log.error({ error }, 'Cleanup worker error');
  });

  return worker;
}

// Periodic scanner for expired jobs that might have been missed
export async function scanExpiredJobs(): Promise<void> {
  const scanLog = log.child({ operation: 'scanExpiredJobs' });
  
  try {
    scanLog.debug('Scanning for expired jobs');

    // Find completed jobs past their delete time
    const expiredJobs = await jobRepository.findExpiredJobs(config.cleanup.batchSize);

    if (expiredJobs.length === 0) {
      scanLog.debug('No expired jobs found');
      return;
    }

    scanLog.info({ count: expiredJobs.length }, 'Found expired jobs');

    // Schedule cleanup for each expired job
    for (const job of expiredJobs) {
      if (job.publicId) {
        await scheduleCleanupJob(job.jobId, job.publicId, new Date());
      }
    }

    // Also check for failed deletions that can be retried
    const failedDeletions = await jobRepository.findDeletionFailedJobs(
      config.cleanup.maxRetries,
      config.cleanup.batchSize
    );

    if (failedDeletions.length > 0) {
      scanLog.info({ count: failedDeletions.length }, 'Found failed deletions to retry');

      for (const job of failedDeletions) {
        if (job.publicId) {
          await scheduleCleanupJob(job.jobId, job.publicId, new Date());
        }
      }
    }

  } catch (error) {
    scanLog.error({ error }, 'Error scanning expired jobs');
  }
}

// Start periodic scanner
export function startCleanupScanner(): NodeJS.Timeout {
  log.info(
    { intervalMs: config.cleanup.intervalMs },
    'Starting cleanup scanner'
  );

  // Run immediately on start
  scanExpiredJobs();

  // Then run periodically
  return setInterval(scanExpiredJobs, config.cleanup.intervalMs);
}
