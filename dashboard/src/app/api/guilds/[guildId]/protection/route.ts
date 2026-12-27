import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels, getGuildRoles, getGuildMembers } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const koruma = db.prepare('SELECT * FROM koruma_ayarlar WHERE guild_id = ?').get(guildId);
    const channels = await getGuildChannels(guildId);
    const textChannels = channels.filter(c => c.type === 0);

    // Güvenilir kullanıcılar/roller
    let whitelist = [];
    try {
      whitelist = db.prepare('SELECT * FROM koruma_izinli WHERE guild_id = ?').all(guildId);
    } catch (e) {}

    const roles = await getGuildRoles(guildId);
    const membersMap = await getGuildMembers(guildId);
    const members = Array.from(membersMap.values());

    return NextResponse.json({
      enabled: !!koruma?.enabled,
      logChannelId: koruma?.log_channel_id || null,
      whitelist,
      channels: textChannels,
      roles: roles,
      members: members
    });
  } catch (error) {
    console.error('Protection fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch protection settings' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();

    db.prepare(`
      INSERT OR REPLACE INTO koruma_ayarlar (guild_id, enabled, log_channel_id)
      VALUES (?, ?, ?)
    `).run(guildId, body.enabled ? 1 : 0, body.logChannelId || null);

    // Sync whitelist
    if (body.whitelist && Array.isArray(body.whitelist)) {
      db.prepare('DELETE FROM koruma_izinli WHERE guild_id = ?').run(guildId);
      const insertStmt = db.prepare(`
        INSERT INTO koruma_izinli (guild_id, target_id, target_type, added_by)
        VALUES (?, ?, ?, ?)
      `);
      for (const item of body.whitelist) {
        insertStmt.run(guildId, item.target_id, item.target_type, access.user.id);
      }
    }

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    logDashboardAction(guildId, access.user.id, 'protection_update', { enabled: body.enabled });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Protection update error:', error);
    return NextResponse.json({ error: 'Failed to update protection settings' }, { status: 500 });
  }
}
