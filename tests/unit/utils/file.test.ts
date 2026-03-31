import { isPathAllowed, isPngFile, isValidImageBuffer } from '../../../src/utils/file';

// Mock config
jest.mock('../../../src/config', () => ({
  config: {
    processing: {
      allowedFilePaths: ['/tmp', '/uploads'],
      maxFileSizeBytes: 10 * 1024 * 1024,
      tempDir: '/tmp/vectorizer',
    },
  },
}));

describe('File Utils', () => {
  describe('isPathAllowed', () => {
    it('should allow paths in allowed directories', () => {
      expect(isPathAllowed('/tmp/image.png')).toBe(true);
      expect(isPathAllowed('/uploads/user/image.png')).toBe(true);
    });

    it('should reject paths outside allowed directories', () => {
      expect(isPathAllowed('/etc/passwd')).toBe(false);
      expect(isPathAllowed('/home/user/image.png')).toBe(false);
    });

    it('should reject path traversal attempts', () => {
      expect(isPathAllowed('/tmp/../etc/passwd')).toBe(false);
      expect(isPathAllowed('/uploads/../../etc/passwd')).toBe(false);
    });
  });

  describe('isPngFile', () => {
    it('should detect valid PNG files', () => {
      const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
      expect(isPngFile(pngBuffer)).toBe(true);
    });

    it('should reject non-PNG files', () => {
      const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      expect(isPngFile(jpegBuffer)).toBe(false);
    });

    it('should reject empty buffer', () => {
      const emptyBuffer = Buffer.from([]);
      expect(isPngFile(emptyBuffer)).toBe(false);
    });
  });

  describe('isValidImageBuffer', () => {
    it('should accept PNG files', () => {
      const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
      expect(isValidImageBuffer(pngBuffer)).toBe(true);
    });

    it('should accept JPEG files', () => {
      const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      expect(isValidImageBuffer(jpegBuffer)).toBe(true);
    });

    it('should accept BMP files', () => {
      const bmpBuffer = Buffer.from([0x42, 0x4d, 0x00, 0x00, 0x00, 0x00]);
      expect(isValidImageBuffer(bmpBuffer)).toBe(true);
    });

    it('should reject invalid files', () => {
      const textBuffer = Buffer.from('Hello World');
      expect(isValidImageBuffer(textBuffer)).toBe(false);
    });
  });
});
