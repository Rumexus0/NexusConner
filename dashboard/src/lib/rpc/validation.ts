import type {
  RpcActivityType,
  RpcButton,
  RpcParty,
  RpcPresetCategory,
  RpcPresetConfig,
  RpcProfileInput,
  RpcTimestamps,
} from './types.ts';
import {
  DEFAULT_RPC_PARTY,
  DEFAULT_RPC_TIMESTAMPS,
  RPC_PRESET_CATEGORIES,
} from './types.ts';

const VALID_ACTIVITY_TYPES = new Set<RpcActivityType>([
  'playing',
  'listening',
  'watching',
  'competing',
  'streaming',
  'custom',
]);

const VALID_CATEGORIES = new Set<RpcPresetCategory>(RPC_PRESET_CATEGORIES);

const SNOWFLAKE_RE = /^\d{17,20}$/;

const BLOCKED_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '169.254.169.254',
]);

export interface ValidationResult<T> {
  ok: true;
  data: T;
  warnings: string[];
  error?: string;
}

export interface ValidationFailure {
  ok: false;
  error: string;
  data?: undefined;
  warnings?: undefined;
}

export type RpcValidationOutcome<T> = ValidationResult<T> | ValidationFailure;

export function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(lower)) return true;
  if (lower.startsWith('10.') || lower.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(lower)) return true;
  return false;
}

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (isPrivateOrBlockedHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isSafeImageReference(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 2048) return false;
  // Relative uploaded RPC asset path
  if (/^\/uploads\/rpc\/[a-zA-Z0-9-]+\.(png|jpg|jpeg|webp|gif)$/.test(trimmed)) {
    return true;
  }
  // External safe HTTP(S) URL
  if (/^https?:\/\//i.test(trimmed)) {
    return isSafeHttpUrl(trimmed);
  }
  // Discord Developer Portal asset key (alphanumeric, underscore, hyphen)
  return /^[a-zA-Z0-9_-]{1,128}$/.test(trimmed);
}

function clampString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\0\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, maxLength);
}

function parseButtons(raw: unknown): RpcValidationOutcome<RpcButton[]> {
  if (raw === undefined || raw === null) {
    return { ok: true, data: [], warnings: [] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Buton listesi dizi formatında olmalıdır.' };
  }
  if (raw.length > 2) {
    return { ok: false, error: 'Discord en fazla 2 adet Rich Presence butonu destekler.' };
  }

  const buttons: RpcButton[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Buton #${i + 1} geçersiz.` };
    }
    const record = item as Record<string, unknown>;
    const label = clampString(record.label, 32);
    const url = clampString(record.url, 512);
    if (!label) {
      return { ok: false, error: `Buton #${i + 1} için etiket zorunludur.` };
    }
    if (!isSafeHttpUrl(url)) {
      return { ok: false, error: `Buton #${i + 1} için geçerli bir http/https URL giriniz.` };
    }
    buttons.push({ label, url });
  }

  return { ok: true, data: buttons, warnings: [] };
}

function parseTimestamps(raw: unknown): RpcTimestamps {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_RPC_TIMESTAMPS };
  }
  const record = raw as Record<string, unknown>;
  const mode =
    record.mode === 'none' ||
    record.mode === 'elapsed' ||
    record.mode === 'custom_elapsed' ||
    record.mode === 'countdown'
      ? record.mode
      : 'elapsed';

  const customHours = Math.max(0, Math.min(9999, Math.floor(Number(record.customHours) || 0)));
  const customMinutes = Math.max(0, Math.min(59, Math.floor(Number(record.customMinutes) || 0)));
  const customSeconds = Math.max(0, Math.min(59, Math.floor(Number(record.customSeconds) || 0)));
  const countdownMinutes = Math.max(1, Math.min(10080, Math.floor(Number(record.countdownMinutes) || 30)));

  const startAt =
    typeof record.startAt === 'number' && Number.isFinite(record.startAt) && record.startAt > 0
      ? Math.floor(record.startAt)
      : null;
  const endAt =
    typeof record.endAt === 'number' && Number.isFinite(record.endAt) && record.endAt > 0
      ? Math.floor(record.endAt)
      : null;

  return {
    mode,
    customHours,
    customMinutes,
    customSeconds,
    countdownMinutes,
    startAt,
    endAt,
  };
}

