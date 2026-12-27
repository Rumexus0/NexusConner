declare module 'gif-encoder-2' {
  class GIFEncoder {
    out: { getData(): Buffer };
    constructor(width: number, height: number, algorithm?: 'neuquant' | 'octree', useOptimizer?: boolean, totalFrames?: number);
    start(): void;
    finish(): void;
    setRepeat(repeat: number): void;
    setDelay(delayMs: number): void;
    setQuality(quality: number): void;
    addFrame(ctxOrRgba: any): void;
  }
  export = GIFEncoder;
}

declare module 'yt-search' {
  function ytSearch(query: string | { query?: string; videoId?: string; listId?: string }): Promise<any>;
  export = ytSearch;
}

declare module 'youtube-dl-exec' {
  function youtubedl(url: string, flags?: Record<string, unknown>, opts?: Record<string, unknown>): Promise<any>;
  namespace youtubedl {
    function exec(url: string, flags?: Record<string, unknown>, opts?: Record<string, unknown>): any;
  }
  export = youtubedl;
}
