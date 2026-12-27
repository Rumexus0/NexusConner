import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { logDashboardAction } from '@/lib/queries/logs';
import { getDiscordUser, getGuildMembers, getGuildRoles } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    
    // Warnings
    const warnings = db.prepare(`
      SELECT * FROM warnings WHERE guild_id = ? ORDER BY created_at DESC LIMIT 50
    `).all(guildId);
    
    await getGuildMembers(guildId); // Tüm üyeleri bir kerede çek ve cache'e al
    
    const warningsWithProfiles = await Promise.all(warnings.map(async (w) => {
      let profile = null;
      let modProfile = null;
      try { profile = await getDiscordUser(w.user_id); } catch(e) {}
      try { modProfile = await getDiscordUser(w.moderator_id); } catch(e) {}
      return { ...w, profile, modProfile };
    }));
    
    // Active jails
    const jails = db.prepare(`
      SELECT * FROM jail WHERE guild_id = ? AND active = 1 ORDER BY start_time DESC
    `).all(guildId);
    
    const jailsWithProfiles = await Promise.all(jails.map(async (j) => {
      let profile = null;
      let modProfile = null;
      try { profile = await getDiscordUser(j.user_id); } catch(e) {}
      try { modProfile = await getDiscordUser(j.moderator_id); } catch(e) {}
      return { ...j, profile, modProfile };
    }));
    
    // Mute settings
    let muteRole = null;
    try {
      const muteSettingsRow = db.prepare('SELECT mute_role_id FROM mute_settings WHERE guild_id = ?').get(guildId);
      if (muteSettingsRow && muteSettingsRow.mute_role_id) {
          muteRole = { role_id: muteSettingsRow.mute_role_id };
      }
    } catch (e) {}
    
    // Jail settings
    let jailRole = null;
    try {
      jailRole = db.prepare('SELECT * FROM jail_rol WHERE guild_id = ?').get(guildId);
    } catch (e) {}
    
    // Ban settings
    let banSettings = null;
    try {
      banSettings = db.prepare('SELECT * FROM ban_settings WHERE guild_id = ?').get(guildId);
    } catch (e) {}
    
    // Kick settings
    let kickSettings = null;
    try {
      kickSettings = db.prepare('SELECT * FROM kick_settings WHERE guild_id = ?').get(guildId);
    } catch (e) {}
    
    // Jail GIF
    let jailGif = null;
    try {
      jailGif = db.prepare('SELECT gif_url FROM jail_gif WHERE guild_id = ?').get(guildId);
    } catch (e) {}
    
    // Server Roles
    let serverRoles = [];
    try {
      serverRoles = await getGuildRoles(guildId);
    } catch (e) {}

    return NextResponse.json({
      warnings: warningsWithProfiles,
      jails: jailsWithProfiles,
      serverRoles,
      config: {
        muteRole,
        jailRole,
        banSettings,
        kickSettings,
        jailGifUrl: jailGif?.gif_url || ''
      }
    });
  } catch (error) {
    console.error('Moderation fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch moderation data' }, { status: 500 });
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
    
    // Update ban settings
    if (body.banSettings) {
      const bs = body.banSettings;
      db.prepare(`
        INSERT OR REPLACE INTO ban_settings (guild_id, ban_limit, ban_limit_duration, ban_role_id, ban_confirm, ban_reason_required, ban_gif_url)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(guildId, bs.ban_limit || 0, bs.ban_limit_duration || 3600, bs.ban_role_id || null, bs.ban_confirm ?? 1, bs.ban_reason_required ?? 0, bs.ban_gif_url || null);
    }
    
    // Update kick settings
    if (body.kickSettings) {
      const ks = body.kickSettings;
      db.prepare(`
        INSERT OR REPLACE INTO kick_settings (guild_id, kick_limit, kick_limit_duration, kick_role_id, kick_gif_url)
        VALUES (?, ?, ?, ?, ?)
      `).run(guildId, ks.kick_limit || 0, ks.kick_limit_duration || 3600, ks.kick_role_id || null, ks.kick_gif_url || null);
    }
    
    // Update jail role
    if (body.jailRoleId !== undefined) {
      if (body.jailRoleId) {
        db.prepare('INSERT OR REPLACE INTO jail_rol (guild_id, role_id) VALUES (?, ?)').run(guildId, body.jailRoleId);
      } else {
        db.prepare('DELETE FROM jail_rol WHERE guild_id = ?').run(guildId);
      }
    }
    
    // Update jail gif
    if (body.jailGifUrl !== undefined) {
      if (body.jailGifUrl) {
        db.prepare('INSERT OR REPLACE INTO jail_gif (guild_id, gif_url) VALUES (?, ?)').run(guildId, body.jailGifUrl);
      } else {
        db.prepare('DELETE FROM jail_gif WHERE guild_id = ?').run(guildId);
      }
    }
    
    // Update mute role
    if (body.muteRoleId !== undefined) {
      db.prepare('INSERT OR IGNORE INTO mute_settings (guild_id, mute_role_id) VALUES (?, ?)').run(guildId, '');
      if (body.muteRoleId) {
        db.prepare('UPDATE mute_settings SET mute_role_id = ? WHERE guild_id = ?').run(body.muteRoleId, guildId);
      } else {
        db.prepare('UPDATE mute_settings SET mute_role_id = ? WHERE guild_id = ?').run('', guildId);
      }
    }
    
    // Send cache signal
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    
    logDashboardAction(guildId, access.user.id, 'moderation_update', {
      fields: Object.keys(body)
    });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Moderation update error:', error);
    return NextResponse.json({ error: 'Failed to update moderation settings' }, { status: 500 });
  }
}
