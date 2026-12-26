import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSession } from '@/lib/session';

import { getClientIP, logSecurityEvent } from '@/lib/security/auditLogger';
import { checkLoginRateLimit } from '@/lib/security/rateLimiter';
import { applyProgressiveBan, checkIpBan } from '@/lib/security/ipSecurity';
import { initializeSecurityTables } from '@/lib/security/dbTables';

let dbInitialized = false;

export async function GET(request) {
  if (!dbInitialized) {
    try {
      initializeSecurityTables();
      dbInitialized = true;
    } catch(e) {}
  }

  const ipAddress = getClientIP(request);
  
  // 1. IP Ban Kontrolü
  const banStatus = checkIpBan(ipAddress);
  if (banStatus.isBanned) {
    return NextResponse.redirect(new URL('/banned', request.url));
  }

  // 2. Login Rate Limiting
  const rateLimit = checkLoginRateLimit(ipAddress);
  if (!rateLimit.allowed) {
    applyProgressiveBan(ipAddress, 'Brute Force login denemesi');
    logSecurityEvent({
      eventType: 'rate_limit',
      severity: 'warning',
      userId: 'anonymous',
      ipAddress,
      action: 'Çok fazla login isteği',
      success: false
    });
    return NextResponse.json({ error: 'Çok fazla istek.' }, { status: 429 });
  }

  const clientId = process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID;
  const requestOrigin = new URL(request.url).origin;
  const redirectUri = encodeURIComponent(
    process.env.DISCORD_REDIRECT_URI || `${requestOrigin}/api/auth/callback`
  );
  
  // Cryptographically secure state üret (CSRF koruması için)
  const state = crypto.randomBytes(16).toString('hex');
  
  // State'i session'a kaydet ki callback'te doğrulayabilelim
  const session = await getSession();
  session.oauthState = state;
  await session.save();
  
  const url = `https://discord.com/api/oauth2/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=identify%20guilds&state=${state}`;
  
  return NextResponse.redirect(url);
}
