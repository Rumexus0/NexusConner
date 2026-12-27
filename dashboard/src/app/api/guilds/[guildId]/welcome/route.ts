import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildSettings, updateGuildSettings } from '@/lib/queries/guildSettings';
import { getGuildChannels, getGuildRoles } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const settings = getGuildSettings(guildId);

    // Hoşgeldin kanalı
    const hosgeldin = db.prepare('SELECT * FROM hosgeldin_kanal WHERE guild_id = ?').get(guildId);

    // Otorol
    const otorol = db.prepare('SELECT * FROM otorol WHERE guild_id = ?').get(guildId);

    // Sunucu kanalları ve rolleri
    const [channels, roles] = await Promise.all([
      getGuildChannels(guildId),
      getGuildRoles(guildId)
    ]);

    const textChannels = channels.filter(c => c.type === 0); // GUILD_TEXT

    return NextResponse.json({
      welcomeChannel: hosgeldin?.channel_id || null,
      welcomeMessage: settings?.welcome_message || '',
      goodbyeMessage: settings?.goodbye_message || '',
      autoRoleId: otorol?.role_id || settings?.auto_role_id || null,
      autoRoleEnabled: !!otorol || !!settings?.auto_role_enabled,
      channels: textChannels,
      roles
    });
  } catch (error) {
    console.error('Welcome fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch welcome settings' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();

    // Hoşgeldin kanalı
    if (body.welcomeChannel !== undefined) {
      if (body.welcomeChannel) {
        db.prepare('INSERT OR REPLACE INTO hosgeldin_kanal (guild_id, channel_id) VALUES (?, ?)').run(guildId, body.welcomeChannel);
      } else {
        db.prepare('DELETE FROM hosgeldin_kanal WHERE guild_id = ?').run(guildId);
      }
    }

    // Hoşgeldin / güle güle mesajları
    const settingsUpdate: any = {};
    if (body.welcomeMessage !== undefined) settingsUpdate.welcome_message = body.welcomeMessage;
    if (body.goodbyeMessage !== undefined) settingsUpdate.goodbye_message = body.goodbyeMessage;
    if (Object.keys(settingsUpdate).length > 0) {
      updateGuildSettings(guildId, settingsUpdate, access.user.id);
    }

    // Otorol
    if (body.autoRoleId !== undefined) {
      if (body.autoRoleId) {
        db.prepare('INSERT OR REPLACE INTO otorol (guild_id, role_id) VALUES (?, ?)').run(guildId, body.autoRoleId);
      } else {
        db.prepare('DELETE FROM otorol WHERE guild_id = ?').run(guildId);
      }
    }

    // Cache signal
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());

    logDashboardAction(guildId, access.user.id, 'welcome_update', { fields: Object.keys(body) });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Welcome update error:', error);
    return NextResponse.json({ error: 'Failed to update welcome settings' }, { status: 500 });
  }
}
