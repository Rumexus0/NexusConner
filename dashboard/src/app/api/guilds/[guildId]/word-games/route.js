import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getUserGuilds, hasAdminPermission, sendChannelMessage } from '@/lib/discord';
import { getDatabase } from '@/lib/database';

export async function GET(request, { params }) {
  const session = await getSession();
  if (!session.user || !session.tokens) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { guildId } = await params;

  try {
    const userGuilds = await getUserGuilds(session.tokens.access_token);
    const guild = userGuilds.find(g => g.id === guildId);
    
    if (!guild || !hasAdminPermission(guild.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = getDatabase();
    const trRow = db.prepare('SELECT channel_id FROM kelime_oyun_ayar WHERE guild_id = ?').get(guildId);
    const enRow = db.prepare('SELECT channel_id FROM english_word_game_ayar WHERE guild_id = ?').get(guildId);
    
    return NextResponse.json({ 
      settings: {
        trChannelId: trRow ? trRow.channel_id : '',
        enChannelId: enRow ? enRow.channel_id : ''
      }
    });
  } catch (error) {
    console.error('Failed to fetch word games settings:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const session = await getSession();
  if (!session.user || !session.tokens) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { guildId } = await params;

  try {
    const userGuilds = await getUserGuilds(session.tokens.access_token);
    const guild = userGuilds.find(g => g.id === guildId);
    
    if (!guild || !hasAdminPermission(guild.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { trChannelId, enChannelId } = body;
    const db = getDatabase();

    if (trChannelId) {
        db.prepare('INSERT OR REPLACE INTO kelime_oyun_ayar (guild_id, channel_id) VALUES (?, ?)').run(guildId, trChannelId);
        // Send notification
        await sendChannelMessage(trChannelId, {
          embeds: [{
            title: '📝 Kelime Türetmece Oyunu Aktif!',
            description: 'Bu kanalda kelime türetmece oyunu başlatıldı! Son kelimenin **son harfi** ile başlayan yeni bir kelime yazarak oynayabilirsiniz. Bot sözlükten kontrol eder.',
            color: 0x57F287,
            footer: { text: `Dashboard üzerinden ${session.user.username || 'Yetkili'} tarafından ayarlandı` },
            timestamp: new Date().toISOString()
          }]
        });
    } else {
        db.prepare('DELETE FROM kelime_oyun_ayar WHERE guild_id = ?').run(guildId);
    }
    
    if (enChannelId) {
        db.prepare('INSERT OR REPLACE INTO english_word_game_ayar (guild_id, channel_id) VALUES (?, ?)').run(guildId, enChannelId);
        // Send notification
        await sendChannelMessage(enChannelId, {
          embeds: [{
            title: '📖 English Word Game Active!',
            description: 'The word chain game has been activated in this channel! Write a word starting with the **last letter** of the previous word. The bot verifies from a dictionary.',
            color: 0x5865F2,
            footer: { text: `Configured via Dashboard by ${session.user.username || 'Admin'}` },
            timestamp: new Date().toISOString()
          }]
        });
    } else {
        db.prepare('DELETE FROM english_word_game_ayar WHERE guild_id = ?').run(guildId);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update word games settings:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const session = await getSession();
  if (!session.user || !session.tokens) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { guildId } = await params;

  try {
    const userGuilds = await getUserGuilds(session.tokens.access_token);
    const guild = userGuilds.find(g => g.id === guildId);
    
    if (!guild || !hasAdminPermission(guild.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = getDatabase();
    db.prepare('DELETE FROM kelime_oyun_ayar WHERE guild_id = ?').run(guildId);
    db.prepare('DELETE FROM english_word_game_ayar WHERE guild_id = ?').run(guildId);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete word games settings:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
