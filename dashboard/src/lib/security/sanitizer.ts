/**
 * ============================================================================
 * OUTPUT SANITIZER — Veri Temizleme ve Güvenli Çıktı Üretimi
 * ============================================================================
 * 
 * Veritabanından okunan veya client'a gönderilecek verilerin temizlenmesi.
 * Özellikle XSS saldırılarına karşı son savunma hattı.
 * 
 * OWASP: A3:2021 — Injection
 * ============================================================================
 */

/**
 * Temel HTML entity encoding.
 * Veritabanından okunan metinlerin HTML içinde render edilmeden önce encode edilmesi.
 * Next.js React default olarak escape yapar, ancak API JSON response'ları için bazen faydalıdır.
 * 
 * @param {string} input - Girdi metni
 * @returns {string} - XSS güvenli çıktı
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

/**
 * Güvenli JSON objesi oluşturur (JSON Injection koruması).
 * Obje içindeki tüm string değerleri escape eder.
 * Sadece yüzeysel özellikler içindir (max 3 seviye derinlik).
 * 
 * @param {Object} obj - Orijinal obje
 * @param {number} depth - Mevcut derinlik (internal kullanım)
 * @returns {Object} - Temizlenmiş yeni obje
 */
export function sanitizeObject(obj, depth = 0) {
  // Max derinlik koruması (stack overflow/ReDoS prevent)
  if (depth > 3) return null;
  
  if (obj === null || typeof obj !== 'object') {
    return typeof obj === 'string' ? escapeHtml(obj) : obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, depth + 1));
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    // Key'in kendisini temizlemek genellikle gerekmez ancak extreme güvenlik için
    const cleanKey = escapeHtml(key);
    sanitized[cleanKey] = sanitizeObject(value, depth + 1);
  }

  return sanitized;
}

/**
 * Girdi stringini harfler ve sayılar ile sınırlar.
 * Çok kısıtlı girdiler için kullanılır (örneğin username, id).
 * 
 * @param {string} input - Girdi metni
 * @returns {string} - Sadece alfanumerik karakterler
 */
export function keepAlphanumeric(input) {
  if (typeof input !== 'string') return '';
  return input.replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * Guild, rol, kanal vb. Discord ID'lerinin sadece rakam içerdiğinden emin olur.
 * 
 * @param {string} id - Olası ID stringi
 * @returns {string} - Sadece rakamlar
 */
export function sanitizeSnowflake(id) {
  if (typeof id !== 'string') return '';
  return id.replace(/[^0-9]/g, '');
}

/**
 * Boolean/Int veri tiplerini zorlayarak Tip Karışıklığını (Type Confusion) engeller.
 * API'den string gelse bile number olmasını sağlar.
 * 
 * @param {*} value - Girdi
 * @param {number} fallback - Parse edilemezse dönecek varsayılan değer
 * @returns {number} - Güvenli integer
 */
export function forceInt(value, fallback = 0) {
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? fallback : parsed;
}
