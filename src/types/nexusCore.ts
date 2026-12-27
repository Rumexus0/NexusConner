export interface ScanResult {
  matched: boolean;
  matchedWords: string[];
  hasLink: boolean;
  hasInvite: boolean;
  capsRatio: number;
  isSpamCaps: boolean;
  repeatedChars: boolean;
  score: number;
}

export interface ScanOptions {
  checkLinks?: boolean;
  checkCaps?: boolean;
}

export interface NexusCoreNativeAddon {
  encodeGif?: (width: number, height: number, delayCs: number[], framesRgba: Buffer[]) => Buffer;
  scanMessage?: (text: string, blockedWords: string[], checkLinks?: boolean, checkCaps?: boolean) => ScanResult;
  coreVersion?: () => string;
}
