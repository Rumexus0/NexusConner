/**
 * ============================================================================
 * SECURITY CONFIG — Merkezi Güvenlik Konfigürasyonu
 * ============================================================================
 * 
 * Tüm güvenlik parametreleri tek bir dosyada toplanmıştır.
 * Bu dosya değiştirilerek tüm güvenlik davranışları kontrol edilebilir.
 * 
 * OWASP Top 10 uyumlu güvenlik standartları uygulanmıştır.
 * ============================================================================
 */

// ─── SESSION KONFİGÜRASYONU ────────────────────────────────────────────────
export const SESSION_CONFIG = {
  // Session cookie adı
  cookieName: 'nexus_dashboard_session',
  
  // Session süresi: 24 saat (milisaniye)
  maxAge: 24 * 60 * 60 * 1000,
  
  // Cookie güvenlik bayrakları
  cookie: {
    httpOnly: true,      // JavaScript'ten erişimi engelle (XSS koruması)
    secure: process.env.NODE_ENV === 'production', // Sadece HTTPS üzerinden gönder
    sameSite: 'lax',     // 'lax' olmalı ki Discord'dan dönerken tarayıcı çerezi göndersin (strict olursa oauth bozulur)
    path: '/',           // Cookie'nin geçerli olduğu path
  },
  
  // Session fingerprint - Session Hijacking koruması
  // IP + User-Agent hash'i ile session'ın çalınıp başka yerden kullanılmasını engeller
  enableFingerprint: true,
};

// ─── RATE LIMIT KONFİGÜRASYONU ─────────────────────────────────────────────
export const RATE_LIMIT_CONFIG = {
  // Login rate limit: 5 deneme / 15 dakika
  login: {
    windowMs: 15 * 60 * 1000,  // 15 dakika penceresi
    maxRequests: 5,             // Maksimum deneme sayısı
    blockDurationMs: 15 * 60 * 1000, // Aşıldığında 15 dk engelle
  },
  
  // Genel API rate limit: 100 istek / dakika
  api: {
    windowMs: 60 * 1000,       // 1 dakika penceresi
    maxRequests: 100,           // Maksimum istek sayısı
    blockDurationMs: 60 * 1000, // Aşıldığında 1 dk engelle
  },
  
  // Guild ayarları rate limit: 10 istek / dakika (yazma işlemleri)
  guildSettings: {
    windowMs: 60 * 1000,       // 1 dakika penceresi
    maxRequests: 10,            // Maksimum istek sayısı
    blockDurationMs: 60 * 1000, // Aşıldığında 1 dk engelle
  },
  
  // Auth callback rate limit: 3 istek / dakika
  authCallback: {
    windowMs: 60 * 1000,
    maxRequests: 3,
    blockDurationMs: 5 * 60 * 1000,
  },
};

// ─── IP GÜVENLİK KONFİGÜRASYONU ───────────────────────────────────────────
export const IP_SECURITY_CONFIG = {
  // Geçici ban süresi: 1 saat
  tempBanDurationMs: 60 * 60 * 1000,
  
  // Permanent ban için gereken tekrarlı ihlal sayısı
  permanentBanThreshold: 3,
  
  // Geçici banların süresi dolduğunda otomatik temizlenme periyodu
  cleanupIntervalMs: 30 * 60 * 1000,
  
  // Proxy/VPN kontrolü aktif mi
  proxyCheckEnabled: false,
  
  // Güvenilir proxy header'ları (reverse proxy arkasındaysa)
  trustedProxyHeaders: ['x-forwarded-for', 'x-real-ip'],
};

// ─── CSRF KONFİGÜRASYONU ───────────────────────────────────────────────────
export const CSRF_CONFIG = {
  // CSRF token cookie adı
  cookieName: 'nexus_csrf_token',
  
  // CSRF token header adı (client tarafından gönderilir)
  headerName: 'x-csrf-token',
  
  // Token geçerlilik süresi: 1 saat
  tokenTTL: 60 * 60 * 1000,
  
  // CSRF koruması gerektiren HTTP methodları
  protectedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'],
  
  // CSRF korumasından muaf endpointler (OAuth callback gibi)
  exemptPaths: [
    '/api/auth/callback',
    '/api/auth/login',
  ],
};

