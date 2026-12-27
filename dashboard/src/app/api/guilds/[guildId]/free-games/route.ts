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
    const row = db.prepare('SELECT channel_id FROM free_games_settings WHERE guild_id = ?').get(guildId);
    
    return NextResponse.json({ 
      settings: {
        channelId: row ? row.channel_id : ''
      }
    });
  } catch (error) {
    console.error('Failed to fetch free games settings:', error);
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
    const { channelId } = body;
    const db = getDatabase();

    if (channelId) {
        db.prepare('INSERT OR REPLACE INTO free_games_settings (guild_id, channel_id) VALUES (?, ?)').run(guildId, channelId);
        
        // Send notification to the channel
        await sendChannelMessage(channelId, {
          embeds: [{
            title: '🎮 Bedava Oyun Bildirimleri Aktif!',
            description: 'Bu kanal artık bedava oyun bildirimlerini alacaktır. Epic Games, Steam ve diğer platformlardaki ücretsiz oyunlar otomatik olarak burada paylaşılacaktır.',
            color: 0x5865F2,
            footer: { text: `Dashboard üzerinden ${session.user.username} tarafından ayarlandı` },
            timestamp: new Date().toISOString()
          }]
        });
    } else {
        db.prepare('DELETE FROM free_games_settings WHERE guild_id = ?').run(guildId);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update free games settings:', error);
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
    db.prepare('DELETE FROM free_games_settings WHERE guild_id = ?').run(guildId);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete free games settings:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
