import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { refreshToken } from '@/lib/discord';
import { getClientIP, getUserAgent, logSecurityEvent } from '@/lib/security/auditLogger';
import { checkApiRateLimit } from '@/lib/security/rateLimiter';

export async function POST(request) {
  const ipAddress = getClientIP(request);
  const userAgent = getUserAgent(request);
  
  // Rate Limit Kontrolü
  const rateLimit = checkApiRateLimit(ipAddress);
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Too Many Requests' }, { status: 429 });
  }
  
  try {
    const session = await getSession();
    
    if (!session.user || !session.tokens?.refresh_token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const newTokens = await refreshToken(session.tokens.refresh_token);
    
    // Update session
    session.tokens = {
      access_token: newTokens.access_token,
      refresh_token: newTokens.refresh_token,
      expires_at: Date.now() + (newTokens.expires_in * 1000)
    };
    
    await session.save();

    logSecurityEvent({
      eventType: 'token_refresh',
      userId: session.user.id,
      discordId: session.user.id,
      ipAddress,
      userAgent,
      action: 'Discord OAuth token yenilendi',
      success: true
    });
    
    return NextResponse.json({ success: true, expires_at: session.tokens.expires_at });
  } catch (error) {
    console.error('Token refresh error:', error);
    const session = await getSession();
    session.destroy();
    return NextResponse.json({ error: 'Failed to refresh token' }, { status: 401 });
  }
}
