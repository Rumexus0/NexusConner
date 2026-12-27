import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { logDashboardAction } from '@/lib/queries/logs';

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const body = await request.json();
    const { channelId } = body;
    
    if (!channelId) {
      return NextResponse.json({ error: 'channelId is required' }, { status: 400 });
    }

    const db = getDatabase();

    // Ensure dashboard_actions table exists
    db.prepare(`
      CREATE TABLE IF NOT EXISTS dashboard_actions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        action TEXT NOT NULL,
        data TEXT,
        user_id TEXT,
        channel_id TEXT,
        created_at INTEGER NOT NULL,
        processed INTEGER DEFAULT 0
      )
    `).run();
    
    // Insert start_hg action into the queue
    db.prepare(
      'INSERT INTO dashboard_actions (guild_id, action, data, user_id, channel_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      guildId,
      'start_hg',
      JSON.stringify({}),
      access.user.id,
      channelId,
      Date.now()
    );

    // Log the action
    logDashboardAction(guildId, access.user.id, 'hunger_games_start', {
      channelId
    });

    return NextResponse.json({ success: true, message: 'Hunger Games start request queued' });
  } catch (error) {
    console.error('Hunger Games start error:', error);
    return NextResponse.json({ error: 'Failed to start Hunger Games' }, { status: 500 });
  }
}
