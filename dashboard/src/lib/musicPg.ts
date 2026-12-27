import { Pool } from 'pg';

let pool: Pool | null = null;
let initPromise: Promise<boolean> | null = null;

function buildSslOption(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  if (
    connectionString.includes('.railway.internal') ||
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1')
  ) {
    return false;
  }
  return { rejectUnauthorized: false };
}

export function isMusicPgEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getMusicPgPool(): Pool | null {
  if (!isMusicPgEnabled()) return null;
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL!.trim();
  pool = new Pool({
    connectionString,
    ssl: buildSslOption(connectionString),
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  pool.on('error', (err) => {
    console.error('[MusicPG] Pool error:', err.message);
  });

  return pool;
}

export async function ensureMusicPgTables(): Promise<Pool | null> {
  if (!isMusicPgEnabled()) return null;
  if (!initPromise) {
    initPromise = (async () => {
      const p = getMusicPgPool();
      if (!p) return false;
      try {
        await p.query(`
          CREATE TABLE IF NOT EXISTS user_playlists (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL,
            playlist_name TEXT NOT NULL DEFAULT 'Favoriler',
            title TEXT NOT NULL,
            author TEXT,
            url TEXT NOT NULL,
            duration TEXT,
            thumbnail TEXT,
            created_at BIGINT
          );

          CREATE INDEX IF NOT EXISTS idx_user_playlists_user_name
            ON user_playlists (user_id, playlist_name);

          CREATE TABLE IF NOT EXISTS user_spotify (
            user_id TEXT PRIMARY KEY,
            spotify_username TEXT NOT NULL,
            spotify_url TEXT,
            access_token TEXT,
            refresh_token TEXT,
            expires_at BIGINT,
            updated_at BIGINT
          );

          CREATE TABLE IF NOT EXISTS user_playlist_settings (
            user_id TEXT NOT NULL,
            playlist_name TEXT NOT NULL,
            cover_url TEXT,
            description TEXT,
            created_at BIGINT,
            updated_at BIGINT,
            PRIMARY KEY (user_id, playlist_name)
          );

          CREATE TABLE IF NOT EXISTS user_playlist_stats (
            user_id TEXT NOT NULL,
            playlist_name TEXT NOT NULL,
            total_listen_seconds INTEGER DEFAULT 0,
            play_count INTEGER DEFAULT 0,
            last_listened_at BIGINT,
            PRIMARY KEY (user_id, playlist_name)
          );

          CREATE TABLE IF NOT EXISTS user_followed_artists (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL,
            artist_name TEXT NOT NULL,
            avatar_url TEXT,
            created_at BIGINT,
            UNIQUE (user_id, artist_name)
          );

          CREATE INDEX IF NOT EXISTS idx_user_followed_artists
            ON user_followed_artists (user_id);
        `);
        return true;
      } catch (err: any) {
        console.error('[MusicPG] Init error:', err?.message || err);
        initPromise = null;
        return false;
      }
    })();
  }
  const ok = await initPromise;
  return ok ? getMusicPgPool() : null;
}
