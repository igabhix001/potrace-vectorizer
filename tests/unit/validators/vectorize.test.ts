import { vectorizeRequestSchema, jobIdParamSchema } from '../../../src/validators/vectorize';

describe('vectorizeRequestSchema', () => {
  describe('valid requests', () => {
    it('should accept valid URL source request', () => {
      const input = {
        source_type: 'url',
        image_url: 'https://example.com/image.png',
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should accept valid path source request', () => {
      const input = {
        source_type: 'path',
        image_path: '/tmp/image.png',
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should accept request with all options', () => {
      const input = {
        source_type: 'url',
        image_url: 'https://example.com/image.png',
        options: {
          threshold: 150,
          turdSize: 5,
          turnPolicy: 'black',
          alphaMax: 2,
          optCurve: false,
          optTolerance: 0.5,
          color: '#FF0000',
          background: '#FFFFFF',
        },
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(true);
    });
  });

  describe('invalid requests', () => {
    it('should reject URL source without image_url', () => {
      const input = {
        source_type: 'url',
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject path source without image_path', () => {
      const input = {
        source_type: 'path',
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject invalid source_type', () => {
      const input = {
        source_type: 'invalid',
        image_url: 'https://example.com/image.png',
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject invalid URL', () => {
      const input = {
        source_type: 'url',
        image_url: 'not-a-url',
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject threshold out of range', () => {
      const input = {
        source_type: 'url',
        image_url: 'https://example.com/image.png',
        options: {
          threshold: 300,
        },
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject invalid color format', () => {
      const input = {
        source_type: 'url',
        image_url: 'https://example.com/image.png',
        options: {
          color: 'red',
        },
      };

      const result = vectorizeRequestSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });
});

describe('jobIdParamSchema', () => {
  it('should accept valid job ID', () => {
    const input = { jobId: 'job_abc123DEF456' };
    const result = jobIdParamSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it('should reject invalid job ID format', () => {
    const input = { jobId: 'invalid-id' };
    const result = jobIdParamSchema.safeParse(input);
    expect(result.success).toBe(false);
  });

  it('should reject job ID with wrong prefix', () => {
    const input = { jobId: 'task_abc123DEF456' };
    const result = jobIdParamSchema.safeParse(input);
    expect(result.success).toBe(false);
  });
});
