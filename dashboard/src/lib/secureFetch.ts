/**
 * ============================================================================
 * SECURE FETCH UTILITY — Frontend API İstek Yöneticisi
 * ============================================================================
 * 
 * Frontend'den backend'e yapılan tüm istekleri güvenli hale getirir:
 * - CSRF token'ı otomatik ekler (POST, PUT, DELETE)
 * - 401 (Unauthorized) hatalarında otomatik token refresh dener
 * - Rate limit başlıklarını okur
 * 
 * OWASP: A5:2021 — Security Misconfiguration
 * ============================================================================
 */

import { CSRF_CONFIG } from './security/config';

// Cookie'den token okuyan yardımcı fonksiyon
function getCookie(name) {
  if (typeof document === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
}

/**
 * Gelişmiş fetch wrapper.
 * CSRF, otomatik refresh ve hata yönetimi yapar.
 * 
 * @param {string} url - API endpoint
 * @param {Object} options - Fetch options
 * @returns {Promise<Response>}
 */
export async function secureFetch(url: string, options: any = {}): Promise<Response> {
  // Varsayılan method GET
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  // Mutating istekler için CSRF token ekle
  if (CSRF_CONFIG.protectedMethods.includes(method)) {
    const csrfToken = getCookie(CSRF_CONFIG.cookieName);
    if (csrfToken) {
      headers.set(CSRF_CONFIG.headerName, csrfToken);
    }
  }

  // JSON content-type varsayılan
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const fetchOptions: any = { ...options, headers };
  
  try {
    let response = await fetch(url, fetchOptions);

    // Otomatik Token Refresh
    if (response.status === 401 && !options._retry) {
      const refreshHeaders = new Headers();
      const csrfToken = getCookie(CSRF_CONFIG.cookieName);
      if (csrfToken) refreshHeaders.set(CSRF_CONFIG.headerName, csrfToken);
      const refreshResponse = await fetch('/api/auth/refresh', { method: 'POST', headers: refreshHeaders });
      
      if (refreshResponse.ok) {
        // Refresh başarılı, asıl isteği tekrar dene
        fetchOptions._retry = true;
        response = await fetch(url, fetchOptions);
      } else {
        // Refresh başarısız, session tamamen bitti
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/?error=')) {
          // If we are on dashboard, redirect to home with error
          if (window.location.pathname.startsWith('/dashboard')) {
            window.location.href = '/?error=session_expired';
          }
        }
      }
    }

    // Ban kontrolü
    if (response.status === 403) {
      const cloned = response.clone();
      try {
        const data = await cloned.json();
        if ((data.error && data.error.includes('Ban')) || data.error === 'Erişim engellendi.') {
          if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/banned')) {
            window.location.href = '/banned';
            return new Promise(() => {}); // Yönlendirme tamamlanana kadar bekle
          }
        }
      } catch (e) {}
    }

    return response;
  } catch (error) {
    console.error('Fetch hatası:', error);
    throw error;
  }
}
