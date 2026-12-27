import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { logDashboardAction } from '@/lib/queries/logs';
import { getDiscordUser, getGuildMembers, getGuildChannels, getGuildRoles } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    
    // Level users
    const users = db.prepare(`
      SELECT * FROM levels WHERE guild_id = ? ORDER BY xp DESC LIMIT 50
    `).all(guildId);
    
    await getGuildMembers(guildId); // Tüm üyeleri bir kerede çek ve cache'e al
    
    const usersWithProfiles = await Promise.all(users.map(async (u) => {
      let profile = null;
      try { profile = await getDiscordUser(u.user_id); } catch(e) {}
      return { ...u, profile };
    }));
    
    // Level config from guild_settings
    let levelConfig = {};
    try {
      const settings = db.prepare('SELECT level_config FROM guild_settings WHERE guild_id = ?').get(guildId);
      if (settings?.level_config) {
        levelConfig = JSON.parse(settings.level_config);
      }
    } catch (e) {}
    
    // Level settings (announce channel)
    let announceChannelId = null;
    try {
      const lvlSettings = db.prepare('SELECT announce_channel_id FROM level_settings WHERE guild_id = ?').get(guildId);
      announceChannelId = lvlSettings?.announce_channel_id || null;
    } catch (e) {}
    
    // Level rewards
    let rewards = [];
    try {
      rewards = db.prepare('SELECT * FROM level_rewards WHERE guild_id = ? ORDER BY level ASC').all(guildId);
    } catch (e) {}
    
    // Server Roles & Channels
    let serverRoles = [];
    let channels = [];
    try {
      serverRoles = await getGuildRoles(guildId);
      const rawChannels = await getGuildChannels(guildId);
      channels = rawChannels.filter(c => c.type === 0 || c.type === 5).map(c => ({ id: c.id, name: c.name, type: c.type }));
    } catch (e) {}

    return NextResponse.json({
      users: usersWithProfiles,
      config: levelConfig,
      rewards,
      serverRoles,
      channels,
      announceChannelId
    });
  } catch (error) {
    console.error('Levels fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch levels data' }, { status: 500 });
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

    // Update level announce channel
    if (body.announceChannelId !== undefined || body.announce_channel_id !== undefined) {
      const chId = body.announceChannelId !== undefined ? body.announceChannelId : body.announce_channel_id;
      if (chId) {
        db.prepare(`
          INSERT INTO level_settings (guild_id, announce_channel_id)
          VALUES (?, ?)
          ON CONFLICT(guild_id) DO UPDATE SET announce_channel_id = excluded.announce_channel_id
        `).run(guildId, chId);
      } else {
        db.prepare('UPDATE level_settings SET announce_channel_id = NULL WHERE guild_id = ?').run(guildId);
      }
    }
    
    // Update level config
    if (body.config) {
      db.prepare(`
        INSERT INTO guild_settings (guild_id, level_config, updated_by, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(guild_id) DO UPDATE SET
          level_config = excluded.level_config,
          updated_by = excluded.updated_by,
          updated_at = excluded.updated_at
      `).run(guildId, JSON.stringify(body.config), access.user.id, Date.now());
    }
    
    // Add/update level reward
    if (body.reward) {
      db.prepare(`
        INSERT INTO level_rewards (guild_id, level, role_id, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(guild_id, level) DO UPDATE SET role_id = excluded.role_id
      `).run(guildId, body.reward.level, body.reward.role_id, Date.now());
    }
    
    // Delete level reward
    if (body.deleteRewardLevel) {
      db.prepare('DELETE FROM level_rewards WHERE guild_id = ? AND level = ?').run(guildId, body.deleteRewardLevel);
    }
    
    // Update user level and xp
    if (body.editUser) {
      db.prepare(`
        INSERT INTO levels (guild_id, user_id, xp, level, last_updated)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(guild_id, user_id) DO UPDATE SET
          xp = excluded.xp,
          level = excluded.level,
          last_updated = excluded.last_updated
      `).run(guildId, body.editUser.user_id, body.editUser.xp, body.editUser.level, Date.now());
    }
    
    // Send cache signal
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    
    logDashboardAction(guildId, access.user.id, 'levels_update', {
      fields: Object.keys(body)
    });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Levels update error:', error);
    return NextResponse.json({ error: 'Failed to update levels' }, { status: 500 });
  }
}
