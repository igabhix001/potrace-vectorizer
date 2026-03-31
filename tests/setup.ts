import { jest } from '@jest/globals';

// Mock environment variables for testing
process.env['NODE_ENV'] = 'test';
process.env['PORT'] = '3001';
process.env['MONGODB_URI'] = 'mongodb://localhost:27017/potrace-vectorizer-test';
process.env['REDIS_HOST'] = 'localhost';
process.env['REDIS_PORT'] = '6379';
process.env['CLOUDINARY_CLOUD_NAME'] = 'test-cloud';
process.env['CLOUDINARY_API_KEY'] = 'test-key';
process.env['CLOUDINARY_API_SECRET'] = 'test-secret';
process.env['CLOUDINARY_FOLDER'] = 'test-folder';
process.env['LOG_LEVEL'] = 'silent';

// Increase timeout for integration tests
jest.setTimeout(30000);
