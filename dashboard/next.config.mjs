import { SECURITY_HEADERS } from './src/lib/security/config.js';

// Yayin adresi env'den okunur:
//   SITE_URL=https://xxx.ngrok-free.app   (ngrok statik domain)
//   NGROK_DOMAIN=xxx.ngrok-free.app       (allowedDevOrigins icin)
function toHostname(value) {
  if (!value) return null;
  try {
    return new URL(value.startsWith('http') ? value : `https://${value}`).hostname;
  } catch {
    return null;
  }
}

const siteHost = toHostname(process.env.SITE_URL);
const ngrokHost = toHostname(process.env.NGROK_DOMAIN);

// ngrok domainleri her zaman degisebilir; dev modunda HMR/asset istekleri icin
// wildcard'lari da ekliyoruz.
const allowedDevOrigins = [
  ...new Set(
    [
      siteHost,
      ngrokHost,
      '*.ngrok-free.app',
      '*.ngrok-free.dev',
      '*.ngrok.io',
      '*.ngrok.app',
    ].filter(Boolean)
  ),
];

const rawBackendUrl = process.env.BACKEND_URL ? process.env.BACKEND_URL.trim().replace(/\/+$/, '') : null;
const backendUrl = rawBackendUrl
  ? (/^https?:\/\//i.test(rawBackendUrl) ? rawBackendUrl : `https://${rawBackendUrl}`)
  : null;

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins,
  turbopack: {
    root: process.cwd(),
  },

  // Native modülleri bundle etme, harici bırak
  serverExternalPackages: ['better-sqlite3'],

  // X-Powered-By: Next.js başlığını kaldır (Information Disclosure önlemi)
  poweredByHeader: false,

  // Enable compression
  compress: true,

  // Vercel'de BACKEND_URL tanımlıysa tüm API ve yüklenen dosyaları
  // yerel API route'larından ÖNCE (beforeFiles) Railway backend'ine yönlendir
  async rewrites() {
    if (!backendUrl) return [];
    return {
      beforeFiles: [
        { source: '/api/:path*', destination: `${backendUrl}/api/:path*` },
        { source: '/uploads/:path*', destination: `${backendUrl}/uploads/:path*` },
      ],
    };
  },

  async headers() {
    return [
      {
        // Tüm route'lara uygula
        source: '/:path*',
        headers: Object.entries(SECURITY_HEADERS).map(([key, value]) => ({
          key,
          value,
        })),
      },
    ];
  },
};

export default nextConfig;
