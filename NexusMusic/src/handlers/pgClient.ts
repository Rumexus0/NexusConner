import { Pool } from 'pg';
import sqliteDb = require('./databaseHandler');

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

export function isPgEnabled(): boolean {
    return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getPgPool(): Pool | null {
    if (!isPgEnabled()) return null;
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
        console.error('❌ [MusicPG] Pool hatası:', err.message);
    });

    const shutdown = async () => {
        if (pool) {
            const p = pool;
            pool = null;
            await p.end().catch(() => {});
        }
    };
    process.once('SIGTERM', () => { void shutdown(); });
    process.once('SIGINT', () => { void shutdown(); });

    return pool;
}

export async function ensureMusicPgTables(): Promise<Pool | null> {
    if (!isPgEnabled()) return null;
    if (!initPromise) {
        initPromise = (async () => {
            const p = getPgPool();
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
                console.log('✅ [MusicPG] NexusMusic PostgreSQL tabloları hazır.');
                return true;
            } catch (err: any) {
                console.error('❌ [MusicPG] Başlatma hatası:', err?.message || err);
                initPromise = null;
                return false;
            }
        })();
    }
    const ok = await initPromise;
    return ok ? getPgPool() : null;
}

export async function isSongLiked(userId: string, trackOrTitle: any, author?: string, url?: string): Promise<boolean> {
    const p = await ensureMusicPgTables();
    if (!p) return sqliteDb.isSongLiked(userId, trackOrTitle, author, url);

    let songTitle = '';
    let songAuthor = 'Bilinmiyor';
    let songUrl = '';
    if (typeof trackOrTitle === 'object' && trackOrTitle !== null) {
        songTitle = trackOrTitle.title || '';
        songAuthor = trackOrTitle.author || 'Bilinmiyor';
        songUrl = trackOrTitle.url || trackOrTitle.query || '';
    } else {
        songTitle = trackOrTitle || '';
        songAuthor = author || 'Bilinmiyor';
        songUrl = url || '';
    }

    const res = await p.query(
        `SELECT id FROM user_playlists
         WHERE user_id = $1 AND playlist_name = 'Beğenilen Şarkılar' AND (
            (title = $2 AND (author = $3 OR author IS NULL OR author = 'Bilinmiyor')) OR
            (url = $4 AND url IS NOT NULL AND url != '')
         ) LIMIT 1`,
        [userId, songTitle, songAuthor, songUrl]
    );
    return (res.rowCount ?? 0) > 0;
}

export async function toggleLikeSong(userId: string, track: any): Promise<{ liked: boolean; count: number; error?: string }> {
    const p = await ensureMusicPgTables();
    if (!p) return sqliteDb.toggleLikeSong(userId, track);

    try {
        const title = track.title || 'Bilinmeyen Şarkı';
        const author = track.author || 'Bilinmiyor';
        const url = track.url || track.query || title;
        const duration = track.duration || 'Canlı';
        const thumbnail = track.thumbnail || null;

        const existing = await p.query<{ id: number }>(
            `SELECT id FROM user_playlists
             WHERE user_id = $1 AND playlist_name = 'Beğenilen Şarkılar' AND (
                (title = $2 AND (author = $3 OR author IS NULL OR author = 'Bilinmiyor')) OR
                (url = $4 AND url IS NOT NULL AND url != '')
             ) LIMIT 1`,
            [userId, title, author, url]
        );

        let liked = false;
        if (existing.rows[0]) {
            await p.query('DELETE FROM user_playlists WHERE id = $1', [existing.rows[0].id]);
            liked = false;
        } else {
            await p.query(
                `INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                 VALUES ($1, 'Beğenilen Şarkılar', $2, $3, $4, $5, $6, $7)`,
                [userId, title, author, url, duration, thumbnail, Date.now()]
            );
            liked = true;
        }

        const countRes = await p.query<{ c: string }>(
            `SELECT COUNT(*)::text AS c FROM user_playlists WHERE user_id = $1 AND playlist_name = 'Beğenilen Şarkılar'`,
            [userId]
        );
        return { liked, count: Number(countRes.rows[0]?.c ?? 0) };
    } catch (error: any) {
        return { liked: false, count: 0, error: error.message };
    }
}

export async function getUserPlaylistNames(userId: string): Promise<string[]> {
    const p = await ensureMusicPgTables();
    if (!p) return sqliteDb.getUserPlaylistNames(userId);
    const res = await p.query<{ playlist_name: string }>(
        `SELECT DISTINCT playlist_name
         FROM user_playlists
         WHERE user_id = $1
         ORDER BY playlist_name ASC`,
        [userId]
    );
    const names = res.rows.map((r) => r.playlist_name);
    names.sort((a, b) => {
        const score = (n: string) => (n === 'Beğenilen Şarkılar' ? 0 : n === 'Favoriler' ? 1 : 2);
        const diff = score(a) - score(b);
        return diff !== 0 ? diff : a.localeCompare(b, 'tr');
    });
    return names;
}

export async function getPlaylistSongs(userId: string, playlistName = 'Beğenilen Şarkılar'): Promise<any[]> {
    const p = await ensureMusicPgTables();
    if (!p) return sqliteDb.getPlaylistSongs(userId, playlistName);
    const res = await p.query(
        'SELECT * FROM user_playlists WHERE user_id = $1 AND playlist_name = $2 ORDER BY id ASC',
        [userId, playlistName]
    );
    return res.rows;
}

export async function addSongToPlaylist(
    userId: string,
    playlistName: string,
    song: { title: string; author?: string; url: string; duration?: string; thumbnail?: string | null }
): Promise<boolean> {
    const p = await ensureMusicPgTables();
    if (!p) {
        sqliteDb.db.prepare(`
            INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(userId, playlistName, song.title, song.author || 'Bilinmiyor', song.url, song.duration || 'Canlı', song.thumbnail || null, Date.now());
        return true;
    }
    await p.query(
        `INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [userId, playlistName, song.title, song.author || 'Bilinmiyor', song.url, song.duration || 'Canlı', song.thumbnail || null, Date.now()]
    );
    return true;
}

export async function ensurePlaylistSettings(userId: string, playlistName: string): Promise<void> {
    const p = await ensureMusicPgTables();
    if (!p) {
        const now = Date.now();
        sqliteDb.db.prepare(
            `INSERT OR IGNORE INTO user_playlist_settings (user_id, playlist_name, created_at, updated_at) VALUES (?, ?, ?, ?)`
        ).run(userId, playlistName, now, now);
        return;
    }
    const now = Date.now();
    await p.query(
        `INSERT INTO user_playlist_settings (user_id, playlist_name, created_at, updated_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, playlist_name) DO NOTHING`,
        [userId, playlistName, now, now]
    );
}
