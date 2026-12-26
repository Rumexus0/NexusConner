/**
 * ============================================================================
 * RATE LIMITER — Sliding Window Rate Limiting Sistemi
 * ============================================================================
 * 
 * In-memory sliding window algoritması ile rate limiting uygular.
 * IP bazlı ve kullanıcı bazlı ayrı limitler destekler.
 * 
 * Brute Force koruması, DDoS mitigasyonu ve API abuse önleme sağlar.
 * 
 * OWASP: API4:2023 — Unrestricted Resource Consumption
 * ============================================================================
 */

import { RATE_LIMIT_CONFIG } from './config.js';
import { logSecurityAlert } from './auditLogger.js';

// ─── IN-MEMORY STORE ────────────────────────────────────────────────────────
// Her key için timestamp array'i tutulur (sliding window)
const rateLimitStore = new Map();

// Blocked IP'ler (rate limit aşımından dolayı geçici engellenen)
const blockedKeys = new Map();

/**
 * Rate limit store'u periyodik olarak temizler (memory leak önleme).
 * Her 5 dakikada bir eski kayıtları siler.
 */
setInterval(() => {
  const now = Date.now();
  
  for (const [key, timestamps] of rateLimitStore.entries()) {
    // 30 dakikadan eski kayıtları sil
    const filtered = timestamps.filter(t => now - t < 30 * 60 * 1000);
    if (filtered.length === 0) {
      rateLimitStore.delete(key);
    } else {
      rateLimitStore.set(key, filtered);
    }
  }

  // Süresi dolmuş block'ları temizle
  for (const [key, expiry] of blockedKeys.entries()) {
    if (now > expiry) {
      blockedKeys.delete(key);
    }
  }
}, 5 * 60 * 1000);

/**
 * Rate limit kontrolü yapar.
 * 
 * @param {string} key — Rate limit anahtarı (IP adresi veya "user:{userId}")
 * @param {Object} config — Rate limit konfigürasyonu
 * @param {number} config.windowMs — Zaman penceresi (milisaniye)
 * @param {number} config.maxRequests — Maksimum istek sayısı
 * @param {number} config.blockDurationMs — Aşıldığında engelleme süresi
 * @returns {Object} — { allowed: boolean, remaining: number, resetIn: number, retryAfter: number|null }
 */
export function checkRateLimit(key, config) {
  const now = Date.now();
  const { windowMs, maxRequests, blockDurationMs } = config;

  // ─── BLOCK KONTROLÜ ──────────────────────────────────────────────────
  // Bu key zaten engellenmiş mi kontrol et
  if (blockedKeys.has(key)) {
    const expiresAt = blockedKeys.get(key);
    if (now < expiresAt) {
      // Hala engelli — retryAfter bilgisi dön
      return {
        allowed: false,
        remaining: 0,
        resetIn: expiresAt - now,
        retryAfter: Math.ceil((expiresAt - now) / 1000),
      };
    }
    // Engel süresi dolmuş — temizle
    blockedKeys.delete(key);
  }

  // ─── SLIDING WINDOW KONTROLÜ ─────────────────────────────────────────
  // Mevcut zaman penceresindeki istek sayısını hesapla
  const timestamps = rateLimitStore.get(key) || [];
  const windowStart = now - windowMs;
  
  // Pencere dışındaki eski istekleri filtrele
  const windowTimestamps = timestamps.filter(t => t > windowStart);
  
  if (windowTimestamps.length >= maxRequests) {
    // ─── LİMİT AŞILDI ────────────────────────────────────────────────
    // Bu key'i geçici olarak engelle
    blockedKeys.set(key, now + blockDurationMs);
    rateLimitStore.set(key, windowTimestamps);

    return {
      allowed: false,
      remaining: 0,
      resetIn: blockDurationMs,
      retryAfter: Math.ceil(blockDurationMs / 1000),
    };
  }

  // ─── İSTEK İZİN VERİLDİ ──────────────────────────────────────────────
  // Bu isteğin timestamp'ini kaydet
  windowTimestamps.push(now);
  rateLimitStore.set(key, windowTimestamps);

  return {
    allowed: true,
    remaining: maxRequests - windowTimestamps.length,
    resetIn: windowMs - (now - windowTimestamps[0]),
    retryAfter: null,
  };
}

