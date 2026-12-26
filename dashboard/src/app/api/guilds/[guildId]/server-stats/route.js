import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/database';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildChannels } from '@/lib/discord';

export async function GET(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const db = getDatabase();
    
    // Get server stats settings
    let stats = null;
    try {
      stats = db.prepare('SELECT * FROM server_stats WHERE guild_id = ?').get(guildId);
    } catch (e) {
      console.error('Error fetching server stats:', e);
    }

    // Get channels for dropdowns
    const channels = await getGuildChannels(guildId);
    // Sadece ses kanalları (type 2) seçilebilsin, çünkü metin kanallarında Discord otomatik tire (-) koyar
    const voiceChannels = channels.filter(c => c.type === 2);
    const categories = channels.filter(c => c.type === 4);

    return NextResponse.json({
      settings: stats ? {
        categoryId: stats.category_id || null,
        memberChannelId: stats.member_channel_id || null,
        statusChannelId: stats.status_channel_id || null
      } : {
        categoryId: null,
        memberChannelId: null,
        statusChannelId: null
      },
      categories: categories.map(c => ({ id: c.id, name: c.name })),
      channels: voiceChannels.map(c => ({ id: c.id, name: c.name, type: c.type }))
    });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const body = await request.json();
    const db = getDatabase();

    // Check if entry exists
    const existing = db.prepare('SELECT * FROM server_stats WHERE guild_id = ?').get(guildId);

    if (existing) {
      db.prepare(`
        UPDATE server_stats SET
          category_id = ?,
          member_channel_id = ?,
          status_channel_id = ?
        WHERE guild_id = ?
      `).run(
        body.categoryId || null,
        body.memberChannelId || null,
        body.statusChannelId || null,
        guildId
      );
    } else {
      db.prepare(`
        INSERT INTO server_stats (
          guild_id, category_id, member_channel_id, status_channel_id
        ) VALUES (?, ?, ?, ?)
      `).run(
        guildId,
        body.categoryId || null,
        body.memberChannelId || null,
        body.statusChannelId || null
      );
    }

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
