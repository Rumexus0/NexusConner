import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels, getGuildRoles, sendChannelMessage } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const channels = await getGuildChannels(guildId);
    const roles = await getGuildRoles(guildId);
    const textChannels = channels.filter(c => c.type === 0);
    const voiceChannels = channels.filter(c => c.type === 2);
    const categories = channels.filter(c => c.type === 4);



    // Özel Oda
    let ozelOda = null;
    try { ozelOda = db.prepare('SELECT * FROM ozel_oda_ayar WHERE guild_id = ?').get(guildId); } catch(e) {}

    // Free Games
    let freeGames = null;
    try { freeGames = db.prepare('SELECT * FROM free_games_settings WHERE guild_id = ?').get(guildId); } catch(e) {}

    // Kelime Oyunu (TR)
    let kelimeOyun = null;
    try { kelimeOyun = db.prepare('SELECT * FROM kelime_oyun_ayar WHERE guild_id = ?').get(guildId); } catch(e) {}

    // English Word Game
    let englishWord = null;
    try { englishWord = db.prepare('SELECT * FROM english_word_game_ayar WHERE guild_id = ?').get(guildId); } catch(e) {}

    // Guild settings for banned channels/commands
    let guildSettings = null;
    try { guildSettings = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId); } catch(e) {}

    return NextResponse.json({
      ozelOda: { categoryId: ozelOda?.category_id || null, joinChannelId: ozelOda?.join_channel_id || null },
      freeGames: { channelId: freeGames?.channel_id || null, roleId: freeGames?.role_id || null },
      kelimeOyun: { channelId: kelimeOyun?.channel_id || null },
      englishWord: { channelId: englishWord?.channel_id || null },
      suggestionChannel: guildSettings?.suggestion_channel_id || null,
      suggestionEnabled: !!guildSettings?.suggestion_channel_enabled,
      textChannels,
      voiceChannels,
      categories,
      roles
    });
  } catch (error) {
    console.error('Auto systems fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch auto systems' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();



    // Özel Oda
    if (body.ozelOda !== undefined) {
      if (body.ozelOda.categoryId && body.ozelOda.joinChannelId) {
        db.prepare('INSERT OR REPLACE INTO ozel_oda_ayar (guild_id, category_id, join_channel_id) VALUES (?, ?, ?)').run(guildId, body.ozelOda.categoryId, body.ozelOda.joinChannelId);
      } else {
        db.prepare('DELETE FROM ozel_oda_ayar WHERE guild_id = ?').run(guildId);
      }
    }

    // Free Games
    if (body.freeGames !== undefined) {
      if (body.freeGames.channelId) {
        db.prepare('INSERT OR REPLACE INTO free_games_settings (guild_id, channel_id, role_id) VALUES (?, ?, ?)').run(guildId, body.freeGames.channelId, body.freeGames.roleId || null);
      } else {
        db.prepare('DELETE FROM free_games_settings WHERE guild_id = ?').run(guildId);
      }
    }

    // Kelime Oyunu (TR)
    if (body.kelimeOyun !== undefined) {
      if (body.kelimeOyun.channelId) {
        db.prepare('INSERT OR REPLACE INTO kelime_oyun_ayar (guild_id, channel_id) VALUES (?, ?)').run(guildId, body.kelimeOyun.channelId);
        
        // Send notification
        await sendChannelMessage(body.kelimeOyun.channelId, {
          embeds: [{
            title: '📝 Kelime Türetmece Oyunu Aktif!',
            description: 'Bu kanalda kelime türetmece oyunu başlatıldı! Son kelimenin **son harfi** ile başlayan yeni bir kelime yazarak oynayabilirsiniz. Bot sözlükten kontrol eder.',
            color: 0x57F287,
            footer: { text: `Dashboard üzerinden ${access.user.username || 'Yetkili'} tarafından ayarlandı` },
            timestamp: new Date().toISOString()
          }]
        });
      } else {
        db.prepare('DELETE FROM kelime_oyun_ayar WHERE guild_id = ?').run(guildId);
      }
    }

    // English Word Game
    if (body.englishWord !== undefined) {
      if (body.englishWord.channelId) {
        db.prepare('INSERT OR REPLACE INTO english_word_game_ayar (guild_id, channel_id) VALUES (?, ?)').run(guildId, body.englishWord.channelId);
        
        // Send notification
        await sendChannelMessage(body.englishWord.channelId, {
          embeds: [{
            title: '📖 English Word Game Active!',
            description: 'The word chain game has been activated in this channel! Write a word starting with the **last letter** of the previous word. The bot verifies from a dictionary.',
            color: 0x5865F2,
            footer: { text: `Configured via Dashboard by ${access.user.username || 'Admin'}` },
            timestamp: new Date().toISOString()
          }]
        });
      } else {
        db.prepare('DELETE FROM english_word_game_ayar WHERE guild_id = ?').run(guildId);
      }
    }

    // Öneri Kanalı
    if (body.suggestionChannel !== undefined) {
      db.prepare('UPDATE guild_settings SET suggestion_channel_id = ?, suggestion_channel_enabled = ? WHERE guild_id = ?').run(
        body.suggestionChannel || null,
        body.suggestionChannel ? 1 : 0,
        guildId
      );
      
      // Send notification if channel is set
      if (body.suggestionChannel) {
        await sendChannelMessage(body.suggestionChannel, {
          embeds: [{
            title: '💡 Öneri Kanalı Aktif!',
            description: 'Bu kanal öneri kanalı olarak ayarlandı! Buraya yazacağınız her mesaj otomatik olarak bir öneri formatında embed\'e dönüştürülecek ve oylama tepkileri (✅ / ❌) eklenecektir.',
            color: 0xFEE75C,
            footer: { text: `Dashboard üzerinden ${access.user.username || 'Yetkili'} tarafından ayarlandı` },
            timestamp: new Date().toISOString()
          }]
        });
      }
    }

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    logDashboardAction(guildId, access.user.id, 'auto_systems_update', { fields: Object.keys(body) });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Auto systems update error:', error);
    return NextResponse.json({ error: 'Failed to update auto systems' }, { status: 500 });
  }
}
