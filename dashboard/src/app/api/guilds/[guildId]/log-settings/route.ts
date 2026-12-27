import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

// All log types with their table names and Turkish labels
const LOG_TYPES = [
  { key: 'ban_log', table: 'ban_log', label: 'Ban Log' },
  { key: 'kick_log', table: 'kick_log', label: 'Kick Log' },
  { key: 'mute_log', table: 'mute_log', label: 'Mute Log' },
  { key: 'jail_log', table: 'jail_log', label: 'Jail Log' },
  { key: 'rol_log', table: 'rol_log', label: 'Rol Değişim Log' },
  { key: 'ses_log', table: 'ses_log', label: 'Ses Log' },
  { key: 'mesaj_log', table: 'mesaj_log', label: 'Mesaj Log' },
  { key: 'kanal_log', table: 'kanal_log', label: 'Kanal Log' },
  { key: 'profil_log', table: 'profil_log', label: 'Profil Log' },
  { key: 'uye_log', table: 'uye_log', label: 'Üye Giriş/Çıkış Log' },
  { key: 'tepki_log', table: 'tepki_log', label: 'Tepki Log' },
  { key: 'komut_log', table: 'komut_log', label: 'Komut Log' },
  { key: 'uyari_log', table: 'uyari_log', label: 'Uyarı Log' },
  { key: 'durum_log', table: 'durum_log', label: 'Durum Log' },
  { key: 'ticket_log', table: 'ticket_log', label: 'Ticket Log' },
  { key: 'mod_log', table: 'mod_log', label: 'Moderasyon Log' },
];

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const channels = await getGuildChannels(guildId);
    const textChannels = channels.filter(c => c.type === 0);

    const logSettings = {};
    for (const logType of LOG_TYPES) {
      try {
        const row: any = db.prepare(`SELECT * FROM ${logType.table} WHERE guild_id = ?`).get(guildId);
        logSettings[logType.key] = {
          channel_id: row?.log_channel_id || row?.channel_id || null,
          enabled: row?.enabled !== undefined ? !!row.enabled : !!row
        };
      } catch (e) {
        logSettings[logType.key] = { channel_id: null, enabled: false };
      }
    }

    return NextResponse.json({ logSettings, logTypes: LOG_TYPES, channels: textChannels });
  } catch (error) {
    console.error('Log settings fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch log settings' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();

    for (const [key, value] of (Object.entries(body) as [string, any][])) {
      const logType = LOG_TYPES.find(l => l.key === key);
      if (!logType) continue;

      try {
        if (value.channel_id) {
          // Check table structure - some tables use log_channel_id, some use channel_id
          const tableInfo = db.prepare(`PRAGMA table_info(${logType.table})`).all();
          const hasLogChannelId = tableInfo.some(col => col.name === 'log_channel_id');
          const hasEnabled = tableInfo.some(col => col.name === 'enabled');
          const channelCol = hasLogChannelId ? 'log_channel_id' : 'channel_id';

          if (hasEnabled) {
            db.prepare(`INSERT OR REPLACE INTO ${logType.table} (guild_id, ${channelCol}, enabled) VALUES (?, ?, ?)`).run(guildId, value.channel_id, value.enabled ? 1 : 0);
          } else {
            db.prepare(`INSERT OR REPLACE INTO ${logType.table} (guild_id, ${channelCol}) VALUES (?, ?)`).run(guildId, value.channel_id);
          }
        } else {
          db.prepare(`DELETE FROM ${logType.table} WHERE guild_id = ?`).run(guildId);
        }
      } catch (e) {
        console.error(`Log setting update error for ${key}:`, e.message);
      }
    }

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    logDashboardAction(guildId, access.user.id, 'log_settings_update', { fields: Object.keys(body) });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Log settings update error:', error);
    return NextResponse.json({ error: 'Failed to update log settings' }, { status: 500 });
  }
}
