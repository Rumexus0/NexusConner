import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildBans, removeGuildBan, createGuildBan, invalidateGuildCache } from '@/lib/discord';
import { getDatabase } from '@/lib/database';
import { logDashboardAction } from '@/lib/queries/logs';
import { PERMISSION_LEVELS } from '@/lib/security/config';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const bans = await getGuildBans(guildId);
    
    // Get infaz list from DB
    const db = getDatabase();
    let infazlar = [];
    try {
      infazlar = db.prepare('SELECT * FROM infazlar WHERE guild_id = ?').all(guildId);
    } catch (e) {
      try {
        infazlar = db.prepare('SELECT * FROM infazlar').all().filter(r => true);
      } catch (e2) {}
    }

    let prefix = '.';
    try {
      const prefixData = db.prepare('SELECT prefix FROM prefixes WHERE guild_id = ?').get(guildId);
      if (prefixData) prefix = prefixData.prefix;
    } catch (e) {}

    return NextResponse.json({ bans, infazlar, prefix, permissionLevel: access.permissionLevel });
  } catch (error) {
    console.error('Bans fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch bans' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { action, userId, reason } = body;
    const db = getDatabase();

    if (action === 'unban') {
      // Check if user is infazlı
      let isInfaz = false;
      try {
        const infazData = db.prepare('SELECT 1 FROM infazlar WHERE user_id = ?').get(userId);
        if (infazData) isInfaz = true;
      } catch (e) {}

      // If infazlı, only administrators can unban
      if (isInfaz && (!access.permissionLevel || access.permissionLevel < PERMISSION_LEVELS.ADMINISTRATOR)) {
        return NextResponse.json({ error: 'İnfazlı bir kullanıcının banını sadece Yöneticiler kaldırabilir.' }, { status: 403 });
      }

      const unbanRes = await removeGuildBan(guildId, userId);
      const isSuccess = typeof unbanRes === 'object' ? unbanRes.success : unbanRes;
      if (!isSuccess) {
        return NextResponse.json({ error: (typeof unbanRes === 'object' && unbanRes.error) || 'Ban kaldırılamadı' }, { status: 400 });
      }
      
      // If unbanned successfully and was infazlı, remove from infazlar
      if (isInfaz) {
        try {
          db.prepare('DELETE FROM infazlar WHERE user_id = ?').run(userId);
        } catch(e) {}
      }

      invalidateGuildCache(guildId, 'bans');
      try {
        db.prepare(`UPDATE ban_logs SET status = 'unbanned', unbanned_at = CURRENT_TIMESTAMP WHERE guild_id = ? AND user_id = ? AND status = 'active'`).run(guildId, userId);
      } catch (e) {}
      logDashboardAction(guildId, access.user.id, 'unban', { userId });
      return NextResponse.json({ success: true });
    }

    if (action === 'ban') {
      const banRes = await createGuildBan(guildId, userId, reason || 'Dashboard ile yasaklandı');
      const isSuccess = typeof banRes === 'object' ? banRes.success : banRes;
      if (!isSuccess) {
        return NextResponse.json({ error: (typeof banRes === 'object' && banRes.error) || 'Yasaklanamadı' }, { status: 400 });
      }
      invalidateGuildCache(guildId, 'bans');
      try {
        db.prepare(`INSERT INTO ban_logs (guild_id, user_id, moderator_id, moderator_tag, reason, duration, status) VALUES (?, ?, ?, ?, ?, 'Süresiz', 'active')`).run(guildId, userId, access.user.id, access.user.username || access.user.id, reason || 'Dashboard ile yasaklandı');
      } catch (e) {}
      logDashboardAction(guildId, access.user.id, 'ban', { userId, reason });
      return NextResponse.json({ success: true });
    }

    if (action === 'remove_infaz') {
      // İnfaz kaldırma sadece yönetici yetkisi gerektirir
      if (!access.permissionLevel || access.permissionLevel < PERMISSION_LEVELS.ADMINISTRATOR) {
        return NextResponse.json({ error: 'İnfaz kaldırma işlemi sadece yöneticiler tarafından yapılabilir.' }, { status: 403 });
      }
      try {
        db.prepare('DELETE FROM infazlar WHERE user_id = ?').run(userId);
        // Also unban
        await removeGuildBan(guildId, userId);
      } catch (e) {}
      invalidateGuildCache(guildId, 'bans');
      logDashboardAction(guildId, access.user.id, 'remove_infaz', { userId });
      return NextResponse.json({ success: true });
    }

    if (action === 'ban_affi') {
      // Ban affı sadece yönetici yetkisi gerektirir
      if (!access.permissionLevel || access.permissionLevel < PERMISSION_LEVELS.ADMINISTRATOR) {
        return NextResponse.json({ error: 'Ban affı işlemi sadece yöneticiler tarafından yapılabilir.' }, { status: 403 });
      }
      
      const bans = await getGuildBans(guildId);
      let infazIdler = [];
      try {
        infazIdler = db.prepare('SELECT user_id FROM infazlar WHERE guild_id = ?').all(guildId).map(r => r.user_id);
      } catch (e) {
        try {
          infazIdler = db.prepare('SELECT user_id FROM infazlar').all().map(r => r.user_id);
        } catch (e2) {}
      }
      
      let unbannedCount = 0;
      for (const ban of bans) {
        if (infazIdler.includes(ban.user.id)) continue;
        try {
          const res = await removeGuildBan(guildId, ban.user.id);
          if (res && (res.success || (res as any)?.success)) unbannedCount++;
        } catch (e) {}
      }
      
      invalidateGuildCache(guildId, 'bans');
      try {
        db.prepare(`UPDATE ban_logs SET status = 'unbanned', unbanned_at = CURRENT_TIMESTAMP WHERE guild_id = ? AND status = 'active'`).run(guildId);
      } catch (e) {}
      logDashboardAction(guildId, access.user.id, 'ban_affi', { unbannedCount });
      return NextResponse.json({ success: true, unbannedCount });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Bans update error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
