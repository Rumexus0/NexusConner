/**
 * ============================================================================
 * ANOMALY DETECTOR — Anomali ve Saldırı Tespit Sistemi
 * ============================================================================
 * 
 * Sistemdeki anormal aktiviteleri izler ve alarm üretir.
 * - Çok fazla hatalı login denemesi
 * - Aynı hesabın farklı IP'lerden eşzamanlı kullanılması
 * - Hızlı API tüketimi (DDoS / Scraper tespiti)
 * - Güvenlik zafiyeti tarama tespiti (Bilinmeyen endpointler)
 * 
 * OWASP: A9:2021 — Security Logging and Monitoring Failures
 * ============================================================================
 */

import { getDatabase } from '../database.js';
import { ANOMALY_CONFIG, IP_SECURITY_CONFIG } from './config.js';
import { logSecurityAlert } from './auditLogger.js';

/**
 * Bilinmeyen endpoint taraması tespiti.
 * Bir IP çok fazla 404 sayfasına (özellikle admin/wp-admin gibi) erişiyorsa saldırgan olabilir.
 * 
 * @param {string} ipAddress - İstek yapan IP
 * @param {string} path - Erişilmeye çalışılan endpoint
 */
export function checkUnknownEndpointScan(ipAddress, path) {
  // Şimdilik middleware'den tetiklenecek
  // DB üzerinden 404 count analizi yapılabilir
  const db = getDatabase();
  const now = Date.now();
  
  try {
    // Son X dakikadaki 404 isteklerini say
    const count = db.prepare(`
      SELECT COUNT(*) as c FROM rate_limit_violations 
      WHERE ip_address = ? AND limit_type = 'unknown_endpoint' AND created_at > ?
    `).get(ipAddress, now - ANOMALY_CONFIG.unknownEndpointWindowMs)?.c || 0;

    // Yeni ihlali ekle
    db.prepare(`
      INSERT INTO rate_limit_violations (ip_address, endpoint, limit_type, request_count, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(ipAddress, path, 'unknown_endpoint', 1, now);

    if (count + 1 >= ANOMALY_CONFIG.unknownEndpointThreshold) {
      logSecurityAlert('vulnerability_scan_detected', ipAddress, 'Bilinmeyen endpoint taraması tespit edildi', {
        threshold: ANOMALY_CONFIG.unknownEndpointThreshold,
        recentPath: path
      });
      
      // IP'yi geçici banla (IP_SECURITY modülüne bağlanabilir)
      applyTempBan(ipAddress, 'vulnerability_scan_detected');
    }
  } catch (error) {
    console.error('[ANOMALY] Bilinmeyen endpoint kontrolü hatası:', error.message);
  }
}

/**
 * Farklı IP'lerden (coğrafi anomali) giriş kontrolü.
 * Session hijacking veya account sharing tespiti için.
 * 
 * @param {string} userId - Discord User ID
 * @param {string} ipAddress - Mevcut IP
 */
export function checkMultiIpAccess(userId, ipAddress) {
  if (!userId) return;
  
  const db = getDatabase();
  const now = Date.now();
  const windowStart = now - ANOMALY_CONFIG.multiIPWindowMs;
  
  try {
    const uniqueIps = db.prepare(`
      SELECT DISTINCT ip_address FROM active_sessions
      WHERE user_id = ? AND last_activity > ?
    `).all(userId, windowStart);
    
    // IP listesinde mevcut IP yoksa varsayımsal olarak ekle (yeni oturum açılıyor olabilir)
    const ipList = uniqueIps.map(row => row.ip_address);
    if (!ipList.includes(ipAddress)) {
      ipList.push(ipAddress);
    }
    
    if (ipList.length >= ANOMALY_CONFIG.multiIPThreshold) {
      logSecurityAlert('multi_ip_access', ipAddress, `Hesap kısa sürede ${ipList.length} farklı IP'den kullanıldı`, {
        userId,
        ips: ipList
      });
      
      // Burada tüm oturumlar düşürülebilir (session invalidation)
      // revokeAllUserSessions(userId);
    }
  } catch (error) {
    console.error('[ANOMALY] IP kontrolü hatası:', error.message);
  }
}

/**
 * IP'yi geçici olarak engeller (ipSecurity.js işlevi, burada direkt DB bağlantısı ile yapılıyor).
 * Döngüsel bağımlılığı önlemek için burada basit implementasyon kullanılmıştır.
 * 
 * @param {string} ipAddress - Yasaklanacak IP
 * @param {string} reason - Yasaklama sebebi
 */
function applyTempBan(ipAddress, reason) {
  const db = getDatabase();
  const now = Date.now();
  const expiresAt = now + IP_SECURITY_CONFIG.tempBanDurationMs;
  
  try {
    db.prepare(`
      INSERT OR REPLACE INTO ip_bans (ip_address, ban_type, reason, banned_at, expires_at, created_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(ipAddress, 'temp', reason, now, expiresAt, 'system_anomaly_detector');
    
    // Anomaly event olarak da kaydet
    db.prepare(`
      INSERT INTO anomaly_events (event_type, ip_address, details, action_taken, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(reason, ipAddress, JSON.stringify({ reason }), 'temp_ban', now);
    
  } catch (error) {
    console.error('[ANOMALY] IP Ban hatası:', error.message);
  }
}
