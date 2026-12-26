import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    
    // Fetch voice channels from Discord API (type 2 is Voice)
    const channels = await getGuildChannels(guildId);
    const voiceChannels = channels.filter(c => c.type === 2);
    
    let currentChannelId = null;
    try {
      const row = db.prepare('SELECT channel_id FROM oto_ses WHERE guild_id = ?').get(guildId);
      currentChannelId = row?.channel_id || null;
    } catch (e) {
      // Tablo henüz yoksa veya boşsa
    }
    
    return NextResponse.json({
      voiceChannels: voiceChannels.map(c => ({ id: c.id, name: c.name })),
      currentChannelId
    });
  } catch (error) {
    console.error('Oto ses fetch error:', error);
    return NextResponse.json({ error: 'Veriler alınamadı' }, { status: 500 });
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
    
    if (body.channel_id) {
      db.prepare('INSERT OR REPLACE INTO oto_ses (guild_id, channel_id) VALUES (?, ?)').run(guildId, body.channel_id);
    } else {
      db.prepare('DELETE FROM oto_ses WHERE guild_id = ?').run(guildId);
    }
    
    logDashboardAction(guildId, access.user.id, 'settings_update', {
      type: 'oto_ses',
      channel_id: body.channel_id || null
    });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Oto ses update error:', error);
    return NextResponse.json({ error: 'Ayarlar güncellenemedi' }, { status: 500 });
  }
}
