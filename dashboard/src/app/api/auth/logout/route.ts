import { NextResponse } from 'next/server';
import { logout, getSession } from '@/lib/session';
import { getClientIP, getUserAgent, logSecurityEvent } from '@/lib/security/auditLogger';

export async function POST(request) {
  const ipAddress = getClientIP(request);
  const userAgent = getUserAgent(request);
  
  try {
    const session = await getSession();
    const userId = session?.user?.id;

    await logout();

    if (userId) {
      logSecurityEvent({
        eventType: 'logout',
        userId,
        discordId: userId,
        ipAddress,
        userAgent,
        action: 'Kullanıcı çıkış yaptı',
        success: true
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json({ success: false, error: 'Çıkış yapılırken bir hata oluştu' }, { status: 500 });
  }
}

export async function GET(request) {
  const ipAddress = getClientIP(request);
  const userAgent = getUserAgent(request);
  
  try {
    const session = await getSession();
    const userId = session?.user?.id;

    await logout();

    if (userId) {
      logSecurityEvent({
        eventType: 'logout',
        userId,
        discordId: userId,
        ipAddress,
        userAgent,
        action: 'Kullanıcı çıkış yaptı (GET)',
        success: true
      });
    }

    return NextResponse.redirect(new URL('/', request.url));
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.redirect(new URL('/', request.url));
  }
}
