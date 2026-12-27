import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

let db = null;

export function getDatabase() {
  if (db) return db;

  const dbPath = process.env.BOT_DB_PATH || path.join(process.cwd(), '../src/data/bot.db');
  const dir = path.dirname(dbPath);

  if (!fs.existsSync(dir)) {
    console.warn(`[DB] Directory ${dir} does not exist. The bot should run first to create the DB.`);
    // We shouldn't create it here because the bot is the main owner, 
    // but we can create it if strictly needed for dashboard standalone dev.
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(dbPath, { 
    // verbose: console.log 
  });

  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  return db;
}

let ticketsDb = null;

export function getTicketsDatabase() {
  if (ticketsDb) return ticketsDb;

  const ticketsDbPath = path.join(process.cwd(), '../src/data/tickets.db');
  const dir = path.dirname(ticketsDbPath);

  if (!fs.existsSync(dir)) {
    console.warn(`[DB] Directory ${dir} does not exist. The bot should run first to create the DB.`);
    fs.mkdirSync(dir, { recursive: true });
  }

  // If the file doesn't exist, we just create an empty connection
  // The bot will initialize the tables later if it's not run yet.
  ticketsDb = new Database(ticketsDbPath);

  ticketsDb.pragma('journal_mode = WAL');
  ticketsDb.pragma('synchronous = NORMAL');
  ticketsDb.pragma('foreign_keys = ON');
  ticketsDb.pragma('busy_timeout = 5000');

  return ticketsDb;
}

let giveawaysDb = null;

export function getGiveawaysDatabase() {
  if (giveawaysDb) return giveawaysDb;

  const giveawaysDbPath = path.join(process.cwd(), '../src/data/giveaways.db');
  const dir = path.dirname(giveawaysDbPath);

  if (!fs.existsSync(dir)) {
    console.warn(`[DB] Directory ${dir} does not exist. The bot should run first to create the DB.`);
    fs.mkdirSync(dir, { recursive: true });
  }

  giveawaysDb = new Database(giveawaysDbPath);

  giveawaysDb.pragma('journal_mode = WAL');
  giveawaysDb.pragma('synchronous = NORMAL');
  giveawaysDb.pragma('foreign_keys = ON');
  giveawaysDb.pragma('busy_timeout = 5000');

  return giveawaysDb;
}

let musicDb = null;

export function getMusicDatabase() {
  if (musicDb) return musicDb;

  const musicDbPath = process.env.MUSIC_DB_PATH || path.join(process.cwd(), '../NexusMusic/src/data/bot.db');
  const dir = path.dirname(musicDbPath);

  if (!fs.existsSync(dir)) {
    console.warn(`[MusicDB] Directory ${dir} does not exist. NexusMusic bot should run first to create the DB.`);
    fs.mkdirSync(dir, { recursive: true });
  }

  musicDb = new Database(musicDbPath);

  musicDb.pragma('journal_mode = WAL');
  musicDb.pragma('synchronous = NORMAL');
  musicDb.pragma('foreign_keys = ON');
  musicDb.pragma('busy_timeout = 5000');

  // Tabloları oluştur (eğer yoksa)
  musicDb.prepare(`
    CREATE TABLE IF NOT EXISTS user_playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      playlist_name TEXT NOT NULL DEFAULT 'Favoriler',
      title TEXT NOT NULL,
      author TEXT,
      url TEXT NOT NULL,
      duration TEXT,
      thumbnail TEXT,
      created_at INTEGER
    )
  `).run();

  musicDb.prepare(`
    CREATE INDEX IF NOT EXISTS idx_user_playlists_user_name 
    ON user_playlists (user_id, playlist_name)
  `).run();

  musicDb.prepare(`
    CREATE TABLE IF NOT EXISTS user_spotify (
      user_id TEXT PRIMARY KEY,
      spotify_username TEXT NOT NULL,
      spotify_url TEXT,
      access_token TEXT,
      refresh_token TEXT,
      expires_at INTEGER,
      updated_at INTEGER
    )
  `).run();

  musicDb.prepare(`
    CREATE TABLE IF NOT EXISTS user_playlist_settings (
      user_id TEXT NOT NULL,
      playlist_name TEXT NOT NULL,
      cover_url TEXT,
      description TEXT,
      created_at INTEGER,
      updated_at INTEGER,
      PRIMARY KEY (user_id, playlist_name)
    )
  `).run();

  musicDb.prepare(`
    CREATE TABLE IF NOT EXISTS user_followed_artists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      artist_name TEXT NOT NULL,
      avatar_url TEXT,
      created_at INTEGER,
      UNIQUE(user_id, artist_name)
    )
  `).run();

  musicDb.prepare(`
    CREATE INDEX IF NOT EXISTS idx_user_followed_artists 
    ON user_followed_artists (user_id)
  `).run();

  musicDb.prepare(`
    CREATE TABLE IF NOT EXISTS stream_cache (
      target_url TEXT PRIMARY KEY,
      direct_url TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    )
  `).run();

  return musicDb;
}
