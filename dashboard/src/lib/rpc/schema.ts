import type Database from 'better-sqlite3';
import { getDatabase } from '@/lib/database';
import type {
  RpcActivityType,
  RpcButton,
  RpcParty,
  RpcPresetCategory,
  RpcPresetConfig,
  RpcProfile,
  RpcTimestamps,
  RpcUserPreset,
} from './types';
import { DEFAULT_RPC_PARTY, DEFAULT_RPC_TIMESTAMPS } from './types';
import { validatePresetCategory } from './validation';

interface TableInfoRow {
  name: string;
}

export interface RpcProfileRow {
  id: number;
  user_id: string;
  name: string;
  activity_type: string;
  application_id: string | null;
  details: string;
  state: string;
  large_image: string;
  large_image_text: string;
  small_image: string;
  small_image_text: string;
  buttons_json: string;
  timestamps_json: string;
  party_json: string;
  is_active: number;
  created_at: number;
  updated_at: number;
}

export interface RpcPresetRow {
  id: number;
  user_id: string;
  name: string;
  category?: string;
  config_json: string;
  created_at: number;
  updated_at: number;
}

const initializedDbs = new WeakSet<Database.Database>();

export function ensureRpcSchemaOnDb(db: Database.Database): Database.Database {
  if (initializedDbs.has(db)) return db;

  db.exec(`
    CREATE TABLE IF NOT EXISTS rpc_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      activity_type TEXT NOT NULL DEFAULT 'playing',
      application_id TEXT,
      details TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '',
      large_image TEXT NOT NULL DEFAULT '',
      large_image_text TEXT NOT NULL DEFAULT '',
      small_image TEXT NOT NULL DEFAULT '',
      small_image_text TEXT NOT NULL DEFAULT '',
      buttons_json TEXT NOT NULL DEFAULT '[]',
      timestamps_json TEXT NOT NULL DEFAULT '{}',
      party_json TEXT NOT NULL DEFAULT '{}',
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_rpc_profiles_user_updated
      ON rpc_profiles (user_id, updated_at DESC);

    CREATE INDEX IF NOT EXISTS idx_rpc_profiles_user_active
      ON rpc_profiles (user_id, is_active);

    CREATE TABLE IF NOT EXISTS user_rpc_presets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Custom',
      config_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_user_rpc_presets_user
      ON user_rpc_presets (user_id);

    CREATE TABLE IF NOT EXISTS rpc_uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      filename TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      url TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_rpc_uploads_user
      ON rpc_uploads (user_id);
  `);

  // Safe idempotent migration for pre-existing user_rpc_presets table without category column
  const columns = db.prepare('PRAGMA table_info(user_rpc_presets)').all() as TableInfoRow[];
  const hasCategory = columns.some((col) => col.name === 'category');
  if (!hasCategory) {
    db.exec("ALTER TABLE user_rpc_presets ADD COLUMN category TEXT NOT NULL DEFAULT 'Custom'");
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_user_rpc_presets_user_cat
      ON user_rpc_presets (user_id, category);
  `);

  initializedDbs.add(db);
  return db;
}

export function getRpcDatabase(): Database.Database {
  const db = getDatabase() as Database.Database;
  return ensureRpcSchemaOnDb(db);
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed !== null && typeof parsed === 'object' ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

export function mapRpcProfileRow(row: RpcProfileRow): RpcProfile {
  const buttons = safeJsonParse<RpcButton[]>(row.buttons_json, []);
  const timestamps = {
    ...DEFAULT_RPC_TIMESTAMPS,
    ...safeJsonParse<Partial<RpcTimestamps>>(row.timestamps_json, {}),
  };
  const party = {
    ...DEFAULT_RPC_PARTY,
    ...safeJsonParse<Partial<RpcParty>>(row.party_json, {}),
  };

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    activityType: (row.activity_type as RpcActivityType) || 'playing',
    applicationId: row.application_id ?? '',
    details: row.details ?? '',
    state: row.state ?? '',
    largeImage: row.large_image ?? '',
    largeImageText: row.large_image_text ?? '',
    smallImage: row.small_image ?? '',
    smallImageText: row.small_image_text ?? '',
    buttons: Array.isArray(buttons) ? buttons.slice(0, 2) : [],
    timestamps,
    party,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRpcPresetRow(row: RpcPresetRow): RpcUserPreset {
  const parsed = safeJsonParse<Record<string, unknown>>(row.config_json, {});
  const config: RpcPresetConfig = {
    activityType: (typeof parsed.activityType === 'string' ? parsed.activityType : 'playing') as RpcActivityType,
    applicationId: typeof parsed.applicationId === 'string'
      ? parsed.applicationId
      : typeof parsed.clientId === 'string'
        ? parsed.clientId
        : '',
    details: typeof parsed.details === 'string' ? parsed.details : '',
    state: typeof parsed.state === 'string' ? parsed.state : '',
    largeImage: typeof parsed.largeImage === 'string' ? parsed.largeImage : '',
    largeImageText: typeof parsed.largeImageText === 'string'
      ? parsed.largeImageText
      : typeof parsed.largeText === 'string'
        ? parsed.largeText
        : '',
    smallImage: typeof parsed.smallImage === 'string' ? parsed.smallImage : '',
    smallImageText: typeof parsed.smallImageText === 'string'
      ? parsed.smallImageText
      : typeof parsed.smallText === 'string'
        ? parsed.smallText
        : '',
    buttons: Array.isArray(parsed.buttons) ? (parsed.buttons as RpcButton[]).slice(0, 2) : [],
    timestamps: parsed.timestamps && typeof parsed.timestamps === 'object'
      ? { ...DEFAULT_RPC_TIMESTAMPS, ...(parsed.timestamps as Partial<RpcTimestamps>) }
      : {
          ...DEFAULT_RPC_TIMESTAMPS,
          mode: (typeof parsed.timerMode === 'string' ? parsed.timerMode : 'elapsed') as RpcTimestamps['mode'],
          customHours: Number(parsed.customHours) || 0,
          customMinutes: Number(parsed.customMinutes) || 0,
          customSeconds: Number(parsed.customSeconds) || 0,
          countdownMinutes: Number(parsed.countdownMinutes) || 30,
        },
    party: parsed.party && typeof parsed.party === 'object'
      ? { ...DEFAULT_RPC_PARTY, ...(parsed.party as Partial<RpcParty>) }
      : {
          enabled: Boolean(parsed.partyEnabled),
          size: Number(parsed.partySize) || 1,
          max: Number(parsed.partyMax) || 5,
        },
  };

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    category: validatePresetCategory(row.category) as RpcPresetCategory,
    config,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isSystem: false,
  };
}
