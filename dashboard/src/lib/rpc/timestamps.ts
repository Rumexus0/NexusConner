import type { RpcTimerMode, RpcTimestamps } from './types.ts';

export interface ResolvedTimestamps {
  displayText: string | null;
  startTimestampMs: number | null;
  endTimestampMs: number | null;
  isCountdown: boolean;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function computeCustomOffsetSeconds(timestamps: Pick<RpcTimestamps, 'customHours' | 'customMinutes' | 'customSeconds'>): number {
  const h = Math.max(0, Math.min(9999, Math.floor(Number(timestamps.customHours) || 0)));
  const m = Math.max(0, Math.min(59, Math.floor(Number(timestamps.customMinutes) || 0)));
  const s = Math.max(0, Math.min(59, Math.floor(Number(timestamps.customSeconds) || 0)));
  return h * 3600 + m * 60 + s;
}

export function normalizeTimerMode(value: unknown): RpcTimerMode {
  if (value === 'none' || value === 'elapsed' || value === 'custom_elapsed' || value === 'countdown') {
    return value;
  }
  return 'none';
}

/**
 * Computes consistent start/end timestamps (ms) and preview display text.
 * Shared by both backend normalization and client live preview.
 */
export function resolveRpcTimestamps(
  timestamps: RpcTimestamps,
  referenceNowMs: number,
  sessionStartMs: number
): ResolvedTimestamps {
  if (timestamps.mode === 'none') {
    return {
      displayText: null,
      startTimestampMs: null,
      endTimestampMs: null,
      isCountdown: false,
    };
  }

  const elapsedSinceStartSec = Math.max(0, Math.floor((referenceNowMs - sessionStartMs) / 1000));

  if (timestamps.mode === 'elapsed') {
    const startMs = typeof timestamps.startAt === 'number' && timestamps.startAt > 0
      ? timestamps.startAt
      : sessionStartMs;
    const elapsedSec = Math.max(0, Math.floor((referenceNowMs - startMs) / 1000));
    return {
      displayText: `${formatDuration(elapsedSec)} geçti`,
      startTimestampMs: startMs,
      endTimestampMs: null,
      isCountdown: false,
    };
  }

  if (timestamps.mode === 'custom_elapsed') {
    const baseOffsetSec = computeCustomOffsetSeconds(timestamps);
    const startMs = referenceNowMs - (baseOffsetSec + elapsedSinceStartSec) * 1000;
    return {
      displayText: `${formatDuration(baseOffsetSec + elapsedSinceStartSec)} geçti`,
      startTimestampMs: startMs,
      endTimestampMs: null,
      isCountdown: false,
    };
  }

  const totalCountdownSec = Math.max(1, Math.min(10080, Math.floor(Number(timestamps.countdownMinutes) || 1))) * 60;
  const endMs = typeof timestamps.endAt === 'number' && timestamps.endAt > 0
    ? timestamps.endAt
    : sessionStartMs + totalCountdownSec * 1000;
  const remainingSec = Math.max(0, Math.floor((endMs - referenceNowMs) / 1000));

  return {
    displayText: remainingSec > 0 ? `${formatDuration(remainingSec)} kaldı` : '00:00 kaldı',
    startTimestampMs: null,
    endTimestampMs: endMs,
    isCountdown: true,
  };
}
