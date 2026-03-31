import potrace from 'potrace';
import { VectorizeOptions } from '../../types';
import { ProcessingError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export interface VectorizeResult {
  svg: string;
  width: number;
  height: number;
}

export class VectorizerService {
  async vectorize(
    imageBuffer: Buffer,
    width: number,
    height: number,
    options: VectorizeOptions
  ): Promise<VectorizeResult> {
    const log = logger.child({ operation: 'vectorize', width, height });
    
    log.debug('Starting Potrace vectorization');

    return new Promise((resolve, reject) => {
      const potraceOptions: potrace.PotraceOptions = {
        turdSize: options.turdSize ?? 2,
        turnPolicy: this.mapTurnPolicy(options.turnPolicy ?? 'minority'),
        alphaMax: options.alphaMax ?? 1,
        optCurve: options.optCurve ?? true,
        optTolerance: options.optTolerance ?? 0.2,
        threshold: potrace.Potrace.THRESHOLD_AUTO,
        color: options.color ?? '#000000',
        background: options.background ?? 'transparent',
      };

      log.debug({ potraceOptions }, 'Potrace options');

      potrace.trace(imageBuffer, potraceOptions, (err: Error | null, svg: string) => {
        if (err) {
          log.error({ error: err }, 'Potrace vectorization failed');
          reject(new ProcessingError('Vectorization failed', { cause: err.message }));
          return;
        }

        if (!svg || svg.trim().length === 0) {
          log.error('Potrace returned empty SVG');
          reject(new ProcessingError('Vectorization produced empty result'));
          return;
        }

        // Post-process SVG to ensure proper dimensions and cleanup
        const processedSvg = this.postProcessSvg(svg, width, height);

        log.debug({ svgLength: processedSvg.length }, 'Vectorization completed');

        resolve({
          svg: processedSvg,
          width,
          height,
        });
      });
    });
  }

  private mapTurnPolicy(policy: string): number {
    const policyMap: Record<string, number> = {
      black: potrace.Potrace.TURNPOLICY_BLACK,
      white: potrace.Potrace.TURNPOLICY_WHITE,
      left: potrace.Potrace.TURNPOLICY_LEFT,
      right: potrace.Potrace.TURNPOLICY_RIGHT,
      minority: potrace.Potrace.TURNPOLICY_MINORITY,
      majority: potrace.Potrace.TURNPOLICY_MAJORITY,
    };
    return policyMap[policy] ?? potrace.Potrace.TURNPOLICY_MINORITY;
  }

  private postProcessSvg(svg: string, width: number, height: number): string {
    // Ensure SVG has proper XML declaration
    let processed = svg;
    
    if (!processed.startsWith('<?xml')) {
      processed = `<?xml version="1.0" encoding="UTF-8"?>\n${processed}`;
    }

    // Ensure viewBox is set correctly
    const viewBoxRegex = /viewBox="[^"]*"/;
    if (!viewBoxRegex.test(processed)) {
      processed = processed.replace(
        /<svg/,
        `<svg viewBox="0 0 ${width} ${height}"`
      );
    }

    // Add xmlns if missing
    if (!processed.includes('xmlns="http://www.w3.org/2000/svg"')) {
      processed = processed.replace(
        /<svg/,
        '<svg xmlns="http://www.w3.org/2000/svg"'
      );
    }

    return processed;
  }
}

export const vectorizerService = new VectorizerService();
