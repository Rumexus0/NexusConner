/**
 * ============================================================================
 * AUDIT LOGGER — Kapsamlı Güvenlik Loglama Sistemi
 * ============================================================================
 * 
 * Tüm güvenlik olaylarını kaydeder:
 * - Kullanıcı ID, Discord ID, Guild ID
 * - IP adresi, User Agent
 * - Tarih/Saat
 * - Yapılan işlem
 * - Başarılı/Başarısız durumu
 * 
 * Tüm sorgular prepared statement kullanır — SQL Injection'a kapalı.
 * ============================================================================
 */

import { getDatabase } from '../database';

/**
 * HTTP request'ten IP adresini güvenli şekilde çıkarır.
 * Reverse proxy arkasında çalışıyorsa X-Forwarded-For header'ını kontrol eder.
 * 
 * @param {Request} request — Next.js Request objesi
 * @returns {string} — IP adresi
 */
export function getClientIP(request) {
  if (!request) return '0.0.0.0';
  
  // 1. Next.js App Router (headers() object ile geldiğinde)
  if (typeof request.get === 'function') {
    const forwarded = request.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    
    const realIP = request.get('x-real-ip');
    if (realIP) return realIP.trim();
  }

  // 2. NextRequest objesi üzerinden geldiğinde
  if (request.headers && typeof request.headers.get === 'function') {
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();

    const realIP = request.headers.get('x-real-ip');
    if (realIP) return realIP.trim();
    
    const cfIP = request.headers.get('cf-connecting-ip');
    if (cfIP) return cfIP.trim();
  }
  
  // 3. NextRequest'in kendi IP özelliği
  if (request.ip) {
    return request.ip;
  }
  
  // 4. Node.js native req socket (eğer req ise)
  if (request.socket && request.socket.remoteAddress) {
    return request.socket.remoteAddress;
  }

  return '0.0.0.0';
}

/**
 * HTTP request'ten User-Agent bilgisini alır.
 * Güvenlik: Uzunluğu sınırlandırılır (buffer overflow koruması)
 * 
 * @param {Request} request — Next.js Request objesi
 * @returns {string} — User-Agent string (max 500 karakter)
 */
export function getUserAgent(request) {
  const ua = request.headers.get('user-agent') || 'unknown';
  // User-Agent uzunluğunu sınırla — aşırı uzun UA'lar saldırı göstergesi olabilir
  return ua.substring(0, 500);
}

/**
 * Güvenlik audit log'u kaydeder.
 * 
 * @param {Object} params — Log parametreleri
 * @param {string} params.eventType — Olay tipi ('login', 'logout', 'settings_update', 'attack_detected')
 * @param {string} params.severity — Önem seviyesi ('info', 'warning', 'critical', 'alert')
 * @param {string|null} params.userId — Dashboard kullanıcı ID
 * @param {string|null} params.discordId — Discord kullanıcı ID
 * @param {string|null} params.guildId — İlgili guild ID
 * @param {string} params.ipAddress — İstek yapan IP adresi
 * @param {string} params.userAgent — Tarayıcı user agent
 * @param {string} params.action — Yapılan işlem açıklaması
 * @param {Object|null} params.details — Ek detaylar (JSON olarak kaydedilir)
 * @param {boolean} params.success — İşlem başarılı mı
 */
