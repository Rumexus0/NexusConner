import { NextResponse } from 'next/server';
import { getSession, generateFingerprint } from '@/lib/session';
import { getClientIP, getUserAgent, logSecurityEvent } from '@/lib/security/auditLogger';

export async function GET(request) {
  const session = await getSession();
  
  if (!session.user) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  // Session Hijacking Koruması - Fingerprint kontrolü
  const ipAddress = getClientIP(request);
  const userAgent = getUserAgent(request);
  const currentFingerprint = generateFingerprint(ipAddress, userAgent);

  if (session.fingerprint && session.fingerprint !== currentFingerprint) {
    // Session çalınmış olabilir!
    logSecurityEvent({
      eventType: 'session_hijacking_attempt',
      severity: 'alert',
      userId: session.user.id,
      discordId: session.user.id,
      ipAddress,
      userAgent,
      action: 'Session fingerprint uyuşmazlığı tespit edildi',
      success: false
    });
    
    session.destroy();
    return NextResponse.json({ authenticated: false, error: 'Oturum güvenliği ihlali' }, { status: 401 });
  }
  
  // Check if user is an owner
  const { getBotConfig } = await import('@/lib/adminAccess');
  const config = getBotConfig();
  const isOwner = config?.bot?.owners?.includes(session.user.id) || false;

  return NextResponse.json({ 
    authenticated: true,
    user: { ...session.user, isOwner } 
  });
}
