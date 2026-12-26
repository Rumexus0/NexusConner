/**
 * ============================================================================
 * CSRF PROTECTION — Cross-Site Request Forgery Koruması
 * ============================================================================
 * 
 * Double-Submit Cookie Pattern kullanır:
 * 1. Server, cryptographically random CSRF token üretir
 * 2. Token, HttpOnly olmayan bir cookie'de saklanır (client okuyabilsin)
 * 3. Client, her mutating isteğe token'ı header olarak ekler
 * 4. Server, cookie'deki ve header'daki token'ı karşılaştırır
 * 
 * OWASP: A5:2017 — Broken Access Control
 * ============================================================================
 */

import { randomBytes } from 'crypto';
import { CSRF_CONFIG } from './config.js';
import { logSecurityAlert } from './auditLogger.js';

/**
 * Cryptographically secure CSRF token üretir.
 * 
 * Math.random() yerine crypto.randomBytes() kullanılır çünkü:
 * - Math.random() tahmin edilebilir (PRNG)
 * - crypto.randomBytes() OS entropy pool'undan beslenir (CSPRNG)
 * 
 * @returns {string} — 64 karakter hex token
 */
export function generateCsrfToken() {
  return randomBytes(32).toString('hex');
}

/**
 * CSRF token doğrulaması yapar.
 * 
 * @param {Request} request — Next.js Request objesi
 * @returns {Object} — { valid: boolean, error: string|null }
 */
export function validateCsrfToken(request) {
  const method = request.method.toUpperCase();

  // ─── METHOD KONTROLÜ ──────────────────────────────────────────────────
  // Sadece mutating method'lar için CSRF kontrolü gerekir
  if (!CSRF_CONFIG.protectedMethods.includes(method)) {
    return { valid: true, error: null };
  }

  // ─── EXEMPT PATH KONTROLÜ ─────────────────────────────────────────────
  // Bazı endpoint'ler CSRF'den muaftır (OAuth callback gibi)
  const url = new URL(request.url);
  const isExempt = CSRF_CONFIG.exemptPaths.some(path => url.pathname.startsWith(path));
  if (isExempt) {
    return { valid: true, error: null };
  }

  // ─── TOKEN ÇIKARMA ────────────────────────────────────────────────────
  // Cookie'den token al
  const cookieToken = getCsrfTokenFromCookie(request);
  
  // Header'dan token al
  const headerToken = request.headers.get(CSRF_CONFIG.headerName);

  // ─── DOĞRULAMA ────────────────────────────────────────────────────────
  if (!cookieToken || !headerToken) {
    return { valid: false, error: 'CSRF token eksik' };
  }

  // Timing-safe karşılaştırma — timing attack koruması
  if (!timingSafeEqual(cookieToken, headerToken)) {
    return { valid: false, error: 'CSRF token geçersiz' };
  }

  return { valid: true, error: null };
}

/**
 * Next.js headers() ve cookies() API'leri ile CSRF doğrulaması yapar.
 * Route handler'larda request objesini parametre geçmeden kullanılabilir.
 */
export function validateCsrfTokenFromHeaders(headersList, cookiesList, method = 'POST') {
  method = method.toUpperCase();
  
  if (!CSRF_CONFIG.protectedMethods.includes(method)) {
    return { valid: true, error: null };
  }

  const cookieToken = cookiesList.get(CSRF_CONFIG.cookieName)?.value;
  const headerToken = headersList.get(CSRF_CONFIG.headerName) || headersList.get(CSRF_CONFIG.headerName.toLowerCase());

  if (!cookieToken || !headerToken) {
    return { valid: false, error: 'CSRF token eksik' };
  }

  if (!timingSafeEqual(cookieToken, headerToken)) {
    return { valid: false, error: 'CSRF token geçersiz' };
  }

  return { valid: true, error: null };
}


/**
 * Cookie string'inden CSRF token'ı çıkarır.
 * 
 * @param {Request} request — Next.js Request objesi
 * @returns {string|null} — CSRF token veya null
 */
function getCsrfTokenFromCookie(request) {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(';').map(c => c.trim());
  for (const cookie of cookies) {
    const [name, ...valueParts] = cookie.split('=');
    if (name.trim() === CSRF_CONFIG.cookieName) {
      return valueParts.join('=').trim();
    }
  }

  return null;
}

/**
 * Timing-safe string karşılaştırma.
 * 
 * Normal string karşılaştırma (===) ilk farklı karakterde durur.
 * Bu, timing attack ile token'ın tahmin edilmesine olanak sağlar.
 * Bu fonksiyon her zaman tüm karakterleri karşılaştırır.
 * 
 * @param {string} a — Birinci string
 * @param {string} b — İkinci string
 * @returns {boolean} — Eşit mi
 */
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    // XOR ile karşılaştır — farklılık olsa bile döngü devam eder
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * CSRF token cookie'sini oluşturmak için Set-Cookie header değeri döner.
 * 
 * @param {string} token — CSRF token
 * @returns {string} — Set-Cookie header değeri
 */
export function createCsrfCookieHeader(token) {
  const parts = [
    `${CSRF_CONFIG.cookieName}=${token}`,
    'Path=/',
    `Max-Age=${Math.floor(CSRF_CONFIG.tokenTTL / 1000)}`,
    'SameSite=Strict',
  ];

  // Production'da Secure flag ekle
  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }

  // NOT: HttpOnly EKLENMEZ çünkü client JavaScript'in token'ı okuması gerekir
  // Bu, double-submit cookie pattern'ın doğal gereğidir

  return parts.join('; ');
}

/**
 * CSRF middleware — API route'larında kullanılır.
 * 
 * @param {Request} request — Next.js Request objesi
 * @param {string} ipAddress — Client IP adresi
 * @returns {Object|null} — Hata varsa { error, status } döner, yoksa null
 */
export function csrfMiddleware(request, ipAddress) {
  const result = validateCsrfToken(request);

  if (!result.valid) {
    // CSRF saldırı girişimi — logla
    logSecurityAlert('csrf_violation', ipAddress, result.error, {
      method: request.method,
      path: new URL(request.url).pathname,
    });

    return {
      error: 'Güvenlik doğrulaması başarısız. Sayfayı yenileyip tekrar deneyin.',
      status: 403,
    };
  }

  return null;
}
