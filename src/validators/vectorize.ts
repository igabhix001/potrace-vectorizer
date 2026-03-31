import { z } from 'zod';

export const vectorizeOptionsSchema = z.object({
  threshold: z.number().min(0).max(255).optional().default(128),
  turdSize: z.number().min(0).max(100).optional().default(2),
  turnPolicy: z.enum(['black', 'white', 'left', 'right', 'minority', 'majority']).optional().default('minority'),
  alphaMax: z.number().min(0).max(4).optional().default(1),
  optCurve: z.boolean().optional().default(true),
  optTolerance: z.number().min(0).max(1).optional().default(0.2),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#000000'),
  background: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
}).strict();

export const vectorizeRequestSchema = z.object({
  source_type: z.enum(['url', 'path']),
  image_url: z.string().url().optional(),
  image_path: z.string().min(1).optional(),
  options: vectorizeOptionsSchema.optional().default({}),
}).strict().refine(
  (data) => {
    if (data.source_type === 'url') {
      return !!data.image_url;
    }
    if (data.source_type === 'path') {
      return !!data.image_path;
    }
    return false;
  },
  {
    message: 'image_url is required when source_type is "url", image_path is required when source_type is "path"',
  }
);

export const jobIdParamSchema = z.object({
  jobId: z.string().regex(/^job_[a-zA-Z0-9]{12}$/, 'Invalid job ID format'),
});

export type VectorizeRequestDTO = z.infer<typeof vectorizeRequestSchema>;
export type VectorizeOptionsDTO = z.infer<typeof vectorizeOptionsSchema>;
export type JobIdParamDTO = z.infer<typeof jobIdParamSchema>;
