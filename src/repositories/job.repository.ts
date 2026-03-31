import { Job, IJob } from '../models/job';
import { JobStatus, VectorizeOptions, SourceType } from '../types';
import { NotFoundError } from '../utils/errors';

export interface CreateJobParams {
  jobId: string;
  sourceType: SourceType;
  imageUrl?: string;
  imagePath?: string;
  options: VectorizeOptions;
}

export interface UpdateJobParams {
  status?: JobStatus;
  progress?: number;
  progressStage?: string;
  svgUrl?: string;
  publicId?: string;
  resourceType?: string;
  error?: string;
  deleteAt?: Date;
  retryCount?: number;
}

export class JobRepository {
  async create(params: CreateJobParams): Promise<IJob> {
    const job = new Job({
      ...params,
      status: 'pending',
      progress: 0,
      progressStage: 'pending',
    });
    return job.save();
  }

  async findByJobId(jobId: string): Promise<IJob | null> {
    return Job.findOne({ jobId }).exec();
  }

  async findByJobIdOrThrow(jobId: string): Promise<IJob> {
    const job = await this.findByJobId(jobId);
    if (!job) {
      throw new NotFoundError('Job', jobId);
    }
    return job;
  }

  async update(jobId: string, params: UpdateJobParams): Promise<IJob> {
    const job = await Job.findOneAndUpdate(
      { jobId },
      { $set: params },
      { new: true }
    ).exec();
    
    if (!job) {
      throw new NotFoundError('Job', jobId);
    }
    return job;
  }

  async updateProgress(jobId: string, progress: number, stage: string): Promise<void> {
    await Job.updateOne(
      { jobId },
      { $set: { progress, progressStage: stage } }
    ).exec();
  }

  async markCompleted(
    jobId: string,
    svgUrl: string,
    publicId: string,
    deleteAt: Date
  ): Promise<IJob> {
    return this.update(jobId, {
      status: 'completed',
      progress: 100,
      progressStage: 'completed',
      svgUrl,
      publicId,
      resourceType: 'image',
      deleteAt,
    });
  }

  async markFailed(jobId: string, error: string): Promise<IJob> {
    return this.update(jobId, {
      status: 'failed',
      error,
      progressStage: 'failed',
    });
  }

  async markDeleted(jobId: string): Promise<IJob> {
    return this.update(jobId, {
      status: 'deleted',
      svgUrl: undefined,
      publicId: undefined,
    });
  }

  async markDeletionFailed(jobId: string, error: string): Promise<IJob> {
    const job = await this.findByJobIdOrThrow(jobId);
    return this.update(jobId, {
      status: 'deletion_failed',
      error,
      retryCount: job.retryCount + 1,
    });
  }

  async findExpiredJobs(limit: number): Promise<IJob[]> {
    const now = new Date();
    return Job.find({
      status: 'completed',
      deleteAt: { $lte: now },
      publicId: { $exists: true, $ne: null },
    })
      .limit(limit)
      .exec();
  }

  async findDeletionFailedJobs(maxRetries: number, limit: number): Promise<IJob[]> {
    return Job.find({
      status: 'deletion_failed',
      retryCount: { $lt: maxRetries },
      publicId: { $exists: true, $ne: null },
    })
      .limit(limit)
      .exec();
  }

  async deleteByJobId(jobId: string): Promise<boolean> {
    const result = await Job.deleteOne({ jobId }).exec();
    return result.deletedCount > 0;
  }

  async countByStatus(): Promise<Record<JobStatus, number>> {
    const results = await Job.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).exec();

    const counts: Record<string, number> = {
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0,
      deleted: 0,
      deletion_failed: 0,
    };

    for (const result of results) {
      counts[result._id as string] = result.count;
    }

    return counts as Record<JobStatus, number>;
  }
}

export const jobRepository = new JobRepository();
