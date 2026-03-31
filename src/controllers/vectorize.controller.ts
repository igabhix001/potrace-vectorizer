import { Request, Response, NextFunction } from 'express';
import { jobService } from '../services/job/job.service';
import { VectorizeRequestDTO, JobIdParamDTO } from '../validators/vectorize';
import { ApiResponse, JobResult } from '../types';

export class VectorizeController {
  async createJob(
    req: Request<unknown, unknown, VectorizeRequestDTO>,
    res: Response<ApiResponse<{ jobId: string }>>,
    next: NextFunction
  ): Promise<void> {
    try {
      const { source_type, image_url, image_path, options } = req.body;

      const result = await jobService.createJob({
        sourceType: source_type,
        imageUrl: image_url,
        imagePath: image_path,
        options: options ?? {},
      });

      const response: ApiResponse<{ jobId: string }> = {
        success: true,
        data: result,
        requestId: req.requestId,
      };

      res.status(202).json(response);
    } catch (error) {
      next(error);
    }
  }

  async getJob(
    req: Request<JobIdParamDTO>,
    res: Response<ApiResponse<JobResult>>,
    next: NextFunction
  ): Promise<void> {
    try {
      const { jobId } = req.params;
      const job = await jobService.getJob(jobId);

      const response: ApiResponse<JobResult> = {
        success: true,
        data: job,
        requestId: req.requestId,
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  async deleteJob(
    req: Request<JobIdParamDTO>,
    res: Response<ApiResponse<{ message: string }>>,
    next: NextFunction
  ): Promise<void> {
    try {
      const { jobId } = req.params;
      await jobService.deleteJob(jobId);

      const response: ApiResponse<{ message: string }> = {
        success: true,
        data: { message: 'Job deleted successfully' },
        requestId: req.requestId,
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }
}

export const vectorizeController = new VectorizeController();
