import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const channels = await getGuildChannels(guildId);
    const textChannels = channels.filter(c => c.type === 0);

    // Uyarı log ayarları
    let uyariLog = null;
    try {
      uyariLog = db.prepare('SELECT * FROM uyari_log WHERE guild_id = ?').get(guildId);
    } catch (e) {}

    // Muaf kanallar
    let exemptChannels = [];
    try {
      db.prepare(`CREATE TABLE IF NOT EXISTS uyari_muaf_kanal (
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        PRIMARY KEY (guild_id, channel_id)
      )`).run();
      exemptChannels = db.prepare('SELECT channel_id FROM uyari_muaf_kanal WHERE guild_id = ?').all(guildId).map(r => r.channel_id);
    } catch (e) {}

    return NextResponse.json({
      uyariLog: {
        enabled: !!uyariLog?.enabled,
        logChannelId: uyariLog?.log_channel_id || null
      },
      exemptChannels,
      channels: textChannels
    });
  } catch (error) {
    console.error('Warning system fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch warning system settings' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();

    // Uyarı log ayarları
    if (body.uyariLog) {
      if (body.uyariLog.logChannelId) {
        db.prepare(`
          INSERT INTO uyari_log (guild_id, log_channel_id, enabled)
          VALUES (?, ?, ?)
          ON CONFLICT(guild_id) DO UPDATE SET log_channel_id = excluded.log_channel_id, enabled = excluded.enabled
        `).run(guildId, body.uyariLog.logChannelId, body.uyariLog.enabled ? 1 : 0);
      } else {
        // Kanal seçilmediyse kaydı sil
        db.prepare('DELETE FROM uyari_log WHERE guild_id = ?').run(guildId);
      }
    }

    // Muaf kanallar
    if (body.exemptChannels !== undefined) {
      db.prepare(`CREATE TABLE IF NOT EXISTS uyari_muaf_kanal (
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        PRIMARY KEY (guild_id, channel_id)
      )`).run();
      db.prepare('DELETE FROM uyari_muaf_kanal WHERE guild_id = ?').run(guildId);
      const insertStmt = db.prepare('INSERT INTO uyari_muaf_kanal (guild_id, channel_id) VALUES (?, ?)');
      for (const channelId of (body.exemptChannels || [])) {
        insertStmt.run(guildId, channelId);
      }
    }

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    logDashboardAction(guildId, access.user.id, 'warning_system_update', {});

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Warning system update error:', error);
    return NextResponse.json({ error: 'Failed to update warning system settings' }, { status: 500 });
  }
}
