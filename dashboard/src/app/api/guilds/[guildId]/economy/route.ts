import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { logDashboardAction } from '@/lib/queries/logs';
import { getDiscordUser, getGuildMembers } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '25'), 100);
    const offset = (page - 1) * limit;
    
    // Economy users
    const users = db.prepare(`
      SELECT * FROM economy WHERE guild_id = ? ORDER BY balance DESC LIMIT ? OFFSET ?
    `).all(guildId, limit, offset);
    
    await getGuildMembers(guildId); // Tüm üyeleri bir kerede çek ve cache'e al
    
    // Fetch user info for each
    const usersWithProfiles = await Promise.all(users.map(async (u) => {
      let profile = null;
      try {
        profile = await getDiscordUser(u.user_id);
      } catch (e) {
        console.error(`Economy: Failed to fetch profile for ${u.user_id}`);
      }
      return { ...u, profile };
    }));
    
    const totalCount = db.prepare('SELECT COUNT(*) as count FROM economy WHERE guild_id = ?').get(guildId)?.count || 0;
    
    // Economy settings from guild_settings
    let economyConfig = {};
    try {
      const settings = db.prepare('SELECT economy_config FROM guild_settings WHERE guild_id = ?').get(guildId);
      if (settings?.economy_config) {
        economyConfig = JSON.parse(settings.economy_config);
      }
    } catch (e) {}
    
    return NextResponse.json({
      users: usersWithProfiles,
      totalCount,
      page,
      totalPages: Math.ceil(totalCount / limit),
      config: economyConfig
    });
  } catch (error) {
    console.error('Economy fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch economy data' }, { status: 500 });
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
    
    // Update economy config
    if (body.config) {
      db.prepare(`
        INSERT INTO guild_settings (guild_id, economy_config, updated_by, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(guild_id) DO UPDATE SET
          economy_config = excluded.economy_config,
          updated_by = excluded.updated_by,
          updated_at = excluded.updated_at
      `).run(guildId, JSON.stringify(body.config), access.user.id, Date.now());
    }
    
    // Update specific user balance
    if (body.userId && body.balance !== undefined) {
      db.prepare(`
        UPDATE economy SET balance = ? WHERE guild_id = ? AND user_id = ?
      `).run(body.balance, guildId, body.userId);
      
      logDashboardAction(guildId, access.user.id, 'economy_balance_update', {
        targetUser: body.userId,
        newBalance: body.balance
      });
    }
    
    // Send cache signal
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Economy update error:', error);
    return NextResponse.json({ error: 'Failed to update economy' }, { status: 500 });
  }
}
