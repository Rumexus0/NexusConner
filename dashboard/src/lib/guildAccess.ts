import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { verifyGuildAccess } from './security/permissions';
import { getClientIP } from './security/auditLogger';
import { checkIpBan, applyProgressiveBan } from './security/ipSecurity';
import { initializeSecurityTables } from './security/dbTables';
import { PERMISSION_LEVELS } from './security/config';
import { validateCsrfToken } from './security/csrf';
import { checkApiRateLimit, checkGuildSettingsRateLimit } from './security/rateLimiter';
import { validateRequestBody } from './security/validator';
import { headers } from 'next/headers';
import { getGuildMemberLive } from './discord';

let dbInitialized = false;

export async function checkGuildAccess(guildId, request, requiredLevel = PERMISSION_LEVELS.MODERATOR) {
  if (!dbInitialized) {
    try {
      initializeSecurityTables();
      dbInitialized = true;
    } catch (e) {
      console.error('[SECURITY] Tablo oluşturma hatası:', e);
    }
  }

  const ipAddress = request ? getClientIP(request) : getClientIP({ headers: await headers() });

  // 1. IP Ban Kontrolü
  const banStatus = checkIpBan(ipAddress);
  if (banStatus.isBanned) {
    return { error: 'Erişim engellendi. (Ban)', status: 403 };
  }

  // 2. Session Al
  const session = await getSession();

  // 2.5. Bakım Modu Kontrolü
  try {
    const { getDatabase } = await import('@/lib/database');
    const db = getDatabase();
    const maintRow = db.prepare('SELECT * FROM maintenance_mode WHERE id = 1 AND enabled = 1').get();
    if (maintRow) {
      const { getBotConfig } = await import('@/lib/adminAccess');
      const config = getBotConfig();
      const owners = config?.bot?.owners || [];
      const allowedUsers = maintRow.allowed_users ? JSON.parse(maintRow.allowed_users) : [];
      const isOwner = session?.user?.id && (owners.includes(session.user.id) || allowedUsers.includes(session.user.id));
      
      if (!isOwner) {
        return { 
          error: `Dashboard bakım modundadır. Sebep: ${maintRow.reason || 'Bakım çalışması yapılmaktadır.'}`, 
          status: 503 
        };
      }
    }
  } catch (e) {
    // Bakım kontrolü hatasını yoksay
  }

  // 3. Yetki Doğrulama
  const access = await verifyGuildAccess(guildId, session, requiredLevel, ipAddress);
  if (!access.hasAccess) {
    // Yetkisiz erişim denemesi — sadece logla, banlama (authenticated kullanıcı olabilir)
    return { error: access.error, status: access.status };
  }

  // Eğer request varsa ek API güvenlik kontrollerini yap
  if (request) {
    // 4. Rate Limiting (Guild özel, mutasyonlar için daha sıkı olabilir)
    const rateLimit = request.method === 'GET' 
      ? checkApiRateLimit(ipAddress, session.user.id)
      : checkGuildSettingsRateLimit(ipAddress, session.user.id, guildId);
      
    if (!rateLimit.allowed) {
      return { error: 'Çok fazla istek gönderdiniz. Lütfen bekleyin.', status: 429, rateLimit };
    }

    // 5. CSRF Koruması (Sadece Mutasyonlar İçin)
    const csrfResult = validateCsrfToken(request);
    if (!csrfResult.valid) {
      // CSRF uyumsuzluğu — token süresi dolmuş olabilir, sadece reddet, banlama
      console.warn(`[SECURITY] CSRF validation failed (IP: ${ipAddress})`);
      return { error: 'Güvenlik doğrulaması başarısız (CSRF).', status: 403 };
    }

    // 6. Mutasyonlar İçin Gerçek Zamanlı Sunucu Kontrolü (Canlı Discord Ban/Kick kontrolü)
    if (request.method !== 'GET') {
      const liveMember = await getGuildMemberLive(guildId, session.user.id);
      if (!liveMember) {
        // Kullanıcı sunucuda değil! Banlanmış veya çıkmış. Cache nedeniyle buraya kadar gelmiş.
        console.warn(`[SECURITY] Banned/kicked user attempted mutation (ID: ${session.user.id}, Guild: ${guildId})`);
        return { error: 'Sunucuda bulunmuyorsunuz veya erişiminiz engellendi.', status: 403 };
      }
    }

    // 7. Request Body Validation & Sanitization (Injection Koruması)
    if (['POST', 'PUT', 'PATCH'].includes(request.method.toUpperCase())) {
      try {
        // Body'yi clone'layıp okuyoruz ki asıl route okuyabilsin
        const clonedRequest = request.clone();
        const contentType = clonedRequest.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const body = await clonedRequest.json();
          const validation = validateRequestBody(body, ipAddress, request.url);
          if (!validation.safe) {
            // Authenticated kullanıcıları BANLAMA — sadece logla ve reddet.
            // Base64 ve meşru veriler false positive tetikleyebilir.
            console.warn(`[SECURITY] Body validation failed for authenticated user: ${validation.attackType} (IP: ${ipAddress})`);
            return { error: 'Geçersiz veya tehlikeli girdi tespit edildi.', status: 400 };
          }
        }
      } catch (e) {
        // Body okunamadı veya parse edilemedi
      }
    }
  }
  
  return { 
    user: session.user, 
    guild: access.guild, 
    permissionLevel: access.permissionLevel,
    ipAddress 
  };
}
