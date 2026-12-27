import Database = require('better-sqlite3');
import path = require('path');
import fs = require('fs');

class HungerGamesHandler {
    static instance: HungerGamesHandler;
    db!: any;
    constructor() {
        if (HungerGamesHandler.instance) {
            return HungerGamesHandler.instance;
        }

        const localDataDir = path.join(__dirname, '../data');
        const dataDir = fs.existsSync(localDataDir) ? localDataDir : path.join(process.cwd(), 'src', 'data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        const dbPath = path.join(dataDir, 'hungerGames.db');
        this.db = new Database(dbPath);

        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');
        this.db.pragma('foreign_keys = ON');

        console.log('🏹 Hunger Games veritabanına bağlandı');
        this.init();

        HungerGamesHandler.instance = this;
    }

    init() {
        try {
            // Ana oyun tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS hg_games (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    channel_id TEXT NOT NULL,
                    message_id TEXT,
                    host_id TEXT NOT NULL,
                    status TEXT DEFAULT 'waiting',
                    current_round INTEGER DEFAULT 0,
                    current_phase TEXT DEFAULT 'day',
                    winner_id TEXT,
                    winner_reward INTEGER DEFAULT 0,
                    player_count INTEGER DEFAULT 0,
                    kill_count INTEGER DEFAULT 0,
                    join_duration INTEGER DEFAULT 60,
                    start_time INTEGER,
                    end_time INTEGER,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // Takım tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS hg_teams (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    game_id INTEGER NOT NULL,
                    team_number INTEGER NOT NULL,
                    alive BOOLEAN DEFAULT true,
                    FOREIGN KEY (game_id) REFERENCES hg_games(id) ON DELETE CASCADE,
                    UNIQUE(game_id, team_number)
                )
            `).run();

            // Oyuncu tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS hg_players (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    game_id INTEGER NOT NULL,
                    user_id TEXT NOT NULL,
                    username TEXT NOT NULL,
                    team_id INTEGER,
                    alive BOOLEAN DEFAULT true,
                    kills INTEGER DEFAULT 0,
                    death_round INTEGER,
                    death_phase TEXT,
                    death_event TEXT,
                    killed_by TEXT,
                    placement INTEGER,
                    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (game_id) REFERENCES hg_games(id) ON DELETE CASCADE,
                    FOREIGN KEY (team_id) REFERENCES hg_teams(id) ON DELETE SET NULL,
                    UNIQUE(game_id, user_id)
                )
            `).run();

            // Oyun olay kayıtları
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS hg_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    game_id INTEGER NOT NULL,
                    round INTEGER NOT NULL,
                    phase TEXT NOT NULL,
                    event_text TEXT NOT NULL,
                    event_type TEXT DEFAULT 'normal',
                    involved_players TEXT,
                    deaths TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (game_id) REFERENCES hg_games(id) ON DELETE CASCADE
                )
            `).run();

            // Ömür boyu istatistik tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS hg_stats (
                    user_id TEXT NOT NULL,
                    guild_id TEXT NOT NULL,
                    games_played INTEGER DEFAULT 0,
                    wins INTEGER DEFAULT 0,
                    kills INTEGER DEFAULT 0,
                    deaths INTEGER DEFAULT 0,
                    total_earnings INTEGER DEFAULT 0,
                    best_placement INTEGER DEFAULT 0,
                    current_win_streak INTEGER DEFAULT 0,
                    max_win_streak INTEGER DEFAULT 0,
                    last_played INTEGER,
                    PRIMARY KEY (user_id, guild_id)
                )
            `).run();

            // Migration: Mevcut tablolara yeni sütunları ekle
            try { this.db.prepare(`ALTER TABLE hg_players ADD COLUMN team_id INTEGER REFERENCES hg_teams(id) ON DELETE SET NULL`).run(); } catch (e) { /* zaten var */ }

            // Index'ler
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_games_guild ON hg_games (guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_games_status ON hg_games (status)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_games_channel ON hg_games (channel_id, status)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_players_game ON hg_players (game_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_players_user ON hg_players (user_id, game_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_players_alive ON hg_players (game_id, alive)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_players_team ON hg_players (team_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_teams_game ON hg_teams (game_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_events_game ON hg_events (game_id, round)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_stats_user ON hg_stats (user_id, guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_stats_wins ON hg_stats (guild_id, wins DESC)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_hg_stats_kills ON hg_stats (guild_id, kills DESC)`).run();

            console.log('✅ Hunger Games tabloları ve indexler oluşturuldu.');
        } catch (error) {
            console.error('❌ Hunger Games tablo oluşturma hatası:', error);
            throw error;
        }
    }

    // ═══════════════════════════════════════════
    // OYUN METODLARI
    // ═══════════════════════════════════════════

    createGame(guildId: any, channelId: any, hostId: any, joinDuration = 60) {
        const stmt = this.db.prepare(`
            INSERT INTO hg_games (guild_id, channel_id, host_id, join_duration, start_time)
            VALUES (?, ?, ?, ?, ?)
        `);
        const result = stmt.run(guildId, channelId, hostId, joinDuration, Date.now());
        return result.lastInsertRowid;
    }

    setMessageId(gameId: any, messageId: any) {
        this.db.prepare(`UPDATE hg_games SET message_id = ? WHERE id = ?`).run(messageId, gameId);
    }

    getGame(gameId: any) {
        return this.db.prepare(`SELECT * FROM hg_games WHERE id = ?`).get(gameId) || null;
    }

    getActiveGame(channelId: any) {
        return this.db.prepare(`
            SELECT * FROM hg_games 
            WHERE channel_id = ? AND status IN ('waiting', 'running') 
            ORDER BY id DESC LIMIT 1
        `).get(channelId) || null;
    }

    getActiveGameByGuild(guildId: any) {
        return this.db.prepare(`
            SELECT * FROM hg_games 
            WHERE guild_id = ? AND status IN ('waiting', 'running') 
            ORDER BY id DESC LIMIT 1
        `).get(guildId) || null;
    }

    updateGameStatus(gameId: any, status: any) {
        this.db.prepare(`UPDATE hg_games SET status = ? WHERE id = ?`).run(status, gameId);
    }

    updateGameRound(gameId: any, round: any, phase: any) {
        this.db.prepare(`UPDATE hg_games SET current_round = ?, current_phase = ? WHERE id = ?`).run(round, phase, gameId);
    }

    endGame(gameId: any, winnerId: any, winnerReward: any, killCount: any) {
        this.db.prepare(`
            UPDATE hg_games 
            SET status = 'ended', winner_id = ?, winner_reward = ?, kill_count = ?, end_time = ?
            WHERE id = ?
        `).run(winnerId, winnerReward, killCount, Date.now(), gameId);
    }

    cancelGame(gameId: any) {
        this.db.prepare(`UPDATE hg_games SET status = 'cancelled', end_time = ? WHERE id = ?`).run(Date.now(), gameId);
    }

    setPlayerCount(gameId: any, count: any) {
        this.db.prepare(`UPDATE hg_games SET player_count = ? WHERE id = ?`).run(count, gameId);
    }

    getRecentGames(guildId: any, limit = 10) {
        return this.db.prepare(`
            SELECT * FROM hg_games 
            WHERE guild_id = ? AND status = 'ended' 
            ORDER BY end_time DESC LIMIT ?
        `).all(guildId, limit);
    }

    // ═══════════════════════════════════════════
    // OYUNCU METODLARI
    // ═══════════════════════════════════════════

    addPlayer(gameId: any, userId: any, username: any) {
        try {
            this.db.prepare(`
                INSERT INTO hg_players (game_id, user_id, username) VALUES (?, ?, ?)
            `).run(gameId, userId, username);
            return true;
        } catch (e) { return false; }
    }

    removePlayer(gameId: any, userId: any) {
        return this.db.prepare(`DELETE FROM hg_players WHERE game_id = ? AND user_id = ?`).run(gameId, userId).changes > 0;
    }

    hasJoined(gameId: any, userId: any) {
        return !!this.db.prepare(`SELECT id FROM hg_players WHERE game_id = ? AND user_id = ?`).get(gameId, userId);
    }

    getPlayers(gameId: any) {
        return this.db.prepare(`SELECT * FROM hg_players WHERE game_id = ? ORDER BY joined_at ASC`).all(gameId);
    }

    getAlivePlayers(gameId: any) {
        return this.db.prepare(`SELECT * FROM hg_players WHERE game_id = ? AND alive = true`).all(gameId);
    }

    getPlayerCount(gameId: any) {
        return this.db.prepare(`SELECT COUNT(*) as count FROM hg_players WHERE game_id = ?`).get(gameId).count;
    }

    getAliveCount(gameId: any) {
        return this.db.prepare(`SELECT COUNT(*) as count FROM hg_players WHERE game_id = ? AND alive = true`).get(gameId).count;
    }

    killPlayer(gameId: any, userId: any, round: any, phase: any, deathEvent: any, killedBy = null) {
        const aliveCount = this.getAliveCount(gameId);
        this.db.prepare(`
            UPDATE hg_players 
            SET alive = false, death_round = ?, death_phase = ?, death_event = ?, killed_by = ?, placement = ?
            WHERE game_id = ? AND user_id = ?
        `).run(round, phase, deathEvent, killedBy, aliveCount, gameId, userId);
    }

    addKill(gameId: any, userId: any) {
        this.db.prepare(`UPDATE hg_players SET kills = kills + 1 WHERE game_id = ? AND user_id = ?`).run(gameId, userId);
    }

    setWinnerPlacement(gameId: any, userId: any) {
        this.db.prepare(`UPDATE hg_players SET placement = 1 WHERE game_id = ? AND user_id = ?`).run(gameId, userId);
    }

    getDeadPlayers(gameId: any, round = null, phase = null) {
        if (round !== null && phase !== null) {
            return this.db.prepare(`
                SELECT * FROM hg_players 
                WHERE game_id = ? AND alive = false AND death_round = ? AND death_phase = ?
            `).all(gameId, round, phase);
        }
        return this.db.prepare(`SELECT * FROM hg_players WHERE game_id = ? AND alive = false ORDER BY placement DESC`).all(gameId);
    }

    getPlayerGameStats(gameId: any, userId: any) {
        return this.db.prepare(`SELECT * FROM hg_players WHERE game_id = ? AND user_id = ?`).get(gameId, userId) || null;
    }

    // ═══════════════════════════════════════════
    // TAKIM METODLARI
    // ═══════════════════════════════════════════

    createTeam(gameId: any, teamNumber: any) {
        const stmt = this.db.prepare(`INSERT INTO hg_teams (game_id, team_number) VALUES (?, ?)`);
        const result = stmt.run(gameId, teamNumber);
        return result.lastInsertRowid;
    }

    setPlayerTeam(gameId: any, userId: any, teamId: any) {
        this.db.prepare(`UPDATE hg_players SET team_id = ? WHERE game_id = ? AND user_id = ?`).run(teamId, gameId, userId);
    }

    getTeams(gameId: any) {
        return this.db.prepare(`SELECT * FROM hg_teams WHERE game_id = ? ORDER BY team_number ASC`).all(gameId);
    }

    getTeamPlayers(teamId: any) {
        return this.db.prepare(`SELECT * FROM hg_players WHERE team_id = ?`).all(teamId);
    }

    getTeamAlivePlayers(teamId: any) {
        return this.db.prepare(`SELECT * FROM hg_players WHERE team_id = ? AND alive = true`).all(teamId);
    }

    getAliveTeams(gameId: any) {
        return this.db.prepare(`
            SELECT DISTINCT t.* FROM hg_teams t
            INNER JOIN hg_players p ON p.team_id = t.id
            WHERE t.game_id = ? AND p.alive = true
            GROUP BY t.id
        `).all(gameId);
    }

    getAliveTeamCount(gameId: any) {
        const result = this.db.prepare(`
            SELECT COUNT(DISTINCT t.id) as count FROM hg_teams t
            INNER JOIN hg_players p ON p.team_id = t.id
            WHERE t.game_id = ? AND p.alive = true
        `).get(gameId);
        return result?.count || 0;
    }

    getPlayerTeammate(gameId: any, userId: any) {
        const player = this.db.prepare(`SELECT team_id FROM hg_players WHERE game_id = ? AND user_id = ?`).get(gameId, userId);
        if (!player || !player.team_id) return null;
        return this.db.prepare(`SELECT * FROM hg_players WHERE team_id = ? AND user_id != ?`).get(player.team_id, userId) || null;
    }

    getPlayerTeamId(gameId: any, userId: any) {
        const player = this.db.prepare(`SELECT team_id FROM hg_players WHERE game_id = ? AND user_id = ?`).get(gameId, userId);
        return player?.team_id || null;
    }

    // ═══════════════════════════════════════════
    // OLAY KAYDI METODLARI
    // ═══════════════════════════════════════════

    logEvent(gameId: any, round: any, phase: any, eventText: any, eventType = 'normal', involvedPlayers = [], deaths = []) {
        this.db.prepare(`
            INSERT INTO hg_events (game_id, round, phase, event_text, event_type, involved_players, deaths)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(gameId, round, phase, eventText, eventType, JSON.stringify(involvedPlayers), JSON.stringify(deaths));
    }

    getGameEvents(gameId: any, round = null, phase = null) {
        if (round !== null && phase !== null) {
            return this.db.prepare(`SELECT * FROM hg_events WHERE game_id = ? AND round = ? AND phase = ?`).all(gameId, round, phase);
        }
        if (round !== null) {
            return this.db.prepare(`SELECT * FROM hg_events WHERE game_id = ? AND round = ?`).all(gameId, round);
        }
        return this.db.prepare(`SELECT * FROM hg_events WHERE game_id = ? ORDER BY id ASC`).all(gameId);
    }

    // ═══════════════════════════════════════════
    // İSTATİSTİK METODLARI
    // ═══════════════════════════════════════════

    getStats(userId: any, guildId: any) {
        return this.db.prepare(`SELECT * FROM hg_stats WHERE user_id = ? AND guild_id = ?`).get(userId, guildId) || null;
    }

    ensureStats(userId: any, guildId: any) {
        this.db.prepare(`
            INSERT OR IGNORE INTO hg_stats (user_id, guild_id) VALUES (?, ?)
        `).run(userId, guildId);
    }

    incrementGamesPlayed(userId: any, guildId: any) {
        this.ensureStats(userId, guildId);
        this.db.prepare(`
            UPDATE hg_stats SET games_played = games_played + 1, last_played = ? WHERE user_id = ? AND guild_id = ?
        `).run(Date.now(), userId, guildId);
    }

    incrementWins(userId: any, guildId: any) {
        this.ensureStats(userId, guildId);
        this.db.prepare(`
            UPDATE hg_stats 
            SET wins = wins + 1, current_win_streak = current_win_streak + 1,
                max_win_streak = MAX(max_win_streak, current_win_streak + 1)
            WHERE user_id = ? AND guild_id = ?
        `).run(userId, guildId);
    }

    incrementKills(userId: any, guildId: any, count = 1) {
        this.ensureStats(userId, guildId);
        this.db.prepare(`
            UPDATE hg_stats SET kills = kills + ? WHERE user_id = ? AND guild_id = ?
        `).run(count, userId, guildId);
    }

    incrementDeaths(userId: any, guildId: any) {
        this.ensureStats(userId, guildId);
        this.db.prepare(`
            UPDATE hg_stats SET deaths = deaths + 1, current_win_streak = 0 WHERE user_id = ? AND guild_id = ?
        `).run(userId, guildId);
    }

    addEarnings(userId: any, guildId: any, amount: any) {
        this.ensureStats(userId, guildId);
        this.db.prepare(`
            UPDATE hg_stats SET total_earnings = total_earnings + ? WHERE user_id = ? AND guild_id = ?
        `).run(amount, userId, guildId);
    }

    updateBestPlacement(userId: any, guildId: any, placement: any) {
        this.ensureStats(userId, guildId);
        const current = this.getStats(userId, guildId);
        if (!current.best_placement || placement < current.best_placement) {
            this.db.prepare(`
                UPDATE hg_stats SET best_placement = ? WHERE user_id = ? AND guild_id = ?
            `).run(placement, userId, guildId);
        }
    }

    getLeaderboard(guildId: any, sortBy = 'wins', limit = 10) {
        const validSorts = ['wins', 'kills', 'games_played', 'total_earnings'];
        const sort = validSorts.includes(sortBy) ? sortBy : 'wins';
        return this.db.prepare(`
            SELECT * FROM hg_stats WHERE guild_id = ? AND games_played > 0 ORDER BY ${sort} DESC LIMIT ?
        `).all(guildId, limit);
    }

    getGlobalStats(guildId: any) {
        const result = this.db.prepare(`
            SELECT 
                COUNT(*) as total_games,
                SUM(kill_count) as total_kills,
                SUM(player_count) as total_participants
            FROM hg_games WHERE guild_id = ? AND status = 'ended'
        `).get(guildId);
        return result || { total_games: 0, total_kills: 0, total_participants: 0 };
    }
}

export = new HungerGamesHandler();
