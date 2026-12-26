/**
 * ============================================================================
 * SECURITY DB TABLES — Güvenlik Veritabanı Tabloları
 * ============================================================================
 * 
 * Güvenlik sistemi için gerekli tüm SQLite tablolarını oluşturur.
 * Audit logs, IP bans, rate limit violations, anomaly events tabloları.
 * 
 * Tüm sorgular prepared statement kullanır — SQL Injection'a kapalı.
 * ============================================================================
 */

import { getDatabase } from '../database.js';

/**
 * Güvenlik tablolarını oluşturur.
 * Uygulama başlangıcında çağrılmalıdır.
 * IF NOT EXISTS kullanıldığı için tekrar çağrılması güvenlidir.
 */
export function initializeSecurityTables() {
  const db = getDatabase();

  // ─── SECURITY AUDIT LOG TABLOSU ─────────────────────────────────────────
  // Tüm güvenlik olaylarını kaydeder: login, ayar değişikliği, saldırı denemeleri
  db.exec(`
    CREATE TABLE IF NOT EXISTS security_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,           -- 'login', 'logout', 'settings_update', 'attack_detected' vb.
      severity TEXT NOT NULL DEFAULT 'info', -- 'info', 'warning', 'critical', 'alert'
      user_id TEXT,                       -- Dashboard kullanıcı ID
      discord_id TEXT,                    -- Discord kullanıcı ID
      guild_id TEXT,                      -- İlgili guild ID
      ip_address TEXT,                    -- İstek yapan IP adresi
      user_agent TEXT,                    -- Tarayıcı user agent bilgisi
      action TEXT NOT NULL,               -- Yapılan işlem açıklaması
      details TEXT,                       -- JSON formatında ek detaylar
      success INTEGER NOT NULL DEFAULT 1, -- 1: başarılı, 0: başarısız
      created_at INTEGER NOT NULL         -- Timestamp (epoch ms)
    )
  `);

  // Audit log indeksleri — hızlı sorgulama için
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_user ON security_audit_logs(user_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_guild ON security_audit_logs(guild_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_ip ON security_audit_logs(ip_address)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_type ON security_audit_logs(event_type)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_severity ON security_audit_logs(severity)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_created ON security_audit_logs(created_at)`);

  // ─── IP BAN TABLOSU ────────────────────────────────────────────────────
  // Geçici ve kalıcı IP yasakları
  db.exec(`
    CREATE TABLE IF NOT EXISTS ip_bans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL,           -- Yasaklanan IP adresi
      ban_type TEXT NOT NULL DEFAULT 'temp', -- 'temp' veya 'permanent'
      reason TEXT,                        -- Ban sebebi
      violation_count INTEGER DEFAULT 1,  -- Toplam ihlal sayısı
      banned_at INTEGER NOT NULL,         -- Ban başlangıç zamanı
      expires_at INTEGER,                 -- Ban bitiş zamanı (temp için)
      created_by TEXT                     -- Banlayan kullanıcı/sistem
    )
  `);

  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_ip_bans_ip ON ip_bans(ip_address)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_ip_bans_expires ON ip_bans(expires_at)`);

  // ─── IP WHITELIST TABLOSU ──────────────────────────────────────────────
  // Güvenilir IP adresleri (ban'dan muaf)
  db.exec(`
    CREATE TABLE IF NOT EXISTS ip_whitelist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL UNIQUE,    -- Güvenilir IP adresi
      description TEXT,                   -- Açıklama
      created_at INTEGER NOT NULL         -- Eklenme zamanı
    )
  `);

  // ─── ANOMALY EVENTS TABLOSU ───────────────────────────────────────────
  // Tespit edilen anomaliler ve saldırı denemeleri
  db.exec(`
    CREATE TABLE IF NOT EXISTS anomaly_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,           -- 'brute_force', 'sql_injection', 'xss', 'path_traversal' vb.
      ip_address TEXT,                    -- Saldırganın IP'si
      user_id TEXT,                       -- Varsa kullanıcı ID
      details TEXT,                       -- JSON formatında detaylar
      action_taken TEXT,                  -- 'blocked', 'temp_ban', 'permanent_ban', 'alert'
      created_at INTEGER NOT NULL         -- Tespit zamanı
    )
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_anomaly_type ON anomaly_events(event_type)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_anomaly_ip ON anomaly_events(ip_address)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_anomaly_created ON anomaly_events(created_at)`);

  // ─── ACTIVE SESSIONS TABLOSU ──────────────────────────────────────────
  // Aktif oturumları takip eder (session hijacking tespiti için)
  db.exec(`
    CREATE TABLE IF NOT EXISTS active_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL UNIQUE,    -- Session benzersiz ID
      user_id TEXT NOT NULL,              -- Discord kullanıcı ID
      ip_address TEXT,                    -- Oturum açan IP
      user_agent TEXT,                    -- Tarayıcı bilgisi
      fingerprint TEXT,                   -- Session fingerprint hash
      created_at INTEGER NOT NULL,        -- Oturum başlangıcı
      last_activity INTEGER NOT NULL,     -- Son aktivite zamanı
      expires_at INTEGER NOT NULL         -- Oturum bitiş zamanı
    )
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_sessions_user ON active_sessions(user_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_sessions_expires ON active_sessions(expires_at)`);

  // ─── RATE LIMIT VIOLATIONS TABLOSU ────────────────────────────────────
  // Rate limit aşımlarını kaydeder (tekrarlayan ihlaller için analiz)
  db.exec(`
    CREATE TABLE IF NOT EXISTS rate_limit_violations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL,           -- İhlal yapan IP
      user_id TEXT,                       -- Varsa kullanıcı ID
      endpoint TEXT NOT NULL,             -- Aşılan endpoint
      limit_type TEXT NOT NULL,           -- 'login', 'api', 'guild_settings'
      request_count INTEGER NOT NULL,     -- Yapılan istek sayısı
      created_at INTEGER NOT NULL         -- İhlal zamanı
    )
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_ratelimit_ip ON rate_limit_violations(ip_address)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_ratelimit_created ON rate_limit_violations(created_at)`);

  console.log('[SECURITY] Güvenlik tabloları başarıyla oluşturuldu/doğrulandı.');
}

