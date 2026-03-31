import mongoose, { Document, Schema } from 'mongoose';
import { JobStatus, SourceType, VectorizeOptions } from '../types';

export interface IJob extends Document {
  jobId: string;
  status: JobStatus;
  progress: number;
  progressStage: string;
  sourceType: SourceType;
  imageUrl?: string;
  imagePath?: string;
  options: VectorizeOptions;
  svgUrl?: string;
  publicId?: string;
  resourceType?: string;
  error?: string;
  retryCount: number;
  deleteAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    jobId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'deleted', 'deletion_failed'],
      default: 'pending',
      index: true,
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    progressStage: {
      type: String,
      default: 'pending',
    },
    sourceType: {
      type: String,
      enum: ['url', 'path'],
      required: true,
    },
    imageUrl: {
      type: String,
    },
    imagePath: {
      type: String,
    },
    options: {
      type: Schema.Types.Mixed,
      default: {},
    },
    svgUrl: {
      type: String,
    },
    publicId: {
      type: String,
      index: true,
    },
    resourceType: {
      type: String,
    },
    error: {
      type: String,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    deleteAt: {
      type: Date,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for cleanup queries
jobSchema.index({ status: 1, deleteAt: 1 });

// TTL index for automatic document cleanup after 7 days (optional cleanup of metadata)
jobSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export const Job = mongoose.model<IJob>('Job', jobSchema);
