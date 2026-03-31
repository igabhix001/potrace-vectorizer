import sharp from 'sharp';
import axios from 'axios';
import { config } from '../../config';
import { VectorizeOptions } from '../../types';
import { ValidationError, ExternalServiceError } from '../../utils/errors';
import { readFileBuffer, isValidImageBuffer } from '../../utils/file';
import { logger } from '../../utils/logger';

export interface PreprocessResult {
  buffer: Buffer;
  width: number;
  height: number;
}

export class ImageService {
  private readonly maxDimension = 4096;
  private readonly downloadTimeout = 30000;

  async downloadImage(url: string): Promise<Buffer> {
    const log = logger.child({ url, operation: 'downloadImage' });
    
    try {
      log.debug('Downloading image from URL');
      
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: this.downloadTimeout,
        maxContentLength: config.processing.maxFileSizeBytes,
        maxBodyLength: config.processing.maxFileSizeBytes,
        headers: {
          'User-Agent': 'Potrace-Vectorizer/1.0',
        },
        validateStatus: (status) => status === 200,
      });

      const buffer = Buffer.from(response.data);
      
      if (!isValidImageBuffer(buffer)) {
        throw new ValidationError('Downloaded content is not a valid image');
      }

      log.debug({ size: buffer.length }, 'Image downloaded successfully');
      return buffer;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          throw new ExternalServiceError('Image download', 'Request timeout');
        }
        if (error.response) {
          throw new ExternalServiceError(
            'Image download',
            `HTTP ${error.response.status}: ${error.response.statusText}`
          );
        }
        throw new ExternalServiceError('Image download', error.message);
      }
      
      throw new ExternalServiceError('Image download', 'Unknown error');
    }
  }

  async readLocalImage(filePath: string): Promise<Buffer> {
    const log = logger.child({ filePath, operation: 'readLocalImage' });
    
    log.debug('Reading local image file');
    const buffer = await readFileBuffer(filePath);
    
    if (!isValidImageBuffer(buffer)) {
      throw new ValidationError('File is not a valid image');
    }

    log.debug({ size: buffer.length }, 'Local image read successfully');
    return buffer;
  }

  async preprocess(
    imageBuffer: Buffer,
    options: VectorizeOptions
  ): Promise<PreprocessResult> {
    const log = logger.child({ operation: 'preprocess' });
    
    try {
      log.debug('Starting image preprocessing');

      let image = sharp(imageBuffer);
      const metadata = await image.metadata();

      if (!metadata.width || !metadata.height) {
        throw new ValidationError('Cannot read image dimensions');
      }

      log.debug({
        originalWidth: metadata.width,
        originalHeight: metadata.height,
        format: metadata.format,
      }, 'Image metadata');

      // Resize if too large while maintaining aspect ratio
      if (metadata.width > this.maxDimension || metadata.height > this.maxDimension) {
        log.debug('Resizing large image');
        image = image.resize(this.maxDimension, this.maxDimension, {
          fit: 'inside',
          withoutEnlargement: true,
        });
      }

      // Convert to grayscale
      image = image.grayscale();

      // Apply threshold for binarization
      const threshold = options.threshold ?? 128;
      image = image.threshold(threshold);

      // Remove alpha channel and ensure PNG output
      image = image.removeAlpha().png();

      // Optional: Apply median filter for noise reduction
      // This helps clean up the image before vectorization
      image = image.median(3);

      const processedBuffer = await image.toBuffer();
      const processedMetadata = await sharp(processedBuffer).metadata();

      const result: PreprocessResult = {
        buffer: processedBuffer,
        width: processedMetadata.width ?? metadata.width,
        height: processedMetadata.height ?? metadata.height,
      };

      log.debug({
        processedWidth: result.width,
        processedHeight: result.height,
        processedSize: processedBuffer.length,
      }, 'Image preprocessing completed');

      return result;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      
      log.error({ error }, 'Image preprocessing failed');
      throw new ValidationError('Failed to preprocess image');
    }
  }
}

export const imageService = new ImageService();
