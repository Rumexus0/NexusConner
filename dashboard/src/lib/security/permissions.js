/**
 * ============================================================================
 * PERMISSION SYSTEM — Rol Tabanlı Yetkilendirme (RBAC)
 * ============================================================================
 * 
 * Sunucu ayarlarında kimin hangi işlemleri yapabileceğini belirler.
 * OWASP: A1:2021 — Broken Access Control koruması.
 * ============================================================================
 */

import { PERMISSION_LEVELS, DISCORD_PERMISSIONS } from './config.js';
import { logSecurityAlert } from './auditLogger.js';
import { getUserGuilds } from '../discord.js';

/**
 * Kullanıcının guild'deki permission seviyesini hesaplar.
 * 
 * @param {Object} guild - Discord API'den alınan guild objesi
 * @returns {number} - PERMISSION_LEVELS (0, 1, 2, 3)
 */
export function calculatePermissionLevel(guild) {
  if (!guild || !guild.permissions) return PERMISSION_LEVELS.VIEWER;

  // Sunucu sahibi kontrolü
  if (guild.owner) return PERMISSION_LEVELS.OWNER;

  const perms = BigInt(guild.permissions);

  // Administrator yetkisi
  if ((perms & DISCORD_PERMISSIONS.ADMINISTRATOR) === DISCORD_PERMISSIONS.ADMINISTRATOR) {
    return PERMISSION_LEVELS.ADMINISTRATOR;
  }

  // Manage Guild yetkisi de Admin sayılır
  if ((perms & DISCORD_PERMISSIONS.MANAGE_GUILD) === DISCORD_PERMISSIONS.MANAGE_GUILD) {
    return PERMISSION_LEVELS.ADMINISTRATOR;
  }

  // Moderasyon yetkileri
  if (
    (perms & DISCORD_PERMISSIONS.MANAGE_CHANNELS) === DISCORD_PERMISSIONS.MANAGE_CHANNELS ||
    (perms & DISCORD_PERMISSIONS.MANAGE_ROLES) === DISCORD_PERMISSIONS.MANAGE_ROLES ||
    (perms & DISCORD_PERMISSIONS.MODERATE_MEMBERS) === DISCORD_PERMISSIONS.MODERATE_MEMBERS ||
    (perms & DISCORD_PERMISSIONS.KICK_MEMBERS) === DISCORD_PERMISSIONS.KICK_MEMBERS ||
    (perms & DISCORD_PERMISSIONS.BAN_MEMBERS) === DISCORD_PERMISSIONS.BAN_MEMBERS
  ) {
    return PERMISSION_LEVELS.MODERATOR;
  }

  return PERMISSION_LEVELS.VIEWER;
}

/**
 * Erişimi doğrular. CheckGuildAccess'in yerine daha güvenli versiyon.
 * 
 * @param {string} guildId - Guild ID
 * @param {Object} session - Mevcut session (iron-session)
 * @param {number} requiredLevel - Gerekli olan minimum yetki seviyesi
 * @param {string} ipAddress - Client IP (alarm için)
 * @returns {Object} - { hasAccess: boolean, error: string, status: number, guild: Object|null }
 */
export async function verifyGuildAccess(guildId, session, requiredLevel = PERMISSION_LEVELS.VIEWER, ipAddress = '0.0.0.0') {
  if (!session || !session.user || !session.tokens) {
    return { hasAccess: false, error: 'Unauthorized', status: 401, guild: null };
  }

  try {
    const userGuilds = await getUserGuilds(session.tokens.access_token);
    const targetGuild = userGuilds.find(g => g.id === guildId);

    if (!targetGuild) {
      logSecurityAlert('idor_attempt', ipAddress, 'Kullanıcının üyesi olmadığı bir guild id sine erişim denemesi (IDOR)', {
        targetGuildId: guildId,
        userId: session.user.id
      });
      return { hasAccess: false, error: 'Guild not found', status: 404, guild: null };
    }

    const currentLevel = calculatePermissionLevel(targetGuild);

    if (currentLevel < requiredLevel) {
      logSecurityAlert('privilege_escalation_attempt', ipAddress, 'Yetersiz yetkiyle endpoint erişim denemesi', {
        targetGuildId: guildId,
        userId: session.user.id,
        currentLevel,
        requiredLevel
      });
      return { hasAccess: false, error: 'Insufficient permissions', status: 403, guild: null };
    }

    return { hasAccess: true, error: null, status: 200, guild: targetGuild, permissionLevel: currentLevel };
  } catch (error) {
    if (error.message === '401_UNAUTHORIZED') {
      return { hasAccess: false, error: 'Session expired', status: 401, guild: null };
    }
    console.error('[SECURITY] Permission doğrulama hatası:', error);
    return { hasAccess: false, error: 'Failed to verify permissions', status: 500, guild: null };
  }
}
