import { JobService } from '../../../src/services/job/job.service';
import { jobRepository } from '../../../src/repositories/job.repository';
import * as queues from '../../../src/queues';

// Mock dependencies
jest.mock('../../../src/repositories/job.repository');
jest.mock('../../../src/queues');
jest.mock('../../../src/services/cloudinary/cloudinary.service');
jest.mock('../../../src/utils/id', () => ({
  createJobId: jest.fn().mockReturnValue('job_test123456'),
}));

describe('JobService', () => {
  let jobService: JobService;

  beforeEach(() => {
    jobService = new JobService();
    jest.clearAllMocks();
  });

  describe('createJob', () => {
    it('should create a job and add it to the queue', async () => {
      const mockJob = {
        jobId: 'job_test123456',
        status: 'pending',
        progress: 0,
        sourceType: 'url',
        imageUrl: 'https://example.com/image.png',
        options: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (jobRepository.create as jest.Mock).mockResolvedValue(mockJob);
      (queues.addVectorizeJob as jest.Mock).mockResolvedValue('job_test123456');

      const result = await jobService.createJob({
        sourceType: 'url',
        imageUrl: 'https://example.com/image.png',
        options: {},
      });

      expect(result.jobId).toBe('job_test123456');
      expect(jobRepository.create).toHaveBeenCalledWith({
        jobId: 'job_test123456',
        sourceType: 'url',
        imageUrl: 'https://example.com/image.png',
        imagePath: undefined,
        options: {},
      });
      expect(queues.addVectorizeJob).toHaveBeenCalled();
    });
  });

  describe('getJob', () => {
    it('should return job details', async () => {
      const mockJob = {
        jobId: 'job_test123456',
        status: 'completed',
        progress: 100,
        svgUrl: 'https://cloudinary.com/svg.svg',
        publicId: 'folder/svg_job_test123456',
        createdAt: new Date(),
        updatedAt: new Date(),
        deleteAt: new Date(Date.now() + 3600000),
      };

      (jobRepository.findByJobIdOrThrow as jest.Mock).mockResolvedValue(mockJob);

      const result = await jobService.getJob('job_test123456');

      expect(result.jobId).toBe('job_test123456');
      expect(result.status).toBe('completed');
      expect(result.svgUrl).toBe('https://cloudinary.com/svg.svg');
    });

    it('should throw NotFoundError for non-existent job', async () => {
      (jobRepository.findByJobIdOrThrow as jest.Mock).mockRejectedValue(
        new Error('Job not found')
      );

      await expect(jobService.getJob('job_nonexistent')).rejects.toThrow();
    });
  });
});