export function logSecurityEvent({
  eventType,
  severity = 'info',
  userId = null,
  discordId = null,
  guildId = null,
  ipAddress = '0.0.0.0',
  userAgent = 'unknown',
  action,
  details = null,
  success = true,
}) {
  try {
    const db = getDatabase();

    // Prepared statement ile SQL Injection'a tamamen kapalı
    db.prepare(`
      INSERT INTO security_audit_logs 
        (event_type, severity, user_id, discord_id, guild_id, ip_address, user_agent, action, details, success, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventType,
      severity,
      userId,
      discordId,
      guildId,
      ipAddress,
      userAgent,
      action,
      details ? JSON.stringify(details) : null,
      success ? 1 : 0,
      Date.now()
    );
  } catch (error) {
    // Loglama hatası uygulamayı kesmemeli — fail-safe
    console.error('[AUDIT] Log kaydetme hatası:', error.message);
  }
}

/**
 * Dashboard işlem log'u kaydeder (mevcut logDashboardAction'ın güvenli versiyonu).
 * Audit logger'ı kullanarak IP ve User-Agent bilgilerini de kaydeder.
 * 
 * @param {string} guildId — Guild ID
 * @param {string} userId — Kullanıcı ID
 * @param {string} action — İşlem adı
 * @param {Object|null} details — İşlem detayları
 * @param {Request|null} request — HTTP request (IP/UA için)
 */
export function logDashboardAction(guildId, userId, action, details = null, request = null) {
  const ipAddress = request ? getClientIP(request) : null;
  const userAgent = request ? getUserAgent(request) : null;

  // Hem eski sisteme hem yeni güvenlik loguna yaz
  try {
    const db = getDatabase();

    // Eski dashboard_logs tablosuna da yaz (geriye dönük uyum)
    db.prepare(`
      INSERT INTO dashboard_logs (guild_id, user_id, action, details, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      guildId,
      userId,
      action,
      details ? JSON.stringify(details) : null,
      ipAddress,
      Date.now()
    );
  } catch (error) {
    // dashboard_logs tablosu yoksa sessizce devam et
    console.error('[AUDIT] Dashboard log hatası:', error.message);
  }

  // Güvenlik audit log'una yaz
  logSecurityEvent({
    eventType: 'dashboard_action',
    severity: 'info',
    userId,
    discordId: userId,
    guildId,
    ipAddress: ipAddress || '0.0.0.0',
    userAgent: userAgent || 'unknown',
    action,
    details,
    success: true,
  });
}

/**
 * Güvenlik alarmı oluşturur (kritik olaylar için).
 * Normal log'dan farklı olarak severity='alert' ile kaydedilir.
 * 
 * @param {string} eventType — Alarm tipi
 * @param {string} ipAddress — Saldırganın IP'si
 * @param {string} action — Tespit edilen eylem
 * @param {Object} details — Alarm detayları
 */
export function logSecurityAlert(eventType, ipAddress, action, details : any = {}) {
  logSecurityEvent({
    eventType,
    severity: 'alert',
    ipAddress,
    action,
    details,
    success: false,
  });

  // Console'a da yazdır — sistem yöneticisinin görmesi için
  console.warn(`[SECURITY ALERT] ${eventType}: ${action} | IP: ${ipAddress} | Details: ${JSON.stringify(details)}`);
}

/**
 * Güvenlik audit loglarını sorgular.
 * 
 * @param {Object} filters — Filtre parametreleri
 * @param {number} limit — Maksimum sonuç sayısı
 * @param {number} offset — Sayfalama offset
 * @returns {Object} — { logs, totalCount, hasMore }
 */
export function getSecurityLogs(filters : any = {}, limit = 50, offset = 0) {
  const db = getDatabase();
  
  let whereClause = '1=1';
  const params = [];

  // Güvenli filtreleme — sadece bilinen alanlar
  if (filters.eventType) {
    whereClause += ' AND event_type = ?';
    params.push(filters.eventType);
  }
  if (filters.severity) {
    whereClause += ' AND severity = ?';
    params.push(filters.severity);
  }
  if (filters.userId) {
    whereClause += ' AND user_id = ?';
    params.push(filters.userId);
  }
  if (filters.guildId) {
    whereClause += ' AND guild_id = ?';
    params.push(filters.guildId);
  }
  if (filters.ipAddress) {
    whereClause += ' AND ip_address = ?';
    params.push(filters.ipAddress);
  }

  params.push(limit, offset);

  const logs = db.prepare(`
    SELECT * FROM security_audit_logs 
    WHERE ${whereClause}
    ORDER BY created_at DESC 
    LIMIT ? OFFSET ?
  `).all(...params);

  // whereClause zaten güvenli — sadece hardcoded kolon isimleri içeriyor
  const countParams = params.slice(0, -2); // limit ve offset'i çıkar
  const totalCount = db.prepare(
    `SELECT COUNT(*) as count FROM security_audit_logs WHERE ${whereClause}`
  ).get(...countParams).count;

  return {
    logs: logs.map(log => ({
      ...log,
      details: log.details ? JSON.parse(log.details) : null,
    })),
    totalCount,
    hasMore: offset + limit < totalCount,
  };
}
