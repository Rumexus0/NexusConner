/**
 * ============================================================================
 * DATABASE SECURITY — Güvenli SQL Sorguları ve Validation
 * ============================================================================
 * 
 * Dinamik query oluşturma risklerini ortadan kaldıran yardımcı fonksiyonlar.
 * SQL Injection (A3:2021) açıklarını önlemek için kullanılır.
 * ============================================================================
 */

import { logSecurityAlert } from './auditLogger.js';

/**
 * Dinamik UPDATE veya INSERT sorgularında kullanılacak kolon isimlerinin 
 * veritabanında gerçekten var olduğundan ve izin verildiğinden emin olur.
 * 
 * @param {string[]} requestedColumns - İstenen kolon isimleri dizisi
 * @param {string[]} allowedColumns - İzin verilen/var olan kolonlar (Whitelist)
 * @param {string} ipAddress - Client IP (alarm için)
 * @returns {Object} - { validColumns: string[], invalidColumns: string[] }
 */
export function filterAllowedColumns(requestedColumns, allowedColumns, ipAddress = '0.0.0.0') {
  const validColumns = [];
  const invalidColumns = [];

  for (const col of requestedColumns) {
    if (allowedColumns.includes(col)) {
      validColumns.push(col);
    } else {
      invalidColumns.push(col);
    }
  }

  // Eğer geçersiz bir kolon gönderildiyse bu bir Mass Assignment veya SQL Injection denemesi olabilir
  if (invalidColumns.length > 0) {
    logSecurityAlert('mass_assignment_attempt', ipAddress, 'İzin verilmeyen kolon güncellenmeye çalışıldı', {
      invalidColumns,
      allowedColumns
    });
  }

  return { validColumns, invalidColumns };
}

/**
 * Dinamik sorgular için güvenli SET clause oluşturur.
 * Örnek kullanım: const { setClause, values } = buildSecureUpdateSet(data, allowedFields);
 * 
 * @param {Object} data - Güncellenecek veriler { column: value }
 * @param {string[]} allowedColumns - İzin verilen kolonlar whitelist'i
 * @param {string} ipAddress - Client IP
 * @returns {Object} - { setClause: string, values: any[], hasValidFields: boolean }
 */
export function buildSecureUpdateSet(data, allowedColumns, ipAddress = '0.0.0.0') {
  const fields = [];
  const values = [];

  const requestedKeys = Object.keys(data);
  const { validColumns } = filterAllowedColumns(requestedKeys, allowedColumns, ipAddress);

  for (const key of validColumns) {
    fields.push(`${key} = ?`); // Güvenli (Whitelist ile doğrulandı)
    
    // Değerleri uygun formata getir
    const value = data[key];
    if (typeof value === 'object' && value !== null) {
      values.push(JSON.stringify(value));
    } else {
      values.push(value);
    }
  }

  return {
    setClause: fields.join(', '),
    values,
    hasValidFields: fields.length > 0
  };
}

/**
 * Sıralama (ORDER BY) işleminde SQL Injection'ı engeller.
 * Sadece whitelist'teki kolonlara ve ASC/DESC yönlerine izin verir.
 * 
 * @param {string} column - Sıralanacak kolon
 * @param {string} direction - Yön (ASC/DESC)
 * @param {string[]} allowedColumns - İzin verilen sıralama kolonları
 * @param {string} defaultColumn - Fallback kolon
 * @returns {string} - Güvenli ORDER BY string'i ("column ASC" şeklinde)
 */
export function buildSecureOrderBy(column, direction, allowedColumns, defaultColumn) {
  const safeColumn = allowedColumns.includes(column) ? column : defaultColumn;
  const safeDir = (direction && direction.toUpperCase() === 'DESC') ? 'DESC' : 'ASC';
  
  return `${safeColumn} ${safeDir}`;
}
