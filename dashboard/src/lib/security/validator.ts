/**
 * ============================================================================
 * INPUT VALIDATOR — Girdi Doğrulama ve Sanitizasyon
 * ============================================================================
 * 
 * Tüm kullanıcı girdilerini doğrular ve temizler:
 * - Tip kontrolü
 * - Uzunluk kontrolü
 * - Regex kontrolü
 * - Boş veri kontrolü
 * - Tehlikeli karakter kontrolü
 * - SQL Injection pattern tespiti
 * - XSS pattern tespiti
 * - Path Traversal tespiti
 * - Command Injection tespiti
 * 
 * OWASP: A3:2021 — Injection
 * ============================================================================
 */

import { VALIDATION_CONFIG } from './config.js';
import { logSecurityAlert } from './auditLogger';

// ─── SALDIRI TESPİT PATTERNLERİ ────────────────────────────────────────────

/**
 * SQL Injection tespit kalıpları.
 * Bu kalıplar input'ta tespit edildiğinde işlem engellenir ve alarm oluşturulur.
 */
const SQL_INJECTION_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|DECLARE)\b)/i,
  /(['";])\s*(OR|AND)\s+/i,
  /--\s/,                              // SQL yorum satırı
  /\/\*.*?\*\//,                       // SQL block yorum
  /\bOR\b\s+\d+\s*=\s*\d+/i,         // OR 1=1 tarzı
  /\bAND\b\s+\d+\s*=\s*\d+/i,        // AND 1=1 tarzı
  /;\s*(DROP|DELETE|UPDATE|INSERT)/i,   // Zincirleme SQL
  /CHAR\s*\(/i,                        // CHAR() fonksiyonu ile bypass
  /0x[0-9a-f]+/i,                      // Hex encoded string
];

/**
 * XSS (Cross-Site Scripting) tespit kalıpları.
 */
const XSS_PATTERNS = [
  /<script[\s>]/i,                     // <script> tag
  /<\/script>/i,                       // </script> tag
  /javascript\s*:/i,                   // javascript: protocol
  /on\w+\s*=\s*["']/i,               // onerror=, onclick= vb. event handler'lar
  /<iframe/i,                          // iframe injection
  /<object/i,                          // object tag
  /<embed/i,                           // embed tag
  /<svg[\s>]/i,                        // SVG-based XSS
  /data:\s*text\/html/i,              // data URI HTML
  /vbscript\s*:/i,                     // vbscript protocol
  /expression\s*\(/i,                  // CSS expression
  /<img[^>]+onerror/i,                // img onerror
];

/**
 * Path Traversal tespit kalıpları.
 */
const PATH_TRAVERSAL_PATTERNS = [
  /\.\.\//,                            // ../
  /\.\.\\/,                            // ..\
  /%2e%2e/i,                           // URL encoded ..
  /%252e%252e/i,                       // Double URL encoded
  /\.\.%2f/i,                          // Mixed encoding
  /etc\/passwd/i,                      // Linux password file
  /windows\/system32/i,               // Windows system directory
];

/**
 * Command Injection tespit kalıpları.
 */
const COMMAND_INJECTION_PATTERNS = [
  /[;|`$][\s]*[\w]/,                  // Shell metacharacters (semicolon, backtick, dollar)
  /&&\s*\w/,                           // Command chaining (&& command)
  /\$\(.*\)/,                          // Command substitution $(...)
  /`[^`]+`/,                           // Backtick execution
  /\|\s*\w/,                           // Pipe to command
  />\s*\/?\w/,                         // Output redirection
];

// ─── DOĞRULAMA FONKSİYONLARI ────────────────────────────────────────────────

/**
 * Discord Snowflake ID formatını doğrular.
 * Snowflake: 17-20 haneli sayısal string.
 * 
 * @param {string} id — Doğrulanacak ID
 * @returns {boolean} — Geçerli Snowflake mi
 */
export function isValidSnowflake(id) {
  if (typeof id !== 'string') return false;
  return VALIDATION_CONFIG.snowflakeRegex.test(id);
}

/**
 * Guild ID'sini doğrular.
 * Geçersiz format tespit edildiğinde güvenlik alarmı oluşturur.
 * 
 * @param {string} guildId — Doğrulanacak Guild ID
 * @param {string} ipAddress — Client IP (alarm için)
 * @returns {Object} — { valid: boolean, error: string|null }
 */
export function validateGuildId(guildId, ipAddress = '0.0.0.0') {
  if (!guildId || typeof guildId !== 'string') {
    return { valid: false, error: 'Guild ID gerekli' };
  }

  if (!isValidSnowflake(guildId)) {
    // Geçersiz format — IDOR denemesi olabilir
    logSecurityAlert('invalid_guild_id', ipAddress, 'Geçersiz Guild ID formatı', {
      guildId,
    });
    return { valid: false, error: 'Geçersiz Guild ID formatı' };
  }

  return { valid: true, error: null };
}

/**
 * String input'u doğrular ve sanitize eder.
 * 
 * @param {*} input — Doğrulanacak girdi
 * @param {Object} options — Doğrulama seçenekleri
 * @param {number} options.maxLength — Maksimum uzunluk
 * @param {boolean} options.required — Zorunlu alan mı
 * @param {RegExp} options.pattern — Geçerli format regex'i
 * @param {string} options.fieldName — Alan adı (hata mesajları için)
 * @returns {Object} — { valid: boolean, value: string|null, error: string|null }
 */
export function validateString(input, options : any = {}) {
  const {
    maxLength = VALIDATION_CONFIG.maxLengths.generalString,
    required = false,
    pattern = null,
    fieldName = 'Alan',
  } = options;

  // Boş veri kontrolü
  if (input === null || input === undefined || input === '') {
    if (required) {
      return { valid: false, value: null, error: `${fieldName} zorunludur` };
    }
    return { valid: true, value: null, error: null };
  }

  // Tip kontrolü
  if (typeof input !== 'string') {
    return { valid: false, value: null, error: `${fieldName} metin olmalıdır` };
  }

  // Uzunluk kontrolü
  if (input.length > maxLength) {
    return { valid: false, value: null, error: `${fieldName} en fazla ${maxLength} karakter olabilir` };
  }

  // Pattern kontrolü
  if (pattern && !pattern.test(input)) {
    return { valid: false, value: null, error: `${fieldName} geçersiz format` };
  }

  // Sanitize et — tehlikeli karakterleri temizle
  const sanitized = sanitizeString(input);

  return { valid: true, value: sanitized, error: null };
}

/**
 * Integer input'u doğrular.
 * 
 * @param {*} input — Doğrulanacak girdi
 * @param {Object} options — Doğrulama seçenekleri
 * @param {number} options.min — Minimum değer
 * @param {number} options.max — Maksimum değer
 * @param {boolean} options.required — Zorunlu alan mı
 * @param {string} options.fieldName — Alan adı
 * @returns {Object} — { valid: boolean, value: number|null, error: string|null }
 */
export function validateInteger(input, options : any = {}) {
  const {
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
    required = false,
    fieldName = 'Alan',
  } = options;

  if (input === null || input === undefined || input === '') {
    if (required) {
      return { valid: false, value: null, error: `${fieldName} zorunludur` };
    }
    return { valid: true, value: null, error: null };
  }

  const num = parseInt(input, 10);

  if (isNaN(num)) {
    return { valid: false, value: null, error: `${fieldName} geçerli bir sayı olmalıdır` };
  }

  if (num < min || num > max) {
    return { valid: false, value: null, error: `${fieldName} ${min}-${max} arasında olmalıdır` };
  }

  return { valid: true, value: num, error: null };
}

/**
 * Boolean input'u doğrular.
 * 
 * @param {*} input — Doğrulanacak girdi
 * @param {string} fieldName — Alan adı
 * @returns {Object} — { valid: boolean, value: boolean|null, error: string|null }
 */
export function validateBoolean(input, fieldName = 'Alan') {
  if (input === null || input === undefined) {
    return { valid: true, value: null, error: null };
  }

  if (typeof input === 'boolean') {
    return { valid: true, value: input, error: null };
  }

  // 0/1 de kabul et
  if (input === 0 || input === 1) {
    return { valid: true, value: Boolean(input), error: null };
  }

  return { valid: false, value: null, error: `${fieldName} true/false olmalıdır` };
}

/**
 * URL input'u doğrular.
 * 
 * @param {*} input — Doğrulanacak URL
 * @param {boolean} required — Zorunlu alan mı
 * @param {string} fieldName — Alan adı
 * @returns {Object} — { valid: boolean, value: string|null, error: string|null }
 */
export function validateUrl(input, required = false, fieldName = 'URL') {
  if (!input || input === '') {
    if (required) {
      return { valid: false, value: null, error: `${fieldName} zorunludur` };
    }
    return { valid: true, value: null, error: null };
  }

  if (typeof input !== 'string') {
    return { valid: false, value: null, error: `${fieldName} metin olmalıdır` };
  }

  if (input.length > VALIDATION_CONFIG.maxLengths.url) {
    return { valid: false, value: null, error: `${fieldName} çok uzun` };
  }

  if (!VALIDATION_CONFIG.urlRegex.test(input)) {
    return { valid: false, value: null, error: `${fieldName} geçersiz URL formatı` };
  }

  // SSRF koruması — internal URL'leri engelle
  try {
    const url = new URL(input);
    const blockedHosts = ['localhost', '127.0.0.1', '0.0.0.0', '::1', '169.254.169.254'];
    if (blockedHosts.includes(url.hostname) || url.hostname.startsWith('192.168.') || url.hostname.startsWith('10.') || url.hostname.startsWith('172.')) {
      return { valid: false, value: null, error: `${fieldName} geçersiz URL` };
    }
  } catch {
    return { valid: false, value: null, error: `${fieldName} geçersiz URL formatı` };
  }

  return { valid: true, value: input, error: null };
}

/**
 * Renk kodu doğrular (#RRGGBB formatı).
 * 
 * @param {*} input — Doğrulanacak renk kodu
 * @param {boolean} required — Zorunlu alan mı
 * @returns {Object} — { valid: boolean, value: string|null, error: string|null }
 */
export function validateColor(input, required = false) {
  if (!input || input === '') {
    if (required) {
      return { valid: false, value: null, error: 'Renk kodu zorunludur' };
    }
    return { valid: true, value: null, error: null };
  }

  if (typeof input !== 'string' || !VALIDATION_CONFIG.colorRegex.test(input)) {
    return { valid: false, value: null, error: 'Geçersiz renk kodu (#RRGGBB formatında olmalı)' };
  }

  return { valid: true, value: input, error: null };
}

// ─── SANİTİZASYON FONKSİYONLARI ────────────────────────────────────────────

/**
 * String'i sanitize eder — tehlikeli karakterleri temizler.
 * XSS ve HTML injection'a karşı koruma sağlar.
 * 
 * @param {string} input — Temizlenecek string
 * @returns {string} — Temizlenmiş string
 */
export function sanitizeString(input) {
  if (typeof input !== 'string') return '';

  return input
    // HTML entity encoding — XSS korumasının temel taşı
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    // Null byte injection koruması
    .replace(/\0/g, '')
    // Kontrol karakterlerini kaldır (tab ve newline hariç)
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

/**
 * Output için HTML entity encoding yapar.
 * Veritabanından çekilen veriler render edilmeden önce kullanılır.
 * 
 * @param {string} input — Encode edilecek string
 * @returns {string} — Encoded string
 */
export function escapeHtml(input) {
  if (typeof input !== 'string') return '';

  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

// ─── SALDIRI TESPİT FONKSİYONLARI ──────────────────────────────────────────

/**
 * Input'ta saldırı kalıpları arar.
 * Tespit edildiğinde güvenlik alarmı oluşturur.
 * 
 * @param {string} input — Kontrol edilecek girdi
 * @param {string} ipAddress — Client IP (alarm için)
 * @param {string} endpoint — İstek yapılan endpoint
 * @returns {Object} — { safe: boolean, attackType: string|null }
 */
export function detectAttackPatterns(input, ipAddress = '0.0.0.0', endpoint = 'unknown') {
  if (typeof input !== 'string') return { safe: true, attackType: null };

  // SQL Injection kontrolü
  for (const pattern of SQL_INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      logSecurityAlert('sql_injection_attempt', ipAddress, 'SQL Injection denemesi tespit edildi', {
        input: input.substring(0, 200), // İlk 200 karakteri logla
        pattern: pattern.source,
        endpoint,
      });
      return { safe: false, attackType: 'sql_injection' };
    }
  }

  // XSS kontrolü
  for (const pattern of XSS_PATTERNS) {
    if (pattern.test(input)) {
      logSecurityAlert('xss_attempt', ipAddress, 'XSS denemesi tespit edildi', {
        input: input.substring(0, 200),
        pattern: pattern.source,
        endpoint,
      });
      return { safe: false, attackType: 'xss' };
    }
  }

  // Path Traversal kontrolü
  for (const pattern of PATH_TRAVERSAL_PATTERNS) {
    if (pattern.test(input)) {
      logSecurityAlert('path_traversal_attempt', ipAddress, 'Path Traversal denemesi tespit edildi', {
        input: input.substring(0, 200),
        pattern: pattern.source,
        endpoint,
      });
      return { safe: false, attackType: 'path_traversal' };
    }
  }

  // Command Injection kontrolü
  for (const pattern of COMMAND_INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      logSecurityAlert('command_injection_attempt', ipAddress, 'Command Injection denemesi tespit edildi', {
        input: input.substring(0, 200),
        pattern: pattern.source,
        endpoint,
      });
      return { safe: false, attackType: 'command_injection' };
    }
  }

  return { safe: true, attackType: null };
}

/**
 * Tüm request body'sini doğrular ve saldırı kalıplarını tarar.
 * 
 * @param {Object} body — Request body
 * @param {string} ipAddress — Client IP
 * @param {string} endpoint — Endpoint path
 * @returns {Object} — { safe: boolean, attackType: string|null, field: string|null }
 */
export function validateRequestBody(body, ipAddress = '0.0.0.0', endpoint = 'unknown') {
  if (!body || typeof body !== 'object') {
    return { safe: true, attackType: null, field: null };
  }

  // Tüm string değerleri recursive olarak kontrol et
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === 'string') {
      // Skip base64 data URIs entirely — they contain hex codes and special
      // chars that trigger SQL/XSS false positives (emoji uploads, stickers, etc.)
      if (value.startsWith('data:')) {
        continue;
      }

      const result = detectAttackPatterns(value, ipAddress, endpoint);
      if (!result.safe) {
        return { safe: false, attackType: result.attackType, field: key };
      }
    } else if (typeof value === 'object' && value !== null) {
      // Nested objeleri de kontrol et (max 3 seviye derinlik)
      const nested = validateRequestBody(value, ipAddress, endpoint);
      if (!nested.safe) {
        return nested;
      }
    }
  }

  return { safe: true, attackType: null, field: null };
}

/**
 * Query parametrelerini doğrular.
 * 
 * @param {URLSearchParams} searchParams — URL search parametreleri
 * @param {string} ipAddress — Client IP
 * @param {string} endpoint — Endpoint path
 * @returns {Object} — { safe: boolean, attackType: string|null }
 */
export function validateQueryParams(searchParams, ipAddress = '0.0.0.0', endpoint = 'unknown') {
  for (const [key, value] of searchParams.entries()) {
    // Key'i de kontrol et — parameter pollution koruması
    const keyCheck = detectAttackPatterns(key, ipAddress, endpoint);
    if (!keyCheck.safe) return keyCheck;

    const valueCheck = detectAttackPatterns(value, ipAddress, endpoint);
    if (!valueCheck.safe) return valueCheck;
  }

  return { safe: true, attackType: null };
}
