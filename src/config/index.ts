import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (value === undefined) return defaultValue;
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a number`);
  }
  return parsed;
}

function getEnvBoolean(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  if (value === undefined) return defaultValue;
  return value.toLowerCase() === 'true';
}

export const config = {
  env: getEnvVar('NODE_ENV', 'development'),
  isDevelopment: getEnvVar('NODE_ENV', 'development') === 'development',
  isProduction: getEnvVar('NODE_ENV', 'development') === 'production',

  server: {
    port: getEnvNumber('PORT', 3000),
    host: getEnvVar('HOST', '0.0.0.0'),
  },

  mongodb: {
    uri: getEnvVar('MONGODB_URI', 'mongodb://localhost:27017/potrace-vectorizer'),
  },

  redis: {
    host: getEnvVar('REDIS_HOST', 'localhost'),
    port: getEnvNumber('REDIS_PORT', 6379),
    password: process.env['REDIS_PASSWORD'] || undefined,
  },

  cloudinary: {
    cloudName: getEnvVar('CLOUDINARY_CLOUD_NAME'),
    apiKey: getEnvVar('CLOUDINARY_API_KEY'),
    apiSecret: getEnvVar('CLOUDINARY_API_SECRET'),
    folder: getEnvVar('CLOUDINARY_FOLDER', 'vectorized-svgs'),
  },

  processing: {
    maxFileSizeMB: getEnvNumber('MAX_FILE_SIZE_MB', 10),
    maxFileSizeBytes: getEnvNumber('MAX_FILE_SIZE_MB', 10) * 1024 * 1024,
    allowedFilePaths: getEnvVar('ALLOWED_FILE_PATHS', '/tmp,/uploads')
      .split(',')
      .map(p => p.trim()),
    svgExpiryMinutes: getEnvNumber('SVG_EXPIRY_MINUTES', 60),
    tempDir: path.join(process.env['TEMP'] || '/tmp', 'vectorizer'),
  },

  rateLimit: {
    windowMs: getEnvNumber('RATE_LIMIT_WINDOW_MS', 60000),
    maxRequests: getEnvNumber('RATE_LIMIT_MAX_REQUESTS', 100),
  },

  cleanup: {
    intervalMs: getEnvNumber('CLEANUP_INTERVAL_MS', 60000),
    batchSize: getEnvNumber('CLEANUP_BATCH_SIZE', 50),
    maxRetries: getEnvNumber('CLEANUP_MAX_RETRIES', 3),
  },

  logging: {
    level: getEnvVar('LOG_LEVEL', 'info'),
  },
} as const;

export type Config = typeof config;
