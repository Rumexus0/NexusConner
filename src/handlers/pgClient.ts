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
        console.error('❌ [PG] Beklenmeyen pool hatası:', err.message);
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

export async function initPgCoreTables(): Promise<boolean> {
    if (!isPgEnabled()) return false;
    if (initPromise) return initPromise;

    initPromise = (async () => {
        const p = getPgPool();
        if (!p) return false;
        try {
            await p.query(`
                CREATE TABLE IF NOT EXISTS economy (
                    user_id TEXT PRIMARY KEY,
                    balance BIGINT NOT NULL DEFAULT 0,
                    last_daily BIGINT NOT NULL DEFAULT 0,
                    daily_streak INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS afk_users (
                    id TEXT PRIMARY KEY,
                    reason TEXT NOT NULL,
                    time BIGINT NOT NULL,
                    original_nickname TEXT,
                    nickname_changed INTEGER NOT NULL DEFAULT 0,
                    user_id TEXT NOT NULL,
                    guild_id TEXT NOT NULL,
                    username TEXT
                );

                CREATE TABLE IF NOT EXISTS blackjack_games (
                    user_id TEXT PRIMARY KEY,
                    deck TEXT NOT NULL,
                    player_hand TEXT NOT NULL,
                    dealer_hand TEXT NOT NULL,
                    bet_amount BIGINT NOT NULL,
                    updated_at BIGINT NOT NULL
                );
            `);

            const econCount = await p.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM economy');
            const afkCount = await p.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM afk_users');
            console.log(
                `✅ [PG_CHECK] connected=true economy_rows=${econCount.rows[0]?.count ?? 0} afk_rows=${afkCount.rows[0]?.count ?? 0}`
            );
            return true;
        } catch (err: any) {
            console.error('❌ [PG_CHECK] PostgreSQL başlatma hatası:', err?.message || err);
            initPromise = null;
            return false;
        }
    })();

    return initPromise;
}

async function ensureReady(): Promise<Pool | null> {
    if (!isPgEnabled()) return null;
    const ok = await initPgCoreTables();
    return ok ? getPgPool() : null;
}

// ======================= ECONOMY =======================

export async function getBalance(userId: string): Promise<number> {
    const p = await ensureReady();
    if (!p) return sqliteDb.getBalance(userId);
    const res = await p.query<{ balance: string }>('SELECT balance FROM economy WHERE user_id = $1', [userId]);
    return res.rows[0] ? Number(res.rows[0].balance) : 0;
}

export async function addBalance(userId: string, amount: number): Promise<number> {
    const p = await ensureReady();
    if (!p) return sqliteDb.addBalance(userId, amount);
    const safeAmount = Math.trunc(Number(amount) || 0);
    const res = await p.query<{ balance: string }>(
        `INSERT INTO economy (user_id, balance)
         VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET balance = economy.balance + EXCLUDED.balance
         RETURNING balance`,
        [userId, safeAmount]
    );
    return Number(res.rows[0]?.balance ?? 0);
}

export async function removeBalance(userId: string, amount: number): Promise<boolean> {
    const p = await ensureReady();
    if (!p) return sqliteDb.removeBalance(userId, amount);
    const safeAmount = Math.trunc(Number(amount) || 0);
    const res = await p.query(
        'UPDATE economy SET balance = balance - $1 WHERE user_id = $2 AND balance >= $1',
        [safeAmount, userId]
    );
    return (res.rowCount ?? 0) > 0;
}

export async function getLastDaily(userId: string): Promise<number> {
    const p = await ensureReady();
    if (!p) return sqliteDb.getLastDaily(userId);
    const res = await p.query<{ last_daily: string }>('SELECT last_daily FROM economy WHERE user_id = $1', [userId]);
    return res.rows[0] ? Number(res.rows[0].last_daily) : 0;
}

export async function setLastDaily(userId: string, time: number, streak = 0): Promise<boolean> {
    const p = await ensureReady();
    if (!p) return sqliteDb.setLastDaily(userId, time, streak);
    await p.query(
        `INSERT INTO economy (user_id, last_daily, daily_streak)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE SET last_daily = EXCLUDED.last_daily, daily_streak = EXCLUDED.daily_streak`,
        [userId, Math.trunc(time), Math.trunc(streak)]
    );
    return true;
}

