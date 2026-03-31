export type SourceType = 'url' | 'path';

export type JobStatus = 
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'deleted'
  | 'deletion_failed';

export interface VectorizeOptions {
  threshold?: number;        // 0-255, default 128
  turdSize?: number;         // suppress speckles up to this size
  turnPolicy?: 'black' | 'white' | 'left' | 'right' | 'minority' | 'majority';
  alphaMax?: number;         // corner threshold
  optCurve?: boolean;        // optimize curves
  optTolerance?: number;     // curve optimization tolerance
  color?: string;            // SVG fill color
  background?: string;       // SVG background color
}

export interface VectorizeRequest {
  source_type: SourceType;
  image_url?: string;
  image_path?: string;
  options?: VectorizeOptions;
}

export interface JobData {
  jobId: string;
  sourceType: SourceType;
  imageUrl?: string;
  imagePath?: string;
  options: VectorizeOptions;
}

export interface JobResult {
  jobId: string;
  status: JobStatus;
  progress?: number;
  svgUrl?: string;
  publicId?: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
  deleteAt?: Date;
}

export interface CloudinaryUploadResult {
  publicId: string;
  secureUrl: string;
  resourceType: string;
  format: string;
  bytes: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  requestId: string;
}

export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  services: {
    database: 'up' | 'down';
    redis: 'up' | 'down';
    cloudinary: 'up' | 'down';
  };
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface ProcessingProgress {
  stage: 'downloading' | 'preprocessing' | 'vectorizing' | 'uploading' | 'completed';
  percentage: number;
}
