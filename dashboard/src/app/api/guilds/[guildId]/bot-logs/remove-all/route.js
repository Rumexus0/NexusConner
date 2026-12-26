import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { deleteChannel, invalidateGuildCache } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';
import { PERMISSION_LEVELS } from '@/lib/security/config';

const LOG_CHANNELS = [
  // Moderasyon
  { name: 'ban-log', table: 'ban_log', column: 'log_channel_id' },
  { name: 'mute-log', table: 'mute_log', column: 'log_channel_id', special: 'mute' },
  { name: 'jail-log', table: 'jail_log', column: 'log_channel_id' },
  { name: 'kick-log', table: 'kick_log', column: 'log_channel_id' },
  { name: 'mod-log', table: 'mod_log', column: 'log_channel_id' },
  // Genel
  { name: 'koruma-log', table: 'koruma_ayarlar', column: 'log_channel_id', special: 'koruma' },
  { name: 'ticket-log', table: 'ticket_log', column: 'log_channel_id' },
  { name: 'komut-log', table: 'komut_log', column: 'log_channel_id' },
  { name: 'rol-log', table: 'rol_log', column: 'log_channel_id' },
  { name: 'uyari-log', table: 'uyari_log', column: 'log_channel_id', special: 'uyari' },
  { name: 'mesaj-log', table: 'mesaj_log', column: 'log_channel_id' },
  { name: 'profil-log', table: 'profil_log', column: 'log_channel_id' },
  { name: 'ses-log', table: 'ses_log', column: 'log_channel_id' },
  { name: 'kanal-log', table: 'kanal_log', column: 'log_channel_id' },
  { name: 'uye-log', table: 'uye_log', column: 'log_channel_id' },
  { name: 'otorol-log', table: 'otorol_log', column: 'log_channel_id' },
  { name: 'durum-log', table: 'durum_log', column: 'log_channel_id' },
  { name: 'tepki-log', table: 'tepki_log', column: 'log_channel_id' },
];

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request, PERMISSION_LEVELS.ADMIN);

  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const db = getDatabase();
    let deletedCount = 0;
    
    // Aktif log kanallarını veritabanından al ve sil
    for (const logDef of LOG_CHANNELS) {
      try {
        const row = db.prepare(`SELECT ${logDef.column} as channelId FROM ${logDef.table} WHERE guild_id = ?`).get(guildId);
        if (row && row.channelId) {
          // Discord'dan kanalı sil
          await deleteChannel(row.channelId).catch(() => {});
          deletedCount++;
          
          // Veritabanından deaktif et
          if (logDef.special === 'koruma') {
            db.prepare('UPDATE koruma_ayarlar SET log_channel_id = NULL WHERE guild_id = ?').run(guildId);
          } else if (logDef.special === 'uyari') {
            db.prepare('DELETE FROM uyari_log WHERE guild_id = ?').run(guildId);
          } else if (logDef.special === 'mute') {
            db.prepare('UPDATE mute_settings SET log_channel_id = NULL WHERE guild_id = ?').run(guildId);
            db.prepare('DELETE FROM mute_log WHERE guild_id = ?').run(guildId);
          } else {
            db.prepare(`DELETE FROM ${logDef.table} WHERE guild_id = ?`).run(guildId);
          }
          
          await sleep(100); // Rate limit koruması
        }
      } catch (e) {
        console.error(`Error deleting log ${logDef.name}:`, e);
      }
    }
    
    // hosgeldin_kanal special case
    try {
      const hgRow = db.prepare('SELECT channel_id FROM hosgeldin_kanal WHERE guild_id = ?').get(guildId);
      if (hgRow && hgRow.channel_id) {
        await deleteChannel(hgRow.channel_id).catch(() => {});
        db.prepare('DELETE FROM hosgeldin_kanal WHERE guild_id = ?').run(guildId);
        deletedCount++;
      }
    } catch (e) {}

    // Cache sinyali gönder ve kanal önbelleğini temizle
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    invalidateGuildCache(guildId, 'channels');

    logDashboardAction(guildId, access.user.id, 'settings_update', {
      type: 'bot_logs_remove_all',
      channelsDeleted: deletedCount
    });

    return NextResponse.json({
      success: true,
      channelsDeleted: deletedCount
    });
  } catch (error) {
    console.error('Remove all logs error:', error);
    return NextResponse.json({ error: 'Log kanalları silinirken hata oluştu' }, { status: 500 });
  }
}