// ─── INPUT VALIDATION KONFİGÜRASYONU ───────────────────────────────────────
export const VALIDATION_CONFIG = {
  // Discord Snowflake ID regex (17-20 haneli sayı)
  snowflakeRegex: /^\d{17,20}$/,
  
  // Maksimum string uzunlukları
  maxLengths: {
    prefix: 5,
    footerText: 128,
    welcomeMessage: 2000,
    goodbyeMessage: 2000,
    customCommandName: 50,
    customCommandResponse: 2000,
    giveawayPrize: 256,
    giveawayDescription: 1024,
    generalString: 500,
    url: 2048,
    color: 7, // #FFFFFF
  },
  
  // İzin verilen renk formatı
  colorRegex: /^#[0-9A-Fa-f]{6}$/,
  
  // URL validation regex
  urlRegex: /^https?:\/\/[^\s<>'"]+$/,
  
  // Tehlikeli karakter kalıpları (SQL Injection / XSS / Command Injection)
  dangerousPatterns: [
    /[<>]/g,                           // HTML tag karakterleri
    /javascript:/gi,                   // JavaScript protocol
    /on\w+\s*=/gi,                     // Event handler attributes
    /data:\s*text\/html/gi,            // Data URI HTML
    /vbscript:/gi,                     // VBScript protocol
  ],
};

// ─── ANOMALY DETECTION KONFİGÜRASYONU ──────────────────────────────────────
export const ANOMALY_CONFIG = {
  // Yüksek hız API kullanımı eşiği (saniye başına istek)
  highSpeedThreshold: 10,
  
  // Login deneme limiti (anomali tespiti için)
  loginAttemptThreshold: 10,
  loginAttemptWindowMs: 30 * 60 * 1000, // 30 dakika
  
  // Farklı IP'den giriş kontrolü
  multiIPThreshold: 3,         // 3 farklı IP'den giriş → alarm
  multiIPWindowMs: 60 * 60 * 1000, // 1 saat içinde
  
  // Bilinmeyen endpoint deneme eşiği
  unknownEndpointThreshold: 5,
  unknownEndpointWindowMs: 5 * 60 * 1000, // 5 dakika
  
  // Attack pattern eşikleri
  sqlInjectionThreshold: 1,    // Tek deneme bile alarm
  xssThreshold: 1,             // Tek deneme bile alarm
  pathTraversalThreshold: 1,   // Tek deneme bile alarm
};

// ─── AUDIT LOG KONFİGÜRASYONU ──────────────────────────────────────────────
export const AUDIT_CONFIG = {
  // Log saklama süresi: 90 gün
  retentionDays: 90,
  
  // Güvenlik logları saklama süresi: 365 gün
  securityRetentionDays: 365,
  
  // Log temizleme periyodu: 24 saat
  cleanupIntervalMs: 24 * 60 * 60 * 1000,
};

// ─── FILE SECURITY KONFİGÜRASYONU ──────────────────────────────────────────
export const FILE_SECURITY_CONFIG = {
  // Maksimum dosya boyutu: 5MB
  maxFileSizeBytes: 5 * 1024 * 1024,
  
  // İzin verilen MIME tipleri
  allowedMimeTypes: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
  ],
  
  // Engellenecek dosya uzantıları
  blockedExtensions: [
    '.exe', '.bat', '.cmd', '.sh', '.ps1', '.vbs', '.js', '.jar',
    '.msi', '.dll', '.sys', '.com', '.scr', '.pif', '.hta',
    '.cpl', '.msp', '.inf', '.reg', '.rgs', '.ws', '.wsf',
  ],
};

// ─── PERMISSION SEVİYELERİ ─────────────────────────────────────────────────
export const PERMISSION_LEVELS = {
  VIEWER: 0,       // Sadece okuma
  MODERATOR: 1,    // Moderasyon işlemleri
  ADMINISTRATOR: 2, // Yönetim işlemleri
  OWNER: 3,        // Tam yetki
};

// Discord permission bitfield'ları
export const DISCORD_PERMISSIONS = {
  ADMINISTRATOR: 0x8n,
  MANAGE_GUILD: 0x20n,
  MANAGE_CHANNELS: 0x10n,
  MANAGE_ROLES: 0x10000000n,
  MANAGE_MESSAGES: 0x2000n,
  KICK_MEMBERS: 0x2n,
  BAN_MEMBERS: 0x4n,
  MODERATE_MEMBERS: 0x10000000000n,
};

// ─── SECURITY HEADERS ──────────────────────────────────────────────────────
export const SECURITY_HEADERS = {
  // Content Security Policy — XSS korumasının temel taşı
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",  // Next.js gereksinimi
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' https://cdn.discordapp.com https://media.discordapp.net https://i.ytimg.com https://*.ytimg.com https://images.unsplash.com https://*.unsplash.com https://*.dzcdn.net https://*.deezer.com https://*.mzstatic.com https://*.scdn.co https://*.spotifycdn.com data: blob: https:",
    "media-src 'self' blob: data: https:",
    "connect-src 'self' https://discord.com https://discordapp.com https://api.deezer.com https://itunes.apple.com https://*.ngrok-free.app https://*.ngrok-free.dev https://*.ngrok.io https://*.ngrok.app",
    "frame-ancestors 'none'",         // Clickjacking koruması
    "base-uri 'self'",               // Base tag injection koruması
    "form-action 'self'",            // Form action hijacking koruması
    "object-src 'none'",             // Plugin-based attack koruması
  ].join('; '),
  
  // HTTP Strict Transport Security — HTTPS zorunluluğu
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  
  // Clickjacking koruması
  'X-Frame-Options': 'DENY',
  
  // MIME type sniffing koruması
  'X-Content-Type-Options': 'nosniff',
  
  // XSS filtresi
  'X-XSS-Protection': '1; mode=block',
  
  // Referrer politikası — bilgi sızıntısını engelle
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  
  // Permissions Policy — tarayıcı özellik erişimini kısıtla
  'Permissions-Policy': [
    'camera=()',
    'microphone=()',
    'geolocation=()',
    'payment=()',
    'usb=()',
    'magnetometer=()',
    'gyroscope=()',
    'accelerometer=()',
  ].join(', '),
  
  // DNS prefetch kontrolü
  'X-DNS-Prefetch-Control': 'off',
  
  // Download güvenliği
  'X-Download-Options': 'noopen',
  
  // IE uyumluluk modu kapatma
  'X-Permitted-Cross-Domain-Policies': 'none',
};
