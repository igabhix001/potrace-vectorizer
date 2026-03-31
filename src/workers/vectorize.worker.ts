import { Worker, Job } from 'bullmq';
import { createRedisConnection, QUEUE_NAMES, scheduleCleanupJob } from '../queues';
import { JobData } from '../types';
import { jobRepository } from '../repositories/job.repository';
import { imageService } from '../services/image/image.service';
import { vectorizerService } from '../services/vectorizer/vectorizer.service';
import { cloudinaryService } from '../services/cloudinary/cloudinary.service';
import { config } from '../config';
import { logger } from '../utils/logger';
import { cleanupTempFiles, ensureTempDir } from '../utils/file';

const log = logger.child({ worker: 'vectorize' });

async function processVectorizeJob(job: Job<JobData>): Promise<void> {
  const { jobId, sourceType, imageUrl, imagePath, options } = job.data;
  const jobLog = log.child({ jobId });

  jobLog.info('Starting vectorization job');

  try {
    // Ensure temp directory exists
    await ensureTempDir();

    // Update status to processing
    await jobRepository.update(jobId, {
      status: 'processing',
      progress: 0,
      progressStage: 'downloading',
    });

    // Step 1: Download or read image (0-20%)
    jobLog.debug('Fetching image');
    await job.updateProgress(10);
    
    let imageBuffer: Buffer;
    if (sourceType === 'url' && imageUrl) {
      imageBuffer = await imageService.downloadImage(imageUrl);
    } else if (sourceType === 'path' && imagePath) {
      imageBuffer = await imageService.readLocalImage(imagePath);
    } else {
      throw new Error('Invalid source configuration');
    }

    await jobRepository.updateProgress(jobId, 20, 'preprocessing');
    await job.updateProgress(20);

    // Step 2: Preprocess image (20-50%)
    jobLog.debug('Preprocessing image');
    const preprocessed = await imageService.preprocess(imageBuffer, options);
    
    await jobRepository.updateProgress(jobId, 50, 'vectorizing');
    await job.updateProgress(50);

    // Step 3: Vectorize with Potrace (50-80%)
    jobLog.debug('Vectorizing image');
    const vectorResult = await vectorizerService.vectorize(
      preprocessed.buffer,
      preprocessed.width,
      preprocessed.height,
      options
    );

    await jobRepository.updateProgress(jobId, 80, 'uploading');
    await job.updateProgress(80);

    // Step 4: Upload to Cloudinary (80-95%)
    jobLog.debug('Uploading to Cloudinary');
    const uploadResult = await cloudinaryService.uploadSvg(vectorResult.svg, jobId);

    await job.updateProgress(95);

    // Step 5: Calculate delete time and schedule cleanup
    const deleteAt = new Date(Date.now() + config.processing.svgExpiryMinutes * 60 * 1000);

    // Update job as completed
    await jobRepository.markCompleted(
      jobId,
      uploadResult.secureUrl,
      uploadResult.publicId,
      deleteAt
    );

    // Schedule cleanup job
    await scheduleCleanupJob(jobId, uploadResult.publicId, deleteAt);

    await job.updateProgress(100);
    jobLog.info({ svgUrl: uploadResult.secureUrl, deleteAt }, 'Vectorization completed');

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    jobLog.error({ error }, 'Vectorization failed');
    
    await jobRepository.markFailed(jobId, errorMessage);
    throw error;
  } finally {
    // Cleanup temp files for this job
    await cleanupTempFiles(jobId);
  }
}

export function createVectorizeWorker(): Worker<JobData> {
  const worker = new Worker<JobData>(
    QUEUE_NAMES.VECTORIZE,
    processVectorizeJob,
    {
      connection: createRedisConnection(),
      concurrency: 5,
      limiter: {
        max: 10,
        duration: 1000,
      },
    }
  );

  worker.on('completed', (job) => {
    log.info({ jobId: job.data.jobId }, 'Job completed');
  });

  worker.on('failed', (job, error) => {
    log.error({ jobId: job?.data.jobId, error: error.message }, 'Job failed');
  });

  worker.on('error', (error) => {
    log.error({ error }, 'Worker error');
  });

  return worker;
}
