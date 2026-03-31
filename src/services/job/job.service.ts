import { jobRepository } from '../../repositories/job.repository';
import { addVectorizeJob } from '../../queues';
import { VectorizeOptions, SourceType, JobResult } from '../../types';
import { createJobId } from '../../utils/id';
import { cloudinaryService } from '../cloudinary/cloudinary.service';
import { NotFoundError, ConflictError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export interface CreateJobParams {
  sourceType: SourceType;
  imageUrl?: string;
  imagePath?: string;
  options: VectorizeOptions;
}

export class JobService {
  async createJob(params: CreateJobParams): Promise<{ jobId: string }> {
    const jobId = createJobId();
    const log = logger.child({ jobId, operation: 'createJob' });

    log.info({ sourceType: params.sourceType }, 'Creating new vectorization job');

    // Create job record in database
    await jobRepository.create({
      jobId,
      sourceType: params.sourceType,
      imageUrl: params.imageUrl,
      imagePath: params.imagePath,
      options: params.options,
    });

    // Add job to processing queue
    await addVectorizeJob({
      jobId,
      sourceType: params.sourceType,
      imageUrl: params.imageUrl,
      imagePath: params.imagePath,
      options: params.options,
    });

    log.info('Job created and queued');

    return { jobId };
  }

  async getJob(jobId: string): Promise<JobResult> {
    const job = await jobRepository.findByJobIdOrThrow(jobId);

    return {
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      svgUrl: job.svgUrl,
      publicId: job.publicId,
      error: job.error,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      deleteAt: job.deleteAt,
    };
  }

  async deleteJob(jobId: string): Promise<void> {
    const log = logger.child({ jobId, operation: 'deleteJob' });

    const job = await jobRepository.findByJobIdOrThrow(jobId);

    if (job.status === 'deleted') {
      throw new ConflictError('Job has already been deleted');
    }

    log.info('Manually deleting job');

    // Delete from Cloudinary if there's a publicId
    if (job.publicId) {
      try {
        await cloudinaryService.deleteSvg(job.publicId);
        log.info('Deleted SVG from Cloudinary');
      } catch (error) {
        log.error({ error }, 'Failed to delete from Cloudinary');
        // Continue with marking as deleted even if Cloudinary fails
      }
    }

    // Mark job as deleted
    await jobRepository.markDeleted(jobId);

    log.info('Job deleted');
  }

  async getJobStats(): Promise<{
    counts: Record<string, number>;
    queueHealth: boolean;
  }> {
    const counts = await jobRepository.countByStatus();
    
    return {
      counts,
      queueHealth: true, // Could add more sophisticated health checks
    };
  }
}

export const jobService = new JobService();
