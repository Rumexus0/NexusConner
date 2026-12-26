import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getDiscordUser } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';
import { PERMISSION_LEVELS } from '@/lib/security/config';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    
    // Get unique users from message_activity, voice_activity, and levels
    let usersMap = new Map();
    
    try {
      const msgs = db.prepare('SELECT user_id, SUM(count) as message_count FROM message_activity WHERE guild_id = ? GROUP BY user_id').all(guildId);
      msgs.forEach(m => usersMap.set(m.user_id, { id: m.user_id, messages: m.message_count || 0, voice: 0, level: 0 }));
    } catch(e) {}
    
    try {
      const voice = db.prepare('SELECT user_id, SUM(seconds) as total_time FROM voice_activity WHERE guild_id = ? GROUP BY user_id').all(guildId);
      voice.forEach(v => {
        if (usersMap.has(v.user_id)) {
          usersMap.get(v.user_id).voice = v.total_time || 0;
        } else {
          usersMap.set(v.user_id, { id: v.user_id, messages: 0, voice: v.total_time || 0, level: 0 });
        }
      });
    } catch(e) {}
    
    try {
      const levels = db.prepare('SELECT user_id, level FROM levels WHERE guild_id = ?').all(guildId);
      levels.forEach(l => {
        if (usersMap.has(l.user_id)) {
          usersMap.get(l.user_id).level = l.level;
        } else {
          usersMap.set(l.user_id, { id: l.user_id, messages: 0, voice: 0, level: l.level });
        }
      });
    } catch(e) {}
    
    // Enrich with discord info (username, avatar)
    const usersList = Array.from(usersMap.values());
    for (let i = 0; i < usersList.length; i++) {
      const uInfo = await getDiscordUser(usersList[i].id);
      if (uInfo) {
        usersList[i].username = uInfo.username;
        usersList[i].avatar = uInfo.avatar;
      }
    }
    
    return NextResponse.json({ users: usersList });
  } catch (error) {
    console.error('Users list error:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { system, targetId } = body;
    const db = getDatabase();
    let deletedCount = 0;

    switch (system) {
      case 'messages':
        try {
          if (targetId) {
            const r = db.prepare('DELETE FROM message_activity WHERE guild_id = ? AND user_id = ?').run(guildId, targetId);
            deletedCount = r.changes;
          } else {
            const r = db.prepare('DELETE FROM message_activity WHERE guild_id = ?').run(guildId);
            deletedCount = r.changes;
          }
        } catch (e) {}
        break;
      case 'voice':
        try {
          if (targetId) {
            const r = db.prepare('DELETE FROM voice_activity WHERE guild_id = ? AND user_id = ?').run(guildId, targetId);
            deletedCount = r.changes;
          } else {
            const r = db.prepare('DELETE FROM voice_activity WHERE guild_id = ?').run(guildId);
            deletedCount = r.changes;
          }
        } catch (e) {}
        break;
      case 'levels':
        try {
          if (targetId) {
            const r = db.prepare('DELETE FROM levels WHERE guild_id = ? AND user_id = ?').run(guildId, targetId);
            deletedCount = r.changes;
          } else {
            const r = db.prepare('DELETE FROM levels WHERE guild_id = ?').run(guildId);
            deletedCount = r.changes;
          }
        } catch (e) {}
        break;
      case 'ban_logs':
        try {
          const r = db.prepare('DELETE FROM ban_logs WHERE guild_id = ?').run(guildId);
          deletedCount = r.changes;
        } catch (e) {}
        break;
      case 'kick_logs':
        try {
          const r = db.prepare('DELETE FROM kick_logs WHERE guild_id = ?').run(guildId);
          deletedCount = r.changes;
        } catch (e) {}
        break;
      case 'factory_reset':
        if (!access.permissionLevel || access.permissionLevel < PERMISSION_LEVELS.ADMINISTRATOR) {
          return NextResponse.json({ error: 'Fabrika ayarlarına dönmek için yönetici yetkisi gereklidir.' }, { status: 403 });
        }
        try {
          const tables = [
            'guild_settings', 'roles', 'prefixes', 'welcome_settings', 'goodbye_settings',
            'command_settings', 'nsfw_settings', 'snipe_settings', 'ban_settings',
            'kick_settings', 'jail_rol', 'jail_gif', 'mute_settings', 'uyari_log',
            'uyari_muaf_kanal', 'free_games_settings', 'word_game_settings', 'custom_commands',
            'levels', 'voice_activity', 'message_activity', 'infazlar', 'ozel_oda_settings'
          ];
          tables.forEach(table => {
            try {
              db.prepare(`DELETE FROM ${table} WHERE guild_id = ?`).run(guildId);
            } catch(e) {}
          });
          
          db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
          deletedCount = 999;
        } catch (e) {}
        break;
      default:
        return NextResponse.json({ error: 'Geçersiz sistem' }, { status: 400 });
    }

    logDashboardAction(guildId, access.user.id, 'system_reset', { system, deletedCount });
    return NextResponse.json({ success: true, deletedCount });
  } catch (error) {
    console.error('Reset error:', error);
    return NextResponse.json({ error: 'Failed to reset' }, { status: 500 });
  }
}
