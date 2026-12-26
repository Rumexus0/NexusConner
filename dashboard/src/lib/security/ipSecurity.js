/**
 * ============================================================================
 * IP SECURITY — IP Ban, Whitelist ve Proxy Yönetimi
 * ============================================================================
 * 
 * Kötü niyetli IP adreslerini geçici veya kalıcı olarak engeller.
 * Whitelist ile güvenilir IP'leri muaf tutar.
 * Middleware tarafından her istekte kontrol edilir.
 * ============================================================================
 */

import { getDatabase } from '../database.js';
import { IP_SECURITY_CONFIG } from './config.js';
import { logSecurityAlert } from './auditLogger.js';

/**
 * IP'nin yasaklı olup olmadığını kontrol eder.
 * 
 * @param {string} ipAddress - Kontrol edilecek IP adresi
 * @returns {Object} - { isBanned: boolean, isTemp: boolean, expiresAt: number|null, reason: string|null }
 */
export function checkIpBan(ipAddress) {
  if (!ipAddress) return { isBanned: false };

  const db = getDatabase();
  const now = Date.now();

  try {
    // Önce Whitelist'te var mı kontrol et
    const isWhitelisted = db.prepare('SELECT 1 FROM ip_whitelist WHERE ip_address = ?').get(ipAddress);
    if (isWhitelisted) {
      return { isBanned: false };
    }

    // Yasak listesinde var mı kontrol et
    const banRecord = db.prepare('SELECT * FROM ip_bans WHERE ip_address = ?').get(ipAddress);
    
    if (!banRecord) {
      return { isBanned: false };
    }

    // Kalıcı yasak ise
    if (banRecord.ban_type === 'permanent') {
      return {
        isBanned: true,
        isTemp: false,
        expiresAt: null,
        reason: banRecord.reason
      };
    }

    // Geçici yasak ise süresi dolmuş mu kontrol et
    if (banRecord.ban_type === 'temp') {
      if (now > banRecord.expires_at) {
        // Süresi dolmuş, yasağı kaldır
        db.prepare('DELETE FROM ip_bans WHERE id = ?').run(banRecord.id);
        return { isBanned: false };
      }

      return {
        isBanned: true,
        isTemp: true,
        expiresAt: banRecord.expires_at,
        reason: banRecord.reason
      };
    }

    return { isBanned: false };
  } catch (error) {
    console.error('[SECURITY] IP Ban kontrol hatası:', error.message);
    // Güvenlik sisteminin çökmesi durumunda default olarak engelleme (fail-open)
    // DDoS anında sistemin çökmesini engellemek için
    return { isBanned: false };
  }
}

/**
 * IP adresini kalıcı olarak yasaklar (Permanent Ban).
 * 
 * @param {string} ipAddress - Yasaklanacak IP
 * @param {string} reason - Yasaklama sebebi
 * @param {string} createdBy - Yasaklayan kişi/sistem
 */
export function applyPermanentBan(ipAddress, reason, createdBy = 'system') {
  if (!ipAddress) return;

  const db = getDatabase();
  const now = Date.now();

  try {
    // Whitelist kontrolü
    const isWhitelisted = db.prepare('SELECT 1 FROM ip_whitelist WHERE ip_address = ?').get(ipAddress);
    if (isWhitelisted) {
      logSecurityAlert('ban_failed_whitelisted', ipAddress, 'Whitelistteki IP yasaklanamaz', { reason });
      return false;
    }

    db.prepare(`
      INSERT OR REPLACE INTO ip_bans (ip_address, ban_type, reason, banned_at, expires_at, created_by)
      VALUES (?, 'permanent', ?, ?, NULL, ?)
    `).run(ipAddress, reason, now, createdBy);

    logSecurityAlert('permanent_ban_applied', ipAddress, 'IP kalıcı olarak yasaklandı', { reason, createdBy });
    return true;
  } catch (error) {
    console.error('[SECURITY] Permanent Ban hatası:', error.message);
    return false;
  }
}

/**
 * IP'nin daha önceki yasaklanma sayısını kontrol edip eşik aşılmışsa permanent ban'a dönüştürür.
 * Değilse geçici yasak uygular.
 * 
 * @param {string} ipAddress - Yasaklanacak IP
 * @param {string} reason - Yasaklama sebebi
 */
export function applyProgressiveBan(ipAddress, reason) {
  if (!ipAddress) return;

  const db = getDatabase();
  const now = Date.now();

  try {
    const existingBan = db.prepare('SELECT violation_count FROM ip_bans WHERE ip_address = ?').get(ipAddress);
    const violations = existingBan ? existingBan.violation_count + 1 : 1;

    // Eşik aşıldıysa kalıcı ban uygula
    if (violations >= IP_SECURITY_CONFIG.permanentBanThreshold) {
      applyPermanentBan(ipAddress, `Tekrarlayan ihlaller (${violations} kez). Son sebep: ${reason}`, 'system_progressive');
      return;
    }

    // Geçici ban uygula (süreyi katlayarak artırabiliriz, şimdilik sabit config)
    const expiresAt = now + (IP_SECURITY_CONFIG.tempBanDurationMs * violations); // İhlal sayısına göre süre katlanır

    db.prepare(`
      INSERT OR REPLACE INTO ip_bans (ip_address, ban_type, reason, violation_count, banned_at, expires_at, created_by)
      VALUES (?, 'temp', ?, ?, ?, ?, 'system')
    `).run(ipAddress, reason, violations, now, expiresAt);

    logSecurityAlert('temp_ban_applied', ipAddress, `IP geçici olarak yasaklandı (İhlal: ${violations})`, { 
      reason, 
      expiresAt: new Date(expiresAt).toISOString() 
    });

  } catch (error) {
    console.error('[SECURITY] Progressive Ban hatası:', error.message);
  }
}
