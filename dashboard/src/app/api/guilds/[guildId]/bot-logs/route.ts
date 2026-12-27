import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

const LOG_TABLES = [
  'jail_log', 'rol_log', 'ses_log', 'tepki_log', 'uye_log', 
  'komut_log', 'kanal_log', 'mesaj_log', 'kick_log', 'ban_log', 
  'profil_log', 'ticket_log', 'mod_log', 'durum_log', 'otorol_log',
  'mute_log', 'uyari_log'
];

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    
    // Fetch channels from Discord API
    const channels = await getGuildChannels(guildId);
    // Filter only text, voice, and announcement channels (0, 2, 5)
    const validChannels = channels.filter(c => c.type === 0 || c.type === 2 || c.type === 5);
    
    const logs = {};
    
    // Fetch all log channels from database
    for (const table of LOG_TABLES) {
      try {
        const row = db.prepare(`SELECT log_channel_id FROM ${table} WHERE guild_id = ?`).get(guildId);
        logs[table] = row?.log_channel_id || null;
      } catch (e) {
        logs[table] = null;
      }
    }
    
    // Special cases
    try {
      const hgRow = db.prepare('SELECT channel_id FROM hosgeldin_kanal WHERE guild_id = ?').get(guildId);
      logs['hosgeldin_kanal'] = hgRow?.channel_id || null;
    } catch (e) { logs['hosgeldin_kanal'] = null; }

    try {
      const korumaRow = db.prepare('SELECT log_channel_id FROM koruma_ayarlar WHERE guild_id = ?').get(guildId);
      logs['koruma_log'] = korumaRow?.log_channel_id || null;
    } catch (e) { logs['koruma_log'] = null; }
    
    return NextResponse.json({
      channels: validChannels.map(c => ({ id: c.id, name: c.name, type: c.type })),
      logs
    });
  } catch (error) {
    console.error('Bot logs fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch bot logs data' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const body = await request.json();
    const db = getDatabase();
    
    // Update log channels
    for (const table of LOG_TABLES) {
      if (body[table] !== undefined) {
        if (body[table]) {
          db.prepare(`INSERT OR REPLACE INTO ${table} (guild_id, log_channel_id) VALUES (?, ?)`).run(guildId, body[table]);
        } else {
          db.prepare(`DELETE FROM ${table} WHERE guild_id = ?`).run(guildId);
        }
      }
    }

    // mute_log değiştiğinde mute_settings tablosunu da güncelle (bot oradan okur)
    if (body['mute_log'] !== undefined) {
      const muteRow = db.prepare('SELECT guild_id FROM mute_settings WHERE guild_id = ?').get(guildId);
      if (muteRow) {
        db.prepare('UPDATE mute_settings SET log_channel_id = ? WHERE guild_id = ?').run(body['mute_log'] || null, guildId);
      }
    }
    
    // Special cases
    if (body['hosgeldin_kanal'] !== undefined) {
      if (body['hosgeldin_kanal']) {
        db.prepare('INSERT OR REPLACE INTO hosgeldin_kanal (guild_id, channel_id) VALUES (?, ?)').run(guildId, body['hosgeldin_kanal']);
      } else {
        db.prepare('DELETE FROM hosgeldin_kanal WHERE guild_id = ?').run(guildId);
      }
    }
    
    if (body['koruma_log'] !== undefined) {
      if (body['koruma_log']) {
        db.prepare(`
          INSERT INTO koruma_ayarlar (guild_id, log_channel_id, enabled)
          VALUES (?, ?, 1)
          ON CONFLICT(guild_id) DO UPDATE SET log_channel_id = excluded.log_channel_id
        `).run(guildId, body['koruma_log']);
      } else {
        db.prepare('UPDATE koruma_ayarlar SET log_channel_id = NULL WHERE guild_id = ?').run(guildId);
      }
    }
    
    // Send cache signal
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    
    logDashboardAction(guildId, access.user.id, 'settings_update', {
      type: 'bot_logs_update',
      fields: Object.keys(body)
    });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Bot logs update error:', error);
    return NextResponse.json({ error: 'Failed to update bot logs' }, { status: 500 });
  }
}
