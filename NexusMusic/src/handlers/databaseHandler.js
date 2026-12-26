const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class DatabaseHandler {
    constructor() {
        // Singleton kontrolü - eğer instance varsa onu döndür
        if (DatabaseHandler.instance) {
            return DatabaseHandler.instance;
        }

        const dataDir = path.join(__dirname, '../data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        const dbPath = path.join(dataDir, 'bot.db');
        this.db = new Database(dbPath);

        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');

        console.log('📊 Better-SQLite3 veritabanına bağlandı');
        this.init();

        // Instance'ı kaydet
        DatabaseHandler.instance = this;
    }

    // Veritabanı tablolarını ve indexlerini oluşturur
    init() {
        try {
            // 1. Kullanıcı Müzik Playlistleri
            this.db.prepare(`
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

            // Playlist Indexleri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_user_playlists_user_name 
                ON user_playlists (user_id, playlist_name)
            `).run();

            // 2. Kullanıcı Spotify Bağlantıları
            this.db.prepare(`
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

            // 3. Kullanıcı Playlist Özel Ayarları ve Kapak Görselleri
            this.db.prepare(`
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

            // 4. Kullanıcı Playlist Dinlenme İstatistikleri (Dinlenme Süresi & Sayısı)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS user_playlist_stats (
                    user_id TEXT NOT NULL,
                    playlist_name TEXT NOT NULL,
                    total_listen_seconds INTEGER DEFAULT 0,
                    play_count INTEGER DEFAULT 0,
                    last_listened_at INTEGER,
                    PRIMARY KEY (user_id, playlist_name)
                )
            `).run();

            // Spotify sütun migration'ları (eski tablolar için güvenlik)
            try { this.db.prepare("ALTER TABLE user_spotify ADD COLUMN access_token TEXT").run(); } catch (e) {}
            try { this.db.prepare("ALTER TABLE user_spotify ADD COLUMN refresh_token TEXT").run(); } catch (e) {}
            try { this.db.prepare("ALTER TABLE user_spotify ADD COLUMN expires_at INTEGER").run(); } catch (e) {}

            // 5. Sunucu Ayarları (prefix ve temel ayarlar)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS guild_settings (
                    guild_id TEXT PRIMARY KEY,
                    prefix_enabled BOOLEAN DEFAULT 1,
                    prefix_value TEXT DEFAULT '.',
                    member_goal_enabled BOOLEAN DEFAULT 0,
                    member_goal_value INTEGER DEFAULT 100,
                    nickname_fix_enabled BOOLEAN DEFAULT 0,
                    auto_role_enabled BOOLEAN DEFAULT 0,
                    auto_role_id TEXT,
                    suggestion_channel_enabled BOOLEAN DEFAULT 0,
                    suggestion_channel_id TEXT,
                    gallery_channels_enabled BOOLEAN DEFAULT 0,
                    gallery_channel_ids TEXT DEFAULT '[]',
                    banned_channels_enabled BOOLEAN DEFAULT 0,
                    banned_channel_ids TEXT DEFAULT '[]',
                    banned_channel_exempt_roles TEXT DEFAULT '[]',
                    banned_commands_enabled BOOLEAN DEFAULT 0,
                    banned_command_names TEXT DEFAULT '[]',
                    updated_by TEXT,
                    updated_at INTEGER
                )
            `).run();

            console.log('✅ Veritabanı tabloları ve indexler başarıyla hazırlandı.');

        } catch (error) {
            console.error('❌ Tablo oluşturma hatası:', error);
            throw error;
        }
    }

    // ======================= GUILD SETTINGS METODLARI =======================

    /**
     * Sunucu ayarlarını getirir, yoksa varsayılanlarla oluşturur
     */
    getGuildSettings(guildId) {
        try {
            let row = this.db.prepare(`SELECT * FROM guild_settings WHERE guild_id = ?`).get(guildId);
            if (!row) {
                this.db.prepare(`INSERT OR IGNORE INTO guild_settings (guild_id) VALUES (?)`).run(guildId);
                row = this.db.prepare(`SELECT * FROM guild_settings WHERE guild_id = ?`).get(guildId);
            }
            return row;
        } catch (error) {
            console.error(`Guild settings alma hatası: ${error.message}`);
            return {
                guild_id: guildId, prefix_enabled: 1, prefix_value: '.', member_goal_enabled: 0,
                member_goal_value: 100, nickname_fix_enabled: 0, auto_role_enabled: 0, auto_role_id: null,
                suggestion_channel_enabled: 0, suggestion_channel_id: null, gallery_channels_enabled: 0,
                gallery_channel_ids: '[]', banned_channels_enabled: 0, banned_channel_ids: '[]',
                banned_channel_exempt_roles: '[]',
                banned_commands_enabled: 0, banned_command_names: '[]', updated_by: null, updated_at: null
            };
        }
    }

    // ======================= SPOTIFY METODLARI =======================

    /**
     * Kullanıcının bağlı Spotify hesabını getirir
     */
    getUserSpotify(userId) {
        try {
            return this.db.prepare(`SELECT * FROM user_spotify WHERE user_id = ?`).get(userId) || null;
        } catch (error) {
            console.error(`User spotify alma hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Kullanıcının Spotify hesabını kaydeder veya günceller
     */
    setUserSpotify(userId, spotifyData) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO user_spotify 
                (user_id, spotify_username, spotify_url, access_token, refresh_token, expires_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);
            return stmt.run(
                userId,
                spotifyData.spotify_username || 'Spotify Kullanıcısı',
                spotifyData.spotify_url || null,
                spotifyData.access_token || null,
                spotifyData.refresh_token || null,
                spotifyData.expires_at || null,
                Date.now()
            );
        } catch (error) {
            console.error(`User spotify kaydetme hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Kullanıcının bağlı Spotify hesabını siler
     */
    deleteUserSpotify(userId) {
        try {
            return this.db.prepare(`DELETE FROM user_spotify WHERE user_id = ?`).run(userId);
        } catch (error) {
            console.error(`User spotify silme hatası: ${error.message}`);
            return null;
        }
    }

    // ======================= PLAYLIST METODLARI =======================

    /**
     * Kullanıcının playlist isimlerini getirir (Beğenilen Şarkılar her zaman en başta)
     */
    getUserPlaylistNames(userId) {
        try {
            const rows = this.db.prepare(`
                SELECT DISTINCT playlist_name 
                FROM user_playlists 
                WHERE user_id = ? 
                ORDER BY 
                    CASE WHEN playlist_name = 'Beğenilen Şarkılar' THEN 0 
                         WHEN playlist_name = 'Favoriler' THEN 1 
                         ELSE 2 END, 
                    playlist_name ASC
            `).all(userId);
            return rows.map(r => r.playlist_name);
        } catch (error) {
            console.error(`User playlist isimleri alma hatası: ${error.message}`);
            return [];
        }
    }

    /**
     * Belirli bir playlistteki şarkıları getirir
     */
    getPlaylistSongs(userId, playlistName = 'Beğenilen Şarkılar') {
        try {
            return this.db.prepare(`
                SELECT * FROM user_playlists 
                WHERE user_id = ? AND playlist_name = ? 
                ORDER BY id ASC
            `).all(userId, playlistName);
        } catch (error) {
            console.error(`Playlist şarkıları alma hatası: ${error.message}`);
            return [];
        }
    }

    // ======================= BEĞENİLEN ŞARKILAR (LIKED SONGS) =======================

    /**
     * Kullanıcının bir şarkıyı beğenip beğenmediğini kontrol eder
     * @param {string} userId
     * @param {Object|string} trackOrTitle
     * @param {string} [author]
     * @param {string} [url]
     * @returns {boolean}
     */
    isSongLiked(userId, trackOrTitle, author, url) {
        try {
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

            const row = this.db.prepare(`
                SELECT id FROM user_playlists 
                WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar' AND (
                    (title = ? AND (author = ? OR author IS NULL OR author = 'Bilinmiyor')) OR 
                    (url = ? AND url IS NOT NULL AND url != '')
                ) LIMIT 1
            `).get(userId, songTitle, songAuthor, songUrl);
            return !!row;
        } catch (error) {
            console.error(`isSongLiked hatası: ${error.message}`);
            return false;
        }
    }

    /**
     * Şarkıyı Beğenilen Şarkılar listesine ekler veya çıkarır (Toggle)
     * @returns {{ liked: boolean, count: number }}
     */
    toggleLikeSong(userId, track) {
        try {
            const title = track.title || 'Bilinmeyen Şarkı';
            const author = track.author || 'Bilinmiyor';
            const url = track.url || track.query || title;
            const duration = track.duration || 'Canlı';
            const thumbnail = track.thumbnail || null;

            const existing = this.db.prepare(`
                SELECT id FROM user_playlists 
                WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar' AND (
                    (title = ? AND (author = ? OR author IS NULL OR author = 'Bilinmiyor')) OR 
                    (url = ? AND url IS NOT NULL AND url != '')
                ) LIMIT 1
            `).get(userId, title, author, url);

            if (existing) {
                // Beğeniyi kaldır
                this.db.prepare(`DELETE FROM user_playlists WHERE id = ?`).run(existing.id);
                const count = this.db.prepare(`
                    SELECT COUNT(*) as c FROM user_playlists WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar'
                `).get(userId)?.c || 0;
                return { liked: false, count };
            } else {
                // Beğenilere ekle
                this.db.prepare(`
                    INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                    VALUES (?, 'Beğenilen Şarkılar', ?, ?, ?, ?, ?, ?)
                `).run(userId, title, author, url, duration, thumbnail, Date.now());

                const count = this.db.prepare(`
                    SELECT COUNT(*) as c FROM user_playlists WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar'
                `).get(userId)?.c || 0;
                return { liked: true, count };
            }
        } catch (error) {
            console.error(`toggleLikeSong hatası: ${error.message}`);
            return { liked: false, count: 0, error: error.message };
        }
    }

    /**
     * Kullanıcının Beğenilen Şarkılarını getirir
     */
    getLikedSongs(userId) {
        return this.getPlaylistSongs(userId, 'Beğenilen Şarkılar');
    }

    // ======================= PLAYLIST DİNLENME İSTATİSTİKLERİ =======================

    /**
     * Bir playlistin dinlenme süresini saniye olarak artırır
     */
    addPlaylistListenTime(userId, playlistName, seconds) {
        if (!userId || !playlistName || !seconds || seconds <= 0) return;
        try {
            const now = Date.now();
            const sec = Math.floor(seconds);
            this.db.prepare(`
                INSERT INTO user_playlist_stats (user_id, playlist_name, total_listen_seconds, play_count, last_listened_at)
                VALUES (?, ?, ?, 0, ?)
                ON CONFLICT(user_id, playlist_name) DO UPDATE SET
                    total_listen_seconds = total_listen_seconds + excluded.total_listen_seconds,
                    last_listened_at = excluded.last_listened_at
            `).run(userId, playlistName, sec, now);
        } catch (error) {
            console.error(`addPlaylistListenTime hatası: ${error.message}`);
        }
    }

    /**
     * Bir playlistin oynatılma sayısını 1 artırır
     */
    incrementPlaylistPlayCount(userId, playlistName) {
        if (!userId || !playlistName) return;
        try {
            const now = Date.now();
            this.db.prepare(`
                INSERT INTO user_playlist_stats (user_id, playlist_name, total_listen_seconds, play_count, last_listened_at)
                VALUES (?, ?, 0, 1, ?)
                ON CONFLICT(user_id, playlist_name) DO UPDATE SET
                    play_count = play_count + 1,
                    last_listened_at = excluded.last_listened_at
            `).run(userId, playlistName, now);
        } catch (error) {
            console.error(`incrementPlaylistPlayCount hatası: ${error.message}`);
        }
    }

    /**
     * Belirli bir playlistin dinlenme istatistiğini döndürür
     */
    getPlaylistStats(userId, playlistName) {
        try {
            const row = this.db.prepare(`
                SELECT total_listen_seconds, play_count, last_listened_at 
                FROM user_playlist_stats 
                WHERE user_id = ? AND playlist_name = ?
            `).get(userId, playlistName);

            const totalSec = row?.total_listen_seconds || 0;
            const playCount = row?.play_count || 0;
            const lastListenedAt = row?.last_listened_at || null;

            return {
                totalSeconds: totalSec,
                totalMinutes: Math.floor(totalSec / 60),
                formattedTime: this.formatListenTime(totalSec),
                playCount,
                lastListenedAt
            };
        } catch (error) {
            console.error(`getPlaylistStats hatası: ${error.message}`);
            return {
                totalSeconds: 0,
                totalMinutes: 0,
                formattedTime: '0 dakika',
                playCount: 0,
                lastListenedAt: null
            };
        }
    }

    /**
     * Kullanıcının tüm playlist istatistiklerini getirir
     */
    getAllUserPlaylistStats(userId) {
        try {
            const rows = this.db.prepare(`
                SELECT playlist_name, total_listen_seconds, play_count, last_listened_at 
                FROM user_playlist_stats 
                WHERE user_id = ?
            `).all(userId);

            const statsMap = new Map();
            for (const r of rows) {
                statsMap.set(r.playlist_name, {
                    totalSeconds: r.total_listen_seconds || 0,
                    totalMinutes: Math.floor((r.total_listen_seconds || 0) / 60),
                    formattedTime: this.formatListenTime(r.total_listen_seconds || 0),
                    playCount: r.play_count || 0,
                    lastListenedAt: r.last_listened_at || null
                });
            }
            return statsMap;
        } catch (error) {
            console.error(`getAllUserPlaylistStats hatası: ${error.message}`);
            return new Map();
        }
    }

    /**
     * Dinlenme saniyesini Türkçe anlaşılır metne dönüştürür
     * Örn: "45 dakika", "2 saat 15 dakika", "1 dakikadan az"
     */
    formatListenTime(seconds) {
        if (!seconds || seconds <= 0) return '0 dakika';
        const totalMinutes = Math.floor(seconds / 60);
        if (totalMinutes === 0) {
            return `${seconds} saniye`;
        }
        const hours = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;

        if (hours > 0) {
            if (mins > 0) {
                return `${hours} saat ${mins} dakika`;
            }
            return `${hours} saat`;
        }
        return `${totalMinutes} dakika`;
    }
}

module.exports = new DatabaseHandler();

