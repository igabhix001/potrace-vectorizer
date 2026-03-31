declare module 'potrace' {
  export interface PotraceOptions {
    turdSize?: number;
    turnPolicy?: number;
    alphaMax?: number;
    optCurve?: boolean;
    optTolerance?: number;
    threshold?: number;
    color?: string;
    background?: string;
  }

  export namespace Potrace {
    const THRESHOLD_AUTO: number;
    const TURNPOLICY_BLACK: number;
    const TURNPOLICY_WHITE: number;
    const TURNPOLICY_LEFT: number;
    const TURNPOLICY_RIGHT: number;
    const TURNPOLICY_MINORITY: number;
    const TURNPOLICY_MAJORITY: number;
  }

  export function trace(
    buffer: Buffer,
    options: PotraceOptions,
    callback: (err: Error | null, svg: string) => void
  ): void;

  export function trace(
    buffer: Buffer,
    callback: (err: Error | null, svg: string) => void
  ): void;
}
