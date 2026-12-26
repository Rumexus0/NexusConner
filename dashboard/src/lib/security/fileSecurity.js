/**
 * ============================================================================
 * FILE SECURITY — Güvenli Dosya Yükleme Kontrolleri
 * ============================================================================
 * 
 * Sunucuya yüklenecek olan dosyaların güvenlik kontrollerini yapar.
 * MIME type doğrulama, uzantı kontrolü ve boyut limiti uygular.
 * 
 * OWASP: A4:2021 — Insecure Design (Unrestricted File Upload)
 * ============================================================================
 */

import { FILE_SECURITY_CONFIG } from './config.js';
import { logSecurityAlert } from './auditLogger.js';

/**
 * Yüklenen dosyanın güvenli olup olmadığını kontrol eder.
 * 
 * @param {File|Blob} file - Kontrol edilecek dosya
 * @param {string} ipAddress - Yükleyenin IP adresi (alarm için)
 * @returns {Object} - { isValid: boolean, error: string|null }
 */
export function validateFileUpload(file, ipAddress = '0.0.0.0') {
  if (!file) {
    return { isValid: false, error: 'Dosya bulunamadı' };
  }

  // 1. Boyut Kontrolü (Denial of Service koruması)
  if (file.size > FILE_SECURITY_CONFIG.maxFileSizeBytes) {
    const maxMb = Math.round(FILE_SECURITY_CONFIG.maxFileSizeBytes / (1024 * 1024));
    return { isValid: false, error: `Dosya boyutu çok büyük (Max ${maxMb}MB)` };
  }

  // 2. MIME Type Kontrolü
  const mimeType = file.type;
  if (!FILE_SECURITY_CONFIG.allowedMimeTypes.includes(mimeType)) {
    logSecurityAlert('invalid_file_upload_attempt', ipAddress, 'İzin verilmeyen dosya türü yüklenme denemesi (MIME)', {
      mimeType,
      fileName: file.name
    });
    return { isValid: false, error: 'Bu dosya türüne izin verilmiyor' };
  }

  // 3. Uzantı Kontrolü (Çift uzantı saldırısı koruması: file.php.jpg gibi)
  // File API browser'da name özelliğine sahiptir, server tarafında (formdata) kontrol edilebilir
  if (file.name) {
    const fileName = file.name.toLowerCase();
    
    // Tehlikeli uzantı kontrolü
    const hasBlockedExtension = FILE_SECURITY_CONFIG.blockedExtensions.some(ext => fileName.endsWith(ext));
    if (hasBlockedExtension) {
      logSecurityAlert('malicious_file_upload_attempt', ipAddress, 'Tehlikeli dosya uzantısı tespit edildi', {
        fileName: file.name
      });
      return { isValid: false, error: 'Güvenlik nedeniyle bu dosya reddedildi' };
    }

    // Çift uzantı kontrolü (örnek: shell.php.jpg -> .php de var içinde)
    const extensions = fileName.split('.').slice(1);
    const hasHiddenBlockedExt = extensions.some(ext => FILE_SECURITY_CONFIG.blockedExtensions.includes(`.${ext}`));
    
    if (hasHiddenBlockedExt) {
      logSecurityAlert('malicious_file_upload_attempt', ipAddress, 'Çift uzantı (Double Extension) saldırısı tespit edildi', {
        fileName: file.name
      });
      return { isValid: false, error: 'Güvenlik nedeniyle bu dosya reddedildi' };
    }
  }

  return { isValid: true, error: null };
}

/**
 * Kaydedilecek dosya için güvenli (rastgele) bir isim oluşturur.
 * Path Traversal saldırılarını önler.
 * 
 * @param {string} originalName - Orijinal dosya adı (sadece uzantıyı almak için)
 * @returns {string} - Güvenli dosya adı (ör: a1b2c3d4-timestamp.jpg)
 */
export function generateSafeFileName(originalName) {
  // UUID üretimi yerine crypto.randomBytes alternatifi (basit)
  const randomStr = Math.random().toString(36).substring(2, 15);
  const timestamp = Date.now();
  
  let extension = '';
  if (originalName && typeof originalName === 'string') {
    const parts = originalName.split('.');
    if (parts.length > 1) {
      extension = '.' + parts.pop().toLowerCase().replace(/[^a-z0-9]/g, ''); // Uzantıyı da sanitize et
    }
  }

  return `${randomStr}-${timestamp}${extension}`;
}