// ======================= BLACKJACK =======================

export async function getBlackjackGame(userId: string): Promise<any | null> {
    const p = await ensureReady();
    if (!p) return sqliteDb.getBlackjackGame(userId);
    const res = await p.query<{
        deck: string;
        player_hand: string;
        dealer_hand: string;
        bet_amount: string;
        updated_at: string;
    }>('SELECT deck, player_hand, dealer_hand, bet_amount, updated_at FROM blackjack_games WHERE user_id = $1', [userId]);
    const row = res.rows[0];
    if (!row) return null;
    return {
        deck: JSON.parse(row.deck),
        playerHand: JSON.parse(row.player_hand),
        dealerHand: JSON.parse(row.dealer_hand),
        betAmount: Number(row.bet_amount),
        updatedAt: Number(row.updated_at),
    };
}

export async function saveBlackjackGame(
    userId: string,
    deck: any,
    playerHand: any,
    dealerHand: any,
    betAmount: number
): Promise<boolean> {
    const p = await ensureReady();
    if (!p) return sqliteDb.saveBlackjackGame(userId, deck, playerHand, dealerHand, betAmount);
    await p.query(
        `INSERT INTO blackjack_games (user_id, deck, player_hand, dealer_hand, bet_amount, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET
            deck = EXCLUDED.deck,
            player_hand = EXCLUDED.player_hand,
            dealer_hand = EXCLUDED.dealer_hand,
            bet_amount = EXCLUDED.bet_amount,
            updated_at = EXCLUDED.updated_at`,
        [userId, JSON.stringify(deck), JSON.stringify(playerHand), JSON.stringify(dealerHand), Math.trunc(betAmount), Date.now()]
    );
    return true;
}

export async function deleteBlackjackGame(userId: string): Promise<boolean> {
    const p = await ensureReady();
    if (!p) return sqliteDb.deleteBlackjackGame(userId);
    await p.query('DELETE FROM blackjack_games WHERE user_id = $1', [userId]);
    return true;
}

// ======================= AFK =======================

export async function getAfkUsers(): Promise<Map<string, any>> {
    const p = await ensureReady();
    if (!p) return sqliteDb.getAfkUsers();
    const res = await p.query<{
        id: string;
        reason: string;
        time: string;
        original_nickname: string | null;
        nickname_changed: number;
        user_id: string;
        guild_id: string;
        username: string | null;
    }>('SELECT * FROM afk_users');
    const map = new Map<string, any>();
    for (const row of res.rows) {
        map.set(row.id, {
            reason: row.reason,
            time: Number(row.time),
            originalNickname: row.original_nickname,
            nicknameChanged: row.nickname_changed === 1,
            userId: row.user_id,
            guildId: row.guild_id,
            username: row.username,
        });
    }
    return map;
}

export async function setAfkUser(id: string, data: any): Promise<void> {
    const p = await ensureReady();
    if (!p) {
        sqliteDb.setAfkUser(id, data);
        return;
    }
    await p.query(
        `INSERT INTO afk_users (id, reason, time, original_nickname, nickname_changed, user_id, guild_id, username)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
            reason = EXCLUDED.reason,
            time = EXCLUDED.time,
            original_nickname = EXCLUDED.original_nickname,
            nickname_changed = EXCLUDED.nickname_changed,
            user_id = EXCLUDED.user_id,
            guild_id = EXCLUDED.guild_id,
            username = EXCLUDED.username`,
        [
            id,
            data.reason ?? 'Sebep belirtilmedi',
            Math.trunc(Number(data.time) || Date.now()),
            data.originalNickname ?? null,
            data.nicknameChanged ? 1 : 0,
            data.userId ?? '',
            data.guildId ?? '',
            data.username ?? null,
        ]
    );
}

export async function deleteAfkUser(id: string): Promise<void> {
    const p = await ensureReady();
    if (!p) {
        sqliteDb.deleteAfkUser(id);
        return;
    }
    await p.query('DELETE FROM afk_users WHERE id = $1', [id]);
}
