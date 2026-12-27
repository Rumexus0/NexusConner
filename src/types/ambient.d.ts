declare module 'gif-encoder-2' {
  class GIFEncoder {
    out: { getData(): Buffer };
    constructor(width: number, height: number, algorithm?: 'neuquant' | 'octree', useOptimizer?: boolean, totalFrames?: number);
    start(): void;
    finish(): void;
    setRepeat(repeat: number): void;
    setDelay(delayMs: number): void;
    setQuality(quality: number): void;
    setThreshold(threshold: number): void;
    addFrame(ctxOrRgba: CanvasRenderingContext2D | Uint8Array | Uint8ClampedArray | Buffer): void;
  }
  export = GIFEncoder;
}

declare module 'nspell' {
  interface NSpellInstance {
    correct(word: string): boolean;
    suggest(word: string): string[];
    add(word: string): void;
  }
  function nspell(aff: string | Buffer, dic?: string | Buffer): NSpellInstance;
  export = nspell;
}

declare module 'dictionary-tr' {
  const dict: { aff: Uint8Array | Buffer; dic: Uint8Array | Buffer };
  export default dict;
}

declare module 'dictionary-en' {
  const dict: { aff: Uint8Array | Buffer; dic: Uint8Array | Buffer };
  export default dict;
}

declare module '@vitalets/google-translate-api' {
  export interface TranslateResult {
    text: string;
    raw: unknown;
  }
  export function translate(text: string, options?: { from?: string; to?: string }): Promise<TranslateResult>;
}
