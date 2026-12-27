import { NextResponse } from 'next/server';
import { exchangeCode, getUserInfo } from '@/lib/discord';
import { login, generateFingerprint, getSession } from '@/lib/session';
import { getDatabase } from '@/lib/database';
import { randomUUID } from 'crypto';
import { getClientIP, getUserAgent, logSecurityEvent } from '@/lib/security/auditLogger';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const state = searchParams.get('state');
  const requestOrigin = new URL(request.url).origin;
  const baseUrl =
    process.env.DISCORD_REDIRECT_URI || `${requestOrigin}/api/auth/callback`;
  
  const ipAddress = getClientIP(request);
  const userAgent = getUserAgent(request);

  if (error) {
    logSecurityEvent({
      eventType: 'oauth_denied',
      severity: 'warning',
      ipAddress,
      userAgent,
      action: 'Kullanıcı OAuth erişimini reddetti',
      success: false
    });
    return NextResponse.redirect(new URL('/?error=access_denied', baseUrl));
  }
  
  if (!code || !state) {
    return NextResponse.redirect(new URL('/', baseUrl));
  }
  
  try {
    // 1. State Doğrulaması (CSRF Koruması)
    const session = await getSession();
    const expectedState = session.oauthState;
    
    // Doğrulandıktan sonra state'i temizle
    session.oauthState = undefined;
    await session.save();

    if (!expectedState || state !== expectedState) {
      logSecurityEvent({
        eventType: 'oauth_csrf_attempt',
        severity: 'alert',
        ipAddress,
        userAgent,
        action: 'OAuth state parametresi uyuşmuyor',
        success: false
      });
      return NextResponse.redirect(new URL('/?error=invalid_state', baseUrl));
    }

    // 2. Token Exchange
    const tokenResponse = await exchangeCode(code);
    const userInfo = await getUserInfo(tokenResponse.access_token);
    
    // 3. Session Fixation Koruması (Session ID yenileme)
    session.destroy(); // Eski session'ı temizle
    
    // 4. Session Fingerprint
    const fingerprint = generateFingerprint(ipAddress, userAgent);

    // 5. Yeni Session Oluştur
    await login(
      userInfo, 
      tokenResponse.access_token, 
      tokenResponse.refresh_token,
      Date.now() + (tokenResponse.expires_in * 1000),
      fingerprint
    );
    
    // 6. Log session to DB
    const db = getDatabase();
    const sessionId = randomUUID();
    
    db.prepare(`
      INSERT INTO active_sessions (session_id, user_id, ip_address, user_agent, fingerprint, created_at, last_activity, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sessionId,
      userInfo.id,
      ipAddress,
      userAgent,
      fingerprint,
      Date.now(),
      Date.now(),
      Date.now() + (24 * 60 * 60 * 1000)
    );

    // Audit Log
    logSecurityEvent({
      eventType: 'login',
      userId: userInfo.id,
      discordId: userInfo.id,
      ipAddress,
      userAgent,
      action: 'Başarılı giriş',
      success: true
    });
    
    return NextResponse.redirect(new URL('/dashboard', baseUrl));
  } catch (err) {
    console.error('OAuth Callback Error:', err);
    logSecurityEvent({
      eventType: 'login_error',
      severity: 'error',
      ipAddress,
      userAgent,
      action: `Giriş hatası: ${err.message}`,
      success: false
    });
    return NextResponse.redirect(new URL('/?error=oauth_failed', baseUrl));
  }
}
