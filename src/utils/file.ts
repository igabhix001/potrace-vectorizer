import fs from 'fs/promises';
import path from 'path';
import { config } from '../config';
import { FileAccessError } from './errors';
import { logger } from './logger';

export async function ensureTempDir(): Promise<void> {
  try {
    await fs.mkdir(config.processing.tempDir, { recursive: true });
  } catch (error) {
    logger.error({ error }, 'Failed to create temp directory');
    throw error;
  }
}

export function isPathAllowed(filePath: string): boolean {
  const normalizedPath = path.normalize(filePath);
  const resolvedPath = path.resolve(normalizedPath);
  
  // Check for path traversal attempts
  if (normalizedPath.includes('..')) {
    return false;
  }

  // Check if path starts with any allowed directory
  // Use case-insensitive comparison on Windows
  const isWindows = process.platform === 'win32';
  return config.processing.allowedFilePaths.some(allowedPath => {
    const normalizedAllowed = path.resolve(path.normalize(allowedPath));
    if (isWindows) {
      return resolvedPath.toLowerCase().startsWith(normalizedAllowed.toLowerCase());
    }
    return resolvedPath.startsWith(normalizedAllowed);
  });
}

export async function validateFilePath(filePath: string): Promise<string> {
  const normalizedPath = path.normalize(filePath);
  const resolvedPath = path.resolve(normalizedPath);

  if (!isPathAllowed(resolvedPath)) {
    throw new FileAccessError(
      `Access denied: Path '${filePath}' is not in allowed directories`
    );
  }

  try {
    const stats = await fs.stat(resolvedPath);
    
    if (!stats.isFile()) {
      throw new FileAccessError(`Path '${filePath}' is not a file`);
    }

    if (stats.size > config.processing.maxFileSizeBytes) {
      throw new FileAccessError(
        `File size ${stats.size} exceeds maximum allowed size of ${config.processing.maxFileSizeBytes} bytes`
      );
    }

    return resolvedPath;
  } catch (error) {
    if (error instanceof FileAccessError) {
      throw error;
    }
    throw new FileAccessError(`Cannot access file: ${filePath}`);
  }
}

export async function readFileBuffer(filePath: string): Promise<Buffer> {
  const validatedPath = await validateFilePath(filePath);
  return fs.readFile(validatedPath);
}

export async function writeFileBuffer(filePath: string, buffer: Buffer): Promise<void> {
  await fs.writeFile(filePath, buffer);
}

export async function deleteFile(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch (error) {
    // Ignore if file doesn't exist
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }
}

export async function cleanupTempFiles(pattern: string): Promise<void> {
  try {
    const files = await fs.readdir(config.processing.tempDir);
    const matchingFiles = files.filter(f => f.includes(pattern));
    
    await Promise.all(
      matchingFiles.map(f => 
        deleteFile(path.join(config.processing.tempDir, f))
      )
    );
  } catch (error) {
    logger.warn({ error, pattern }, 'Failed to cleanup temp files');
  }
}

export function getTempFilePath(jobId: string, extension: string): string {
  return path.join(config.processing.tempDir, `${jobId}.${extension}`);
}

export function isPngFile(buffer: Buffer): boolean {
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return buffer.length >= 8 && buffer.subarray(0, 8).equals(pngMagic);
}

export function isValidImageBuffer(buffer: Buffer): boolean {
  // Check for PNG
  if (isPngFile(buffer)) return true;
  
  // Check for JPEG (FF D8 FF)
  if (buffer.length >= 3 && 
      buffer[0] === 0xff && 
      buffer[1] === 0xd8 && 
      buffer[2] === 0xff) {
    return true;
  }
  
  // Check for BMP (42 4D)
  if (buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d) {
    return true;
  }

  return false;
}