function parseParty(raw: unknown): RpcParty {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_RPC_PARTY };
  }
  const record = raw as Record<string, unknown>;
  const enabled = Boolean(record.enabled);
  const max = Math.max(1, Math.min(9999, Math.floor(Number(record.max) || 5)));
  const size = Math.max(1, Math.min(max, Math.floor(Number(record.size) || 1)));
  return { enabled, size, max };
}

export function validatePresetCategory(raw: unknown): RpcPresetCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as RpcPresetCategory)) {
    return raw as RpcPresetCategory;
  }
  return 'Custom';
}

export function validateRpcProfileInput(
  raw: unknown,
  options?: { allowEmptyName?: boolean }
): RpcValidationOutcome<RpcProfileInput> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Geçersiz RPC verisi.' };
  }

  const record = raw as Record<string, unknown>;
  const warnings: string[] = [];

  const name = clampString(record.name, 128);
  if (!options?.allowEmptyName && !name) {
    return { ok: false, error: 'Etkinlik adı (Başlık) zorunludur.' };
  }

  const rawType = typeof record.activityType === 'string' ? record.activityType : 'playing';
  if (!VALID_ACTIVITY_TYPES.has(rawType as RpcActivityType)) {
    return { ok: false, error: 'Geçersiz etkinlik türü.' };
  }
  const activityType = rawType as RpcActivityType;

  if (activityType === 'custom') {
    warnings.push('Özel Etkinlik (type 4) harici Discord RPC istemcilerinde desteklenmez; yalnızca önizleme amaçlıdır.');
  }

  const applicationId = clampString(record.applicationId, 24);
  if (applicationId && !SNOWFLAKE_RE.test(applicationId)) {
    return { ok: false, error: 'Application ID 17-20 haneli sayısal Discord Snowflake olmalıdır.' };
  }

  const details = clampString(record.details, 128);
  const state = clampString(record.state, 128);
  const largeImage = clampString(record.largeImage, 2048);
  const largeImageText = clampString(record.largeImageText, 128);
  const smallImage = clampString(record.smallImage, 2048);
  const smallImageText = clampString(record.smallImageText, 128);

  if (!isSafeImageReference(largeImage)) {
    return { ok: false, error: 'Büyük görsel geçerli bir URL, yüklenmiş görsel veya Discord asset key olmalıdır.' };
  }
  if (!isSafeImageReference(smallImage)) {
    return { ok: false, error: 'Küçük görsel geçerli bir URL, yüklenmiş görsel veya Discord asset key olmalıdır.' };
  }

  if (largeImage.toLowerCase().endsWith('.gif') || smallImage.toLowerCase().endsWith('.gif')) {
    warnings.push('GIF görseller Discord Rich Presence istemcilerinin tamamında animasyonlu görünmeyebilir.');
  }

  const buttonsResult = parseButtons(record.buttons);
  if (!buttonsResult.ok) {
    return { ok: false, error: buttonsResult.error };
  }

  const timestamps = parseTimestamps(record.timestamps);
  const party = parseParty(record.party);

  return {
    ok: true,
    data: {
      name,
      activityType,
      applicationId,
      details,
      state,
      largeImage,
      largeImageText,
      smallImage,
      smallImageText,
      buttons: buttonsResult.data,
      timestamps,
      party,
    },
    warnings,
  };
}

export function validateRpcPresetConfig(raw: unknown): RpcValidationOutcome<RpcPresetConfig> {
  const result = validateRpcProfileInput(raw, { allowEmptyName: true });
  if (!result.ok) {
    return result;
  }
  const { name: _ignored, ...config } = result.data;
  void _ignored;
  return {
    ok: true,
    data: config,
    warnings: result.warnings,
  };
}
