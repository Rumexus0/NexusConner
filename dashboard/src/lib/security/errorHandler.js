/**
 * ============================================================================
 * ERROR HANDLER — Güvenli Hata Yönetimi Sistemi
 * ============================================================================
 * 
 * Sunucu taraflı hataları güvenli bir şekilde işler.
 * Stack trace ve iç sistem bilgilerinin (path, veritabanı yapısı vb.)
 * kullanıcıya/saldırgana sızmasını engeller (Information Disclosure koruması).
 * 
 * OWASP: A5:2021 — Security Misconfiguration
 * ============================================================================
 */

import { NextResponse } from 'next/server';
import { logSecurityAlert } from './auditLogger.js';

// Güvenli generic hata mesajları
const ERROR_MESSAGES = {
  400: 'Geçersiz İstek',
  401: 'Yetkisiz Erişim. Lütfen tekrar giriş yapın.',
  403: 'Bu işlem için yetkiniz bulunmuyor.',
  404: 'Bulunamadı.',
  429: 'Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyin.',
  500: 'Sunucu tarafında bir hata oluştu. Lütfen daha sonra tekrar deneyin.',
};

/**
 * Güvenli error response üretir ve iç hatayı loglar.
 * 
 * @param {Error|string} error - Yakalanan hata
 * @param {string} ipAddress - Client IP (log için)
 * @param {string} endpoint - Hatanın oluştuğu endpoint
 * @param {number} status - HTTP status code
 * @returns {NextResponse} - İstemciye gönderilecek güvenli yanıt
 */
export function safeErrorResponse(error, ipAddress = '0.0.0.0', endpoint = 'unknown', status = 500) {
  // İç hatayı konsola ve (gerekirse) dosyaya logla
  const errorMessage = error instanceof Error ? error.message : error;
  const stack = error instanceof Error ? error.stack : '';

  console.error(`[INTERNAL ERROR] ${endpoint} | IP: ${ipAddress} | Msg: ${errorMessage}`);
  if (process.env.NODE_ENV !== 'production') {
    console.error(stack);
  }

  // Özel hata kodları (örneğin rate limit)
  if (status === 429) {
    logSecurityAlert('rate_limit_error', ipAddress, 'Rate limit aşıldı', { endpoint });
  }

  // 500 hataları için güvenlik logu oluştur (sistemsel saldırı/çökertme denemesi olabilir)
  if (status >= 500) {
    logSecurityAlert('server_error', ipAddress, 'Sunucu hatası oluştu', { endpoint, error: errorMessage });
  }

  // Kullanıcıya SADECE generic mesaj gönder
  const safeMessage = ERROR_MESSAGES[status] || ERROR_MESSAGES[500];

  return NextResponse.json(
    { 
      success: false, 
      error: safeMessage,
      // Debug için sadece dev ortamında detayı ver
      ...(process.env.NODE_ENV !== 'production' && { detail: errorMessage })
    }, 
    { status }
  );
}

/**
 * Zaten güvenli olduğu bilinen (kullanıcıya gösterilebilir) bir hata mesajı döner.
 * Form validasyon hataları gibi.
 * 
 * @param {string} message - Güvenli hata mesajı
 * @param {number} status - HTTP status
 * @returns {NextResponse} - JSON Response
 */
export function validationErrorResponse(message, status = 400) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}
