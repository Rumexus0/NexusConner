import Database = require('better-sqlite3');
import path = require('path');
import fs = require('fs');

class GiveawayHandler {
    static instance: GiveawayHandler;
    db!: any;
    constructor() {
        if (GiveawayHandler.instance) {
            return GiveawayHandler.instance;
        }

        const localDataDir = path.join(__dirname, '../data');
        const dataDir = fs.existsSync(localDataDir) ? localDataDir : path.join(process.cwd(), 'src', 'data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        const dbPath = path.join(dataDir, 'giveaways.db');
        this.db = new Database(dbPath);

        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');
        this.db.pragma('foreign_keys = ON');

        console.log('🎉 Giveaway veritabanına bağlandı');
        this.init();

        GiveawayHandler.instance = this;
    }

    init() {
        try {
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS giveaways (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    channel_id TEXT NOT NULL,
                    message_id TEXT,
                    host_id TEXT NOT NULL,
                    prize TEXT NOT NULL,
                    description TEXT,
                    winner_count INTEGER DEFAULT 1,
                    start_time INTEGER NOT NULL,
                    end_time INTEGER NOT NULL,
                    ended BOOLEAN DEFAULT false,
                    cancelled BOOLEAN DEFAULT false,
                    winners TEXT,
                    required_role_id TEXT,
                    required_server_age_days INTEGER DEFAULT 0,
                    required_account_age_days INTEGER DEFAULT 0,
                    bonus_role_id TEXT,
                    bonus_entries INTEGER DEFAULT 1,
                    bypass_role_id TEXT,
                    winners_role_id TEXT,
                    winners_dm_message TEXT,
                    create_message TEXT,
                    color TEXT DEFAULT '#2B2D31',
                    end_color TEXT DEFAULT '#2B2D31',
                    image_url TEXT,
                    thumbnail_url TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS giveaway_entries (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    giveaway_id INTEGER NOT NULL,
                    user_id TEXT NOT NULL,
                    entries INTEGER DEFAULT 1,
                    entered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (giveaway_id) REFERENCES giveaways(id) ON DELETE CASCADE,
                    UNIQUE(giveaway_id, user_id)
                )
            `).run();

            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_giveaways_guild ON giveaways (guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_giveaways_active ON giveaways (ended, end_time)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_giveaways_message ON giveaways (message_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_entries_giveaway ON giveaway_entries (giveaway_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_entries_user ON giveaway_entries (user_id, giveaway_id)`).run();

            // Migration — eski tabloya yeni sütunlar ekle
            const cols = this.db.prepare("PRAGMA table_info(giveaways)").all().map((c: any) => c.name);
            const newCols = {
                bypass_role_id: "TEXT",
                winners_role_id: "TEXT",
                winners_dm_message: "TEXT",
                create_message: "TEXT",
                end_color: "TEXT DEFAULT '#2B2D31'",
                thumbnail_url: "TEXT"
            };
            for (const [col, type] of Object.entries(newCols)) {
                if (!cols.includes(col)) {
                    this.db.prepare(`ALTER TABLE giveaways ADD COLUMN ${col} ${type}`).run();
                }
            }

            console.log('✅ Giveaway tabloları ve indexler oluşturuldu.');
        } catch (error) {
            console.error('❌ Giveaway tablo oluşturma hatası:', error);
            throw error;
        }
    }

    createGiveaway(guildId: any, channelId: any, hostId: any, prize: any, endTime: any, options: any = {}) {
        const stmt = this.db.prepare(`
            INSERT INTO giveaways 
            (guild_id, channel_id, host_id, prize, description, winner_count, start_time, end_time,
             required_role_id, required_server_age_days, required_account_age_days,
             bonus_role_id, bonus_entries, bypass_role_id, winners_role_id, winners_dm_message,
             create_message, color, end_color, image_url, thumbnail_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const result = stmt.run(
            guildId, channelId, hostId, prize,
            options.description || null,
            options.winnerCount || 1,
            Date.now(), endTime,
            options.requiredRoleId || null,
            0,
            0,
            options.bonusRoleId || null,
            options.bonusEntries || 1,
            options.bypassRoleId || null,
            options.winnersRoleId || null,
            options.winnersDmMessage || null,
            options.createMessage || null,
            options.color || '#2B2D31',
            options.endColor || '#2B2D31',
            options.imageUrl || null,
            options.thumbnailUrl || null
        );
        return result.lastInsertRowid;
    }

    setMessageId(giveawayId: any, messageId: any) {
        this.db.prepare(`UPDATE giveaways SET message_id = ? WHERE id = ?`).run(messageId, giveawayId);
    }

    getGiveaway(giveawayId: any) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE id = ?`).get(giveawayId) || null;
    }

    updateGiveaway(giveawayId: any, updates: any) {
        const keys = Object.keys(updates);
        if (keys.length === 0) return;
        
        const setClauses = keys.map(k => `${k} = ?`).join(', ');
        const values = keys.map(k => updates[k]);
        values.push(giveawayId);
        
        this.db.prepare(`UPDATE giveaways SET ${setClauses} WHERE id = ?`).run(...values);
    }

    getGiveawayByMessage(messageId: any) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE message_id = ?`).get(messageId) || null;
    }

    getActiveGiveaways(guildId: any) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE guild_id = ? AND ended = false AND cancelled = false ORDER BY end_time ASC`).all(guildId);
    }

    getAllActiveGiveaways() {
        return this.db.prepare(`SELECT * FROM giveaways WHERE ended = false AND cancelled = false ORDER BY end_time ASC`).all();
    }

    getEndedGiveaways(guildId: any, limit = 10) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE guild_id = ? AND ended = true ORDER BY end_time DESC LIMIT ?`).all(guildId, limit);
    }

    endGiveaway(giveawayId: any, winners: any) {
        this.db.prepare(`UPDATE giveaways SET ended = true, winners = ? WHERE id = ?`).run(JSON.stringify(winners), giveawayId);
    }

    cancelGiveaway(giveawayId: any) {
        this.db.prepare(`UPDATE giveaways SET cancelled = true, ended = true WHERE id = ?`).run(giveawayId);
    }

    updateWinners(giveawayId: any, winners: any) {
        this.db.prepare(`UPDATE giveaways SET winners = ? WHERE id = ?`).run(JSON.stringify(winners), giveawayId);
    }

    deleteGiveaway(giveawayId: any) {
        this.db.prepare(`DELETE FROM giveaways WHERE id = ?`).run(giveawayId);
    }

    addEntry(giveawayId: any, userId: any, entries = 1) {
        try {
            this.db.prepare(`INSERT INTO giveaway_entries (giveaway_id, user_id, entries) VALUES (?, ?, ?)`).run(giveawayId, userId, entries);
            return true;
        } catch (e) { return false; }
    }

    removeEntry(giveawayId: any, userId: any) {
        return this.db.prepare(`DELETE FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?`).run(giveawayId, userId).changes > 0;
    }

    hasEntered(giveawayId: any, userId: any) {
        return !!this.db.prepare(`SELECT id FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?`).get(giveawayId, userId);
    }

    getEntryCount(giveawayId: any) {
        return this.db.prepare(`SELECT COUNT(*) as count FROM giveaway_entries WHERE giveaway_id = ?`).get(giveawayId).count;
    }

    getEntries(giveawayId: any) {
        return this.db.prepare(`SELECT * FROM giveaway_entries WHERE giveaway_id = ?`).all(giveawayId);
    }

    selectWinners(giveawayId: any, count: any) {
        const entries = this.db.prepare(`SELECT user_id, entries FROM giveaway_entries WHERE giveaway_id = ?`).all(giveawayId);
        if (entries.length === 0) return [];

        const pool = [];
        for (const entry of entries) {
            for (let i = 0; i < entry.entries; i++) pool.push(entry.user_id);
        }

        const winners = [];
        const maxWinners = Math.min(count, [...new Set(pool)].length);
        const shuffled = pool.sort(() => Math.random() - 0.5);
        const selected = new Set();

        for (const userId of shuffled) {
            if (selected.size >= maxWinners) break;
            if (!selected.has(userId)) { selected.add(userId); winners.push(userId); }
        }
        return winners;
    }

    getStats(guildId: any) {
        const total = this.db.prepare(`SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ?`).get(guildId).c;
        const active = this.db.prepare(`SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND ended = false AND cancelled = false`).get(guildId).c;
        const ended = this.db.prepare(`SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND ended = true AND cancelled = false`).get(guildId).c;
        const totalEntries = this.db.prepare(`SELECT COUNT(*) as c FROM giveaway_entries ge JOIN giveaways g ON ge.giveaway_id = g.id WHERE g.guild_id = ?`).get(guildId).c;
        return { total, active, ended, totalEntries };
    }
}

export = new GiveawayHandler();
