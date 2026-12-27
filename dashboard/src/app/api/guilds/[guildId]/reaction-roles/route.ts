import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/database';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildRoles, getGuildChannels, getGuildEmojis, addMessageReaction } from '@/lib/discord';

export async function GET(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const db = getDatabase();
    
    let activeRoles = [];
    try {
      activeRoles = db.prepare(`
        SELECT r.*, m.channel_id 
        FROM tepki_roller r 
        LEFT JOIN tepki_rol_mesajlar m ON r.message_id = m.message_id AND r.guild_id = m.guild_id 
        WHERE r.guild_id = ?
      `).all(guildId);
    } catch (e) {
      console.error('Error fetching reaction roles:', e);
    }

    const roles = await getGuildRoles(guildId);
    const channels = await getGuildChannels(guildId);
    const textChannels = channels.filter(c => c.type === 0 || c.type === 5); // Text or Announcement
    const emojis = await getGuildEmojis(guildId);

    return NextResponse.json({
      activeRoles,
      roles: roles.map(r => ({ id: r.id, name: r.name })),
      channels: textChannels.map(c => ({ id: c.id, name: c.name })),
      emojis: emojis.map(e => ({ id: e.id, name: e.name, animated: e.animated }))
    });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const body = await request.json();
    const db = getDatabase();

    if (!body.channelId || !body.messageId || !body.emoji || !body.roleId) {
      return NextResponse.json({ error: 'Tüm alanları doldurmanız gerekmektedir.' }, { status: 400 });
    }

    // Determine emoji format. For custom emoji: name:id, for normal emoji: just the unicode
    let formattedEmoji = body.emoji;
    if (body.emojiId) {
      formattedEmoji = `${body.emojiName}:${body.emojiId}`;
    }

    // Check if mapping already exists
    const existing = db.prepare('SELECT * FROM tepki_roller WHERE message_id = ? AND emoji = ?').get(body.messageId, formattedEmoji);
    if (existing) {
      return NextResponse.json({ error: 'Bu mesajda bu emoji için zaten bir rol atanmış.' }, { status: 400 });
    }

    // 1. Ensure message is tracked in tepki_rol_mesajlar
    const msgTrack = db.prepare('SELECT * FROM tepki_rol_mesajlar WHERE message_id = ?').get(body.messageId);
    if (!msgTrack) {
      db.prepare('INSERT INTO tepki_rol_mesajlar (guild_id, channel_id, message_id) VALUES (?, ?, ?)').run(guildId, body.channelId, body.messageId);
    }

    // 2. Add mapping
    db.prepare('INSERT INTO tepki_roller (guild_id, message_id, emoji, role_id) VALUES (?, ?, ?, ?)').run(guildId, body.messageId, formattedEmoji, body.roleId);

    // 3. Try adding the reaction to the message
    await addMessageReaction(body.channelId, body.messageId, formattedEmoji);

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID gereklidir' }, { status: 400 });
    }

    const db = getDatabase();

    db.prepare('DELETE FROM tepki_roller WHERE id = ? AND guild_id = ?').run(id, guildId);
    
    // We could clean up tepki_rol_mesajlar if it has no roles left, but it's fine to leave it

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
