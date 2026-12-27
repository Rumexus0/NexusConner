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
    const { action } = body; // 'setup' or 'remove'
    
    if (!action || !['setup', 'remove'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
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
    
    const actionName = action === 'setup' ? 'setup_logs' : 'remove_logs';
    
    db.prepare(
      'INSERT INTO dashboard_actions (guild_id, action, data, user_id, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      guildId,
      actionName,
      JSON.stringify({}),
      access.user.id,
      Date.now()
    );
    
    logDashboardAction(guildId, access.user.id, actionName, {});
    
    const message = action === 'setup' 
      ? 'Log kanalları kurulumu kuyruğa alındı. Bot arka planda kanalları oluşturacak.'
      : 'Log kanalları kaldırma işlemi kuyruğa alındı. Bot arka planda kanalları silecek.';
    
    return NextResponse.json({ success: true, message });
  } catch (error) {
    console.error('Bot logs setup error:', error);
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
  }
}