/**
 * Login rate limit kontrolü yapar.
 * IP bazlı — brute force koruması.
 * 
 * @param {string} ip — Client IP adresi
 * @returns {Object} — Rate limit sonucu
 */
export function checkLoginRateLimit(ip) {
  const result = checkRateLimit(`login:${ip}`, RATE_LIMIT_CONFIG.login);
  
  if (!result.allowed) {
    // Rate limit aşıldı — güvenlik alarmı oluştur
    logSecurityAlert('brute_force', ip, 'Login rate limit aşıldı', {
      limitType: 'login',
      blockDuration: RATE_LIMIT_CONFIG.login.blockDurationMs,
    });
  }
  
  return result;
}

/**
 * API rate limit kontrolü yapar.
 * IP + kullanıcı bazlı — API abuse koruması.
 * 
 * @param {string} ip — Client IP adresi
 * @param {string|null} userId — Kullanıcı ID (varsa)
 * @returns {Object} — Rate limit sonucu
 */
export function checkApiRateLimit(ip, userId = null) {
  // IP bazlı kontrol
  const ipResult = checkRateLimit(`api:${ip}`, RATE_LIMIT_CONFIG.api);
  if (!ipResult.allowed) {
    logSecurityAlert('rate_limit_exceeded', ip, 'API rate limit aşıldı (IP)', {
      limitType: 'api',
      userId,
    });
    return ipResult;
  }

  // Kullanıcı bazlı kontrol (varsa)
  if (userId) {
    const userResult = checkRateLimit(`api:user:${userId}`, RATE_LIMIT_CONFIG.api);
    if (!userResult.allowed) {
      logSecurityAlert('rate_limit_exceeded', ip, 'API rate limit aşıldı (User)', {
        limitType: 'api',
        userId,
      });
      return userResult;
    }
    
    // Her iki limitten düşük olanı dön
    return ipResult.remaining < userResult.remaining ? ipResult : userResult;
  }

  return ipResult;
}

/**
 * Guild ayarları rate limit kontrolü yapar.
 * Yazma işlemleri için daha sıkı limit.
 * 
 * @param {string} ip — Client IP adresi
 * @param {string} userId — Kullanıcı ID
 * @param {string} guildId — Guild ID
 * @returns {Object} — Rate limit sonucu
 */
export function checkGuildSettingsRateLimit(ip, userId, guildId) {
  // Guild + kullanıcı bazlı kontrol
  const result = checkRateLimit(
    `guild_settings:${guildId}:${userId}`,
    RATE_LIMIT_CONFIG.guildSettings
  );
  
  if (!result.allowed) {
    logSecurityAlert('rate_limit_exceeded', ip, 'Guild settings rate limit aşıldı', {
      limitType: 'guild_settings',
      userId,
      guildId,
    });
  }
  
  return result;
}

/**
 * Auth callback rate limit kontrolü yapar.
 * OAuth callback spam koruması.
 * 
 * @param {string} ip — Client IP adresi
 * @returns {Object} — Rate limit sonucu
 */
export function checkAuthCallbackRateLimit(ip) {
  return checkRateLimit(`auth_callback:${ip}`, RATE_LIMIT_CONFIG.authCallback);
}

/**
 * Rate limit response header'larını oluşturur.
 * RFC 6585 uyumlu header'lar.
 * 
 * @param {Object} result — Rate limit sonucu
 * @returns {Object} — Header key-value çiftleri
 */
export function getRateLimitHeaders(result) {
  const headers = {
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetIn / 1000)),
  };

  if (result.retryAfter !== null) {
    headers['Retry-After'] = String(result.retryAfter);
  }

  return headers;
}

/**
 * Belirli bir key'in mevcut istek sayısını döner (test/debug için).
 * 
 * @param {string} key — Rate limit anahtarı
 * @returns {number} — Mevcut istek sayısı
 */
export function getCurrentRequestCount(key) {
  const timestamps = rateLimitStore.get(key) || [];
  return timestamps.length;
}
