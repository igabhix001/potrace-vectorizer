import { v2 as cloudinary, UploadApiResponse, UploadApiErrorResponse } from 'cloudinary';
import { config } from '../../config';
import { CloudinaryUploadResult } from '../../types';
import { ExternalServiceError } from '../../utils/errors';
import { logger } from '../../utils/logger';

// Configure Cloudinary
cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
  secure: true,
});

export class CloudinaryService {
  async uploadSvg(svgContent: string, jobId: string): Promise<CloudinaryUploadResult> {
    const log = logger.child({ jobId, operation: 'uploadSvg' });
    
    log.debug('Uploading SVG to Cloudinary');

    try {
      // Convert SVG string to base64 data URI
      const base64Svg = Buffer.from(svgContent).toString('base64');
      const dataUri = `data:image/svg+xml;base64,${base64Svg}`;

      const result: UploadApiResponse = await cloudinary.uploader.upload(dataUri, {
        folder: config.cloudinary.folder,
        public_id: `svg_${jobId}`,
        resource_type: 'image',
        format: 'svg',
        overwrite: true,
        invalidate: true,
        tags: ['vectorized', 'potrace'],
      });

      log.debug({
        publicId: result.public_id,
        secureUrl: result.secure_url,
        bytes: result.bytes,
      }, 'SVG uploaded successfully');

      return {
        publicId: result.public_id,
        secureUrl: result.secure_url,
        resourceType: result.resource_type,
        format: result.format,
        bytes: result.bytes,
      };
    } catch (error) {
      log.error({ error }, 'Cloudinary upload failed');
      
      const cloudinaryError = error as UploadApiErrorResponse;
      throw new ExternalServiceError(
        'Cloudinary',
        cloudinaryError.message || 'Upload failed'
      );
    }
  }

  async deleteSvg(publicId: string): Promise<boolean> {
    const log = logger.child({ publicId, operation: 'deleteSvg' });
    
    log.debug('Deleting SVG from Cloudinary');

    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });

      if (result.result === 'ok' || result.result === 'not found') {
        log.debug({ result: result.result }, 'SVG deletion completed');
        return true;
      }

      log.warn({ result }, 'Unexpected deletion result');
      return false;
    } catch (error) {
      log.error({ error }, 'Cloudinary deletion failed');
      
      const cloudinaryError = error as UploadApiErrorResponse;
      throw new ExternalServiceError(
        'Cloudinary',
        cloudinaryError.message || 'Deletion failed'
      );
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      await cloudinary.api.ping();
      return true;
    } catch {
      return false;
    }
  }

  async getResourceInfo(publicId: string): Promise<{ exists: boolean; url?: string }> {
    try {
      const result = await cloudinary.api.resource(publicId, {
        resource_type: 'image',
      });
      return {
        exists: true,
        url: result.secure_url,
      };
    } catch (error) {
      const cloudinaryError = error as { http_code?: number };
      if (cloudinaryError.http_code === 404) {
        return { exists: false };
      }
      throw error;
    }
  }
}

export const cloudinaryService = new CloudinaryService();
