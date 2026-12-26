import { NextResponse } from 'next/server';
import { SESSION_CONFIG, CSRF_CONFIG, SECURITY_HEADERS } from './lib/security/config';

// Edge runtime'da crypto.getRandomValues kullanılır
function generateCsrfToken() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function middleware(request) {
  const url = request.nextUrl.clone();
  const response = NextResponse.next();
  const isApi = url.pathname.startsWith('/api/');
  const isDashboard = url.pathname.startsWith('/dashboard');

  // Güvenlik headerlarını Next.config'e ek olarak middleware'de de ekleyebiliriz (garanti)
  Object.entries(SECURITY_HEADERS).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  // CSRF Token oluşturma (İlk girişte)
  let csrfToken = request.cookies.get(CSRF_CONFIG.cookieName)?.value;
  if (!csrfToken) {
    csrfToken = generateCsrfToken();
    response.cookies.set({
      name: CSRF_CONFIG.cookieName,
      value: csrfToken,
      path: '/',
      maxAge: CSRF_CONFIG.tokenTTL / 1000,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
  }

  // Dashboard ve Music rotaları için oturum kontrolü
  if (isDashboard || url.pathname.startsWith('/music')) {
    const sessionCookie = request.cookies.get(SESSION_CONFIG.cookieName);
    if (!sessionCookie) {
      url.pathname = '/';
      url.searchParams.set('error', 'unauthorized');
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
