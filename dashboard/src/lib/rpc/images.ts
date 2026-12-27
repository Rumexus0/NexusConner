import { randomUUID } from 'node:crypto';

export const RPC_MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export type DetectedImageType = {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  ext: '.png' | '.jpg' | '.webp' | '.gif';
  isAnimatedFormat: boolean;
};

/**
 * Validates actual file magic bytes so renamed scripts/HTML/SVG cannot bypass upload checks.
 */
export function detectImageSignature(buffer: Uint8Array): DetectedImageType | null {
  if (buffer.byteLength < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: '.png', isAnimatedFormat: false };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: '.jpg', isAnimatedFormat: false };
  }

  // WebP: RIFF .... WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mimeType: 'image/webp', ext: '.webp', isAnimatedFormat: false };
  }

  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { mimeType: 'image/gif', ext: '.gif', isAnimatedFormat: true };
  }

  return null;
}

export function generateRpcImageFilename(ext: DetectedImageType['ext']): string {
  return `${randomUUID()}${ext}`;
}

export function isSafeRpcFilename(filename: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$/i.test(filename);
}
