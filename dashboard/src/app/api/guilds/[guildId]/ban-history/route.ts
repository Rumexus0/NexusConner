import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildBans, getDiscordUser } from '@/lib/discord';
import { PERMISSION_LEVELS } from '@/lib/security/config';

function ensureBanLogsColumns(db) {
  try {
    db.prepare(`
      CREATE TABLE IF NOT EXISTS ban_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_tag TEXT,
        user_avatar TEXT,
        moderator_id TEXT NOT NULL,
        moderator_tag TEXT,
        reason TEXT,
        duration TEXT DEFAULT 'Süresiz',
        status TEXT DEFAULT 'active',
        unbanned_at DATETIME,
        unbanned_by_id TEXT,
        unbanned_by_tag TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run();

    try { db.prepare("ALTER TABLE ban_logs ADD COLUMN duration TEXT DEFAULT 'Süresiz'").run(); } catch (e) {}
    try { db.prepare("ALTER TABLE ban_logs ADD COLUMN status TEXT DEFAULT 'active'").run(); } catch (e) {}
    try { db.prepare("ALTER TABLE ban_logs ADD COLUMN unbanned_at DATETIME").run(); } catch (e) {}
    try { db.prepare("ALTER TABLE ban_logs ADD COLUMN unbanned_by_id TEXT").run(); } catch (e) {}
    try { db.prepare("ALTER TABLE ban_logs ADD COLUMN unbanned_by_tag TEXT").run(); } catch (e) {}
    try { db.prepare("ALTER TABLE ban_logs ADD COLUMN user_avatar TEXT").run(); } catch (e) {}
  } catch (err) {
    console.error('[DB] Migration error in ban_logs:', err);
  }
}

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request, PERMISSION_LEVELS.MODERATOR);

  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const query = searchParams.get('query') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const db = getDatabase();
    ensureBanLogsColumns(db);

    const liveBansMap = new Map();

    // Live Sync with Discord active bans list
    try {
      const liveBans = await getGuildBans(guildId);
      const liveBannedIds = new Set();
      
      for (const b of (liveBans || [])) {
        if (!b.user || !b.user.id) continue;
        liveBannedIds.add(b.user.id);
        liveBansMap.set(b.user.id, b.user);

        const tag = b.user.global_name ? `${b.user.global_name} (@${b.user.username})` : `@${b.user.username}`;
        const avatar = b.user.avatar || null;

        // Check if log exists
        const existing = db.prepare(`SELECT id FROM ban_logs WHERE guild_id = ? AND user_id = ? AND (status = 'active' OR status IS NULL)`).get(guildId, b.user.id);
        if (existing) {
          db.prepare(`UPDATE ban_logs SET user_tag = ?, user_avatar = ? WHERE id = ?`).run(tag, avatar, existing.id);
        } else {
          // Insert sync log
          db.prepare(`INSERT INTO ban_logs (guild_id, user_id, user_tag, user_avatar, moderator_id, moderator_tag, reason, status) VALUES (?, ?, ?, ?, 'system', 'Discord Ban', ?, 'active')`).run(guildId, b.user.id, tag, avatar, b.reason || 'Sistem Senkronizasyonu');
        }
      }

      const activeLogs = db.prepare(`SELECT id, user_id FROM ban_logs WHERE guild_id = ? AND (status = 'active' OR status IS NULL)`).all(guildId);
      for (const log of activeLogs) {
        if (!liveBannedIds.has(log.user_id)) {
          db.prepare(`UPDATE ban_logs SET status = 'unbanned', unbanned_at = CURRENT_TIMESTAMP WHERE id = ?`).run(log.id);
        }
      }
    } catch (syncErr) {
      console.warn('[Sync] Discord bans live sync error:', syncErr.message);
    }

    // Specific user ban history query
    if (userId) {
      const logs = db.prepare(`
        SELECT * FROM ban_logs 
        WHERE guild_id = ? AND user_id = ?
        ORDER BY id DESC
      `).all(guildId, userId);

      for (const log of logs) {
        if (!log.user_avatar || !log.user_tag || log.user_tag === log.user_id) {
          let u = liveBansMap.get(log.user_id);
          if (!u) {
            u = await getDiscordUser(log.user_id);
          }
          if (u) {
            log.user_avatar = u.avatar || log.user_avatar;
            log.user_tag = u.global_name ? `${u.global_name} (@${u.username})` : `@${u.username}`;
            try {
              db.prepare(`UPDATE ban_logs SET user_avatar = ?, user_tag = ? WHERE id = ?`).run(log.user_avatar, log.user_tag, log.id);
            } catch(e) {}
          }
        }
      }

      const total = logs.length;
      const active = logs.filter(l => l.status === 'active').length;
      const unbanned = logs.filter(l => l.status === 'unbanned').length;
      const permanent = logs.filter(l => !l.duration || l.duration === 'Süresiz').length;
      const temporary = total - permanent;
      const lastBan = logs.length > 0 ? logs[0].created_at : null;

      return NextResponse.json({
        userId,
        stats: { total, active, unbanned, permanent, temporary, lastBan },
        logs
      });
    }

    // Server wide ban history list query
    const offset = (page - 1) * limit;
    let sql = `SELECT * FROM ban_logs WHERE guild_id = ?`;
    let countSql = `SELECT COUNT(*) as count FROM ban_logs WHERE guild_id = ?`;
    const sqlParams = [guildId];
    const countParams = [guildId];

    if (query && query.trim()) {
      const searchStr = `%${query.trim()}%`;
      sql += ` AND (user_id LIKE ? OR user_tag LIKE ? OR moderator_tag LIKE ? OR reason LIKE ?)`;
      countSql += ` AND (user_id LIKE ? OR user_tag LIKE ? OR moderator_tag LIKE ? OR reason LIKE ?)`;
      sqlParams.push(searchStr, searchStr, searchStr, searchStr);
      countParams.push(searchStr, searchStr, searchStr, searchStr);
    }

    sql += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
    sqlParams.push(limit, offset);

    const totalRow = db.prepare(countSql).get(...countParams);
    const total = totalRow ? totalRow.count : 0;
    const logs = db.prepare(sql).all(...sqlParams);

    // Enrich logs missing avatar or tag
    for (const log of logs) {
      if (!log.user_avatar || !log.user_tag || log.user_tag === log.user_id) {
        let u = liveBansMap.get(log.user_id);
        if (!u) {
          u = await getDiscordUser(log.user_id);
        }
        if (u) {
          log.user_avatar = u.avatar || log.user_avatar;
          log.user_tag = u.global_name ? `${u.global_name} (@${u.username})` : `@${u.username}`;
          try {
            db.prepare(`UPDATE ban_logs SET user_avatar = ?, user_tag = ? WHERE id = ?`).run(log.user_avatar, log.user_tag, log.id);
          } catch(e) {}
        }
      }
    }

    // Global stats for server
    const allLogs = db.prepare(`SELECT status, duration FROM ban_logs WHERE guild_id = ?`).all(guildId);
    const overallStats = {
      total: allLogs.length,
      active: allLogs.filter(l => l.status === 'active').length,
      unbanned: allLogs.filter(l => l.status === 'unbanned').length,
      permanent: allLogs.filter(l => !l.duration || l.duration === 'Süresiz').length,
      temporary: allLogs.length - allLogs.filter(l => !l.duration || l.duration === 'Süresiz').length
    };

    return NextResponse.json({
      overallStats,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1
      },
      logs
    });
  } catch (error) {
    console.error('Ban history API error:', error);
    return NextResponse.json({ error: 'Ban geçmişi verileri alınamadı: ' + error.message }, { status: 500 });
  }
}
