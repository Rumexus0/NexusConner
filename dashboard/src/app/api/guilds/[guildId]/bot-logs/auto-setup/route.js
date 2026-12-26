import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { createGuildChannel, invalidateGuildCache } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';
import { PERMISSION_LEVELS } from '@/lib/security/config';

// Bot'taki logsMap ile birebir eşleşen log kanal tanımları
const LOG_CHANNELS = [
  // Moderasyon
  { name: 'ban-log', table: 'ban_log', column: 'log_channel_id' },
  { name: 'mute-log', table: 'mute_log', column: 'log_channel_id', special: 'mute' },
  { name: 'jail-log', table: 'jail_log', column: 'log_channel_id' },
  { name: 'kick-log', table: 'kick_log', column: 'log_channel_id' },
  { name: 'mod-log', table: 'mod_log', column: 'log_channel_id' },
  // Genel
  { name: 'koruma-log', table: 'koruma_settings', column: 'log_channel_id', special: 'koruma' },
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

    // 1. Kategori oluştur (type 4 = GuildCategory)
    const category = await createGuildChannel(guildId, {
      name: '📋 Sunucu Logları',
      type: 4,
      permission_overwrites: [
        {
          id: guildId, // @everyone role
          type: 0, // role
          deny: '1024' // VIEW_CHANNEL
        }
      ]
    });

    await sleep(300);

    const createdLogs = {};
    let successCount = 0;

    // 2. Her log türü için kanal oluştur
    for (const logDef of LOG_CHANNELS) {
      try {
        const channel = await createGuildChannel(guildId, {
          name: logDef.name,
          type: 0, // GuildText
          parent_id: category.id
        });

        // 3. Veritabanına kaydet
        if (logDef.special === 'koruma') {
          db.prepare(`
            INSERT INTO koruma_ayarlar (guild_id, log_channel_id, enabled)
            VALUES (?, ?, 1)
            ON CONFLICT(guild_id) DO UPDATE SET log_channel_id = excluded.log_channel_id
          `).run(guildId, channel.id);
          createdLogs['koruma_log'] = channel.id;
        } else if (logDef.special === 'mute') {
          // mute_settings tablosunda satır varsa log_channel_id güncelle, yoksa mute_log'a yaz
          const muteRow = db.prepare('SELECT guild_id FROM mute_settings WHERE guild_id = ?').get(guildId);
          if (muteRow) {
            db.prepare('UPDATE mute_settings SET log_channel_id = ? WHERE guild_id = ?').run(channel.id, guildId);
          }
          db.prepare('INSERT OR REPLACE INTO mute_log (guild_id, log_channel_id) VALUES (?, ?)').run(guildId, channel.id);
          createdLogs['mute_log'] = channel.id;
        } else if (logDef.special === 'uyari') {
          db.prepare('INSERT OR REPLACE INTO uyari_log (guild_id, log_channel_id, enabled) VALUES (?, ?, 1)').run(guildId, channel.id);
          createdLogs['uyari_log'] = channel.id;
        } else {
          db.prepare(`INSERT OR REPLACE INTO ${logDef.table} (guild_id, log_channel_id) VALUES (?, ?)`).run(guildId, channel.id);
          createdLogs[logDef.table] = channel.id;
        }

        successCount++;
        // Rate limit koruması: her 3 kanalda bir kısa bekle
        if (successCount % 3 === 0) {
          await sleep(500);
        } else {
          await sleep(200);
        }
      } catch (channelError) {
        console.error(`Failed to create channel ${logDef.name}:`, channelError.message);
        // Bir kanal oluşturulamazsa diğerlerine devam et
      }
    }

    // Cache sinyali gönder ve kanal önbelleğini temizle
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    invalidateGuildCache(guildId, 'channels');

    logDashboardAction(guildId, access.user.id, 'settings_update', {
      type: 'bot_logs_auto_setup',
      channelsCreated: successCount,
      categoryId: category.id
    });

    return NextResponse.json({
      success: true,
      categoryId: category.id,
      channelsCreated: successCount,
      totalChannels: LOG_CHANNELS.length,
      logs: createdLogs
    });
  } catch (error) {
    console.error('Auto setup error:', error);
    return NextResponse.json({ error: 'Otomatik kurulum sırasında bir hata oluştu: ' + error.message }, { status: 500 });
  }
}
