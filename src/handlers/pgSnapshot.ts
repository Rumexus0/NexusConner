import { Pool } from 'pg';
import fs = require('fs');
import path = require('path');
import crypto = require('crypto');

const DB_FILES = ['bot.db', 'giveaways.db', 'tickets.db', 'hungerGames.db'] as const;

let pool: Pool | null = null;
let syncTimer: NodeJS.Timeout | null = null;
const lastHashes = new Map<string, string>();
let isSyncing = false;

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

function getDataDir(): string {
    if (process.env.BOT_DB_PATH && process.env.BOT_DB_PATH.trim()) {
        return path.dirname(path.resolve(process.env.BOT_DB_PATH.trim()));
    }
    const candidates = [
        path.join(process.cwd(), 'src', 'data'),
        path.join(__dirname, '../data'),
    ];
    for (const dir of candidates) {
        if (fs.existsSync(dir)) return dir;
    }
    const fallback = path.join(process.cwd(), 'src', 'data');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
}

function getPool(): Pool | null {
    const conn = process.env.DATABASE_URL?.trim();
    if (!conn) return null;
    if (pool) return pool;
    pool = new Pool({
        connectionString: conn,
        ssl: buildSslOption(conn),
        max: 4,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
    });
    pool.on('error', (err) => {
        console.error('❌ [PG_SYNC] Pool hatası:', err.message);
    });
    return pool;
}

async function ensureSnapshotTable(p: Pool): Promise<void> {
    await p.query(`
        CREATE TABLE IF NOT EXISTS pg_db_snapshots (
            db_name TEXT PRIMARY KEY,
            data BYTEA NOT NULL,
            sha256 TEXT NOT NULL,
            size_bytes INTEGER NOT NULL,
            updated_at BIGINT NOT NULL
        );
    `);
}

function hashBuffer(buf: Buffer): string {
    return crypto.createHash('sha256').update(buf).digest('hex');
}

export async function pullAllDbsFromPg(): Promise<void> {
    const p = getPool();
    if (!p) {
        console.log('ℹ️  [PG_SYNC] DATABASE_URL yok, snapshot pull atlandı.');
        return;
    }

    try {
        await ensureSnapshotTable(p);
        const dataDir = getDataDir();
        if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

        const res = await p.query<{ db_name: string; data: Buffer; sha256: string; size_bytes: number }>(
            'SELECT db_name, data, sha256, size_bytes FROM pg_db_snapshots'
        );

        let restored = 0;
        for (const row of res.rows) {
            const targetPath = path.join(dataDir, row.db_name);
            // Eski WAL/SHM dosyalarını temizle ki çakışma olmasın
            for (const suffix of ['-wal', '-shm']) {
                const f = targetPath + suffix;
                if (fs.existsSync(f)) {
                    try { fs.unlinkSync(f); } catch {}
                }
            }
            fs.writeFileSync(targetPath, row.data);
            lastHashes.set(row.db_name, row.sha256);
            restored++;
            console.log(`✅ [PG_SYNC] Geri yüklendi: ${row.db_name} (${row.size_bytes} bytes)`);
        }

        if (restored === 0) {
            console.log('ℹ️  [PG_SYNC] PostgreSQL snapshot tablosu boş (ilk açılış).');
        }
    } catch (err: any) {
        console.error('❌ [PG_SYNC] Pull hatası:', err?.message || err);
    }
}

export async function pushAllDbsToPg(options?: { checkpoint?: boolean; reason?: string }): Promise<void> {
    if (isSyncing) return;
    const p = getPool();
    if (!p) return;

    isSyncing = true;
    try {
        await ensureSnapshotTable(p);
        const dataDir = getDataDir();

        // Açık SQLite handler'larını güvenli checkpoint et (WAL -> ana .db dosyası)
        if (options?.checkpoint !== false) {
            for (const modPath of [
                './databaseHandler',
                './giveawayHandler',
                './ticketHandler',
                './hungerGamesHandler',
            ]) {
                try {
                    const handler = require(modPath);
                    if (handler?.db && typeof handler.db.pragma === 'function' && handler.db.open) {
                        handler.db.pragma('wal_checkpoint(PASSIVE)');
                    }
                } catch {}
            }
        }

        let uploaded = 0;
        for (const name of DB_FILES) {
            const filePath = path.join(dataDir, name);
            if (!fs.existsSync(filePath)) continue;

            const buf = fs.readFileSync(filePath);
            if (buf.byteLength === 0) continue;

            const digest = hashBuffer(buf);
            if (lastHashes.get(name) === digest) continue;

            await p.query(
                `INSERT INTO pg_db_snapshots (db_name, data, sha256, size_bytes, updated_at)
                 VALUES ($1, $2, $3, $4, $5)
                 ON CONFLICT (db_name) DO UPDATE SET
                    data = EXCLUDED.data,
                    sha256 = EXCLUDED.sha256,
                    size_bytes = EXCLUDED.size_bytes,
                    updated_at = EXCLUDED.updated_at`,
                [name, buf, digest, buf.byteLength, Date.now()]
            );

            lastHashes.set(name, digest);
            uploaded++;
        }

        if (uploaded > 0 || options?.reason === 'shutdown') {
            console.log(`✅ [PG_SYNC] ${uploaded} DB PostgreSQL'e kaydedildi${options?.reason ? ` (${options.reason})` : ''}.`);
        }
    } catch (err: any) {
        console.error('❌ [PG_SYNC] Push hatası:', err?.message || err);
    } finally {
        isSyncing = false;
    }
}

export function startPgSnapshotSync(intervalMs = 30_000): void {
    if (!getPool()) return;
    if (syncTimer) return;

    // Açılışta mevcut DB'yi hemen bir kez sync et
    void pushAllDbsToPg({ reason: 'startup' });

    syncTimer = setInterval(() => {
        void pushAllDbsToPg();
    }, intervalMs);
    if (typeof syncTimer.unref === 'function') syncTimer.unref();

    const handleShutdown = async () => {
        if (syncTimer) {
            clearInterval(syncTimer);
            syncTimer = null;
        }
        await pushAllDbsToPg({ checkpoint: true, reason: 'shutdown' });
        if (pool) {
            const p = pool;
            pool = null;
            await p.end().catch(() => {});
        }
    };

    process.once('SIGTERM', () => {
        void handleShutdown().finally(() => process.exit(0));
    });
    process.once('SIGINT', () => {
        void handleShutdown().finally(() => process.exit(0));
    });

    console.log(`🔄 [PG_SYNC] Otomatik PostgreSQL yedekleme aktif (${Math.round(intervalMs / 1000)}s aralıkla).`);
}

export async function closePgSnapshotPool(): Promise<void> {
    if (pool) {
        const p = pool;
        pool = null;
        await p.end().catch(() => {});
    }
}