/**
 * Süresi dolmuş verileri temizler.
 * Periyodik olarak çağrılmalıdır (cleanup cron).
 */
export function cleanupExpiredData() {
  const db = getDatabase();
  const now = Date.now();

  // Süresi dolmuş geçici IP ban'larını kaldır
  const expiredBans = db.prepare(
    'DELETE FROM ip_bans WHERE ban_type = ? AND expires_at IS NOT NULL AND expires_at < ?'
  ).run('temp', now);

  // 90 günden eski audit loglarını temizle (güvenlik logları hariç)
  const ninetyDaysAgo = now - (90 * 24 * 60 * 60 * 1000);
  const oldLogs = db.prepare(
    'DELETE FROM security_audit_logs WHERE severity = ? AND created_at < ?'
  ).run('info', ninetyDaysAgo);

  // Süresi dolmuş session'ları temizle
  const expiredSessions = db.prepare(
    'DELETE FROM active_sessions WHERE expires_at < ?'
  ).run(now);

  // 30 günden eski rate limit violation kayıtlarını temizle
  const thirtyDaysAgo = now - (30 * 24 * 60 * 60 * 1000);
  const oldViolations = db.prepare(
    'DELETE FROM rate_limit_violations WHERE created_at < ?'
  ).run(thirtyDaysAgo);

  console.log(`[SECURITY] Cleanup: ${expiredBans.changes} ban, ${oldLogs.changes} log, ${expiredSessions.changes} session, ${oldViolations.changes} violation temizlendi.`);
}
