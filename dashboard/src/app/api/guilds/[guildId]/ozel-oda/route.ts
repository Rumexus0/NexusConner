import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getUserGuilds, hasAdminPermission } from '@/lib/discord';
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
    const settings = db.prepare('SELECT category_id, join_channel_id FROM ozel_oda_ayar WHERE guild_id = ?').get(guildId);
    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Failed to fetch ozel oda settings:', error);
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
    const { categoryId, joinChannelId } = body;

    const db = getDatabase();
    db.prepare('INSERT OR REPLACE INTO ozel_oda_ayar (guild_id, category_id, join_channel_id) VALUES (?, ?, ?)').run(guildId, categoryId, joinChannelId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update ozel oda settings:', error);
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
    db.prepare('DELETE FROM ozel_oda_ayar WHERE guild_id = ?').run(guildId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete ozel oda settings:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
