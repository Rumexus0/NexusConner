import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { logDashboardAction } from '@/lib/queries/logs';

const DISCORD_API = 'https://discord.com/api/v10';

// Give/Take a role to/from a user
export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const body = await request.json();
    const { action, userId, roleId } = body;
    
    if (!roleId) {
      return NextResponse.json({ error: 'roleId is required' }, { status: 400 });
    }
    
    if ((action === 'give' || action === 'take') && !userId) {
      return NextResponse.json({ error: 'userId is required for this action' }, { status: 400 });
    }
    
    if (action === 'give') {
      // Give role
      const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${userId}/roles/${roleId}`, {
        method: 'PUT',
        headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error('Give role failed:', res.status, errorText);
        return NextResponse.json({ error: 'Rol verilirken hata oluştu' }, { status: res.status });
      }
      
      logDashboardAction(guildId, access.user.id, 'role_give', { userId, roleId });
      return NextResponse.json({ success: true, message: 'Rol verildi' });
      
    } else if (action === 'take') {
      // Take role
      const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${userId}/roles/${roleId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error('Take role failed:', res.status, errorText);
        return NextResponse.json({ error: 'Rol alınırken hata oluştu' }, { status: res.status });
      }
      
      logDashboardAction(guildId, access.user.id, 'role_take', { userId, roleId });
      return NextResponse.json({ success: true, message: 'Rol alındı' });
      
    } else if (action === 'remove_from_everyone') {
      // Queue this as a dashboard action for the bot to handle
      const db = getDatabase();
      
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
      
      db.prepare(
        'INSERT INTO dashboard_actions (guild_id, action, data, user_id, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(
        guildId,
        'remove_role_everyone',
        JSON.stringify({ roleId }),
        access.user.id,
        Date.now()
      );
      
      logDashboardAction(guildId, access.user.id, 'role_remove_everyone', { roleId });
      return NextResponse.json({ success: true, message: 'Rol herkesten alma işlemi kuyruğa alındı. Bot arka planda işleyecek.' });
      
    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Role manage error:', error);
    return NextResponse.json({ error: 'Failed to manage role' }, { status: 500 });
  }
}
