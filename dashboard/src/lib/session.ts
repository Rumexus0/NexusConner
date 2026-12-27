import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { SESSION_CONFIG } from './security/config';
import crypto from 'crypto';

function resolveSessionPassword() {
  const pw = process.env.SESSION_PASSWORD;
  if (pw && pw.length >= 32) return pw;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_PASSWORD env variable must be set (min 32 chars) in production.');
  }
  return 'dev_only_nexus_session_password_change_me_32chars';
}

const sessionOptions = {
  get password() { return resolveSessionPassword(); },
  cookieName: SESSION_CONFIG.cookieName,
  ttl: SESSION_CONFIG.maxAge / 1000,
  cookieOptions: {
    secure: SESSION_CONFIG.cookie.secure,
    httpOnly: SESSION_CONFIG.cookie.httpOnly,
    sameSite: SESSION_CONFIG.cookie.sameSite,
    path: SESSION_CONFIG.cookie.path,
  },
};

export async function getSession(): Promise<any> {
  const cookieStore = await cookies();
  const session = await getIronSession<Record<string, any>>(cookieStore, sessionOptions as any);
  return session;
}

/**
 * IP ve User-Agent üzerinden session fingerprint oluşturur.
 * Session Hijacking saldırılarına karşı koruma sağlar.
 */
export function generateFingerprint(ip, userAgent) {
  if (!SESSION_CONFIG.enableFingerprint) return null;
  // User-Agent tabanlı parmak izi: ngrok tüneli, dinamik ISP ve mobil ağlarda
  // IP değiştiğinde kullanıcının oturumunun sebepsiz yere sonlandırılmasını önler.
  const hash = crypto.createHash('sha256');
  hash.update(`${userAgent || 'unknown-ua'}-${process.env.SESSION_PASSWORD || 'nexus_session_salt'}`);
  return hash.digest('hex');
}

export async function login(userData, accessToken, refreshToken, expiresAt, fingerprint = null) {
  const session = await getSession();
  
  session.user = {
    id: userData.id,
    username: userData.username,
    discriminator: userData.discriminator,
    avatar: userData.avatar,
    global_name: userData.global_name
  };
  
  session.tokens = {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt
  };

  if (fingerprint) {
    session.fingerprint = fingerprint;
  }
  
  await session.save();
  return session;
}

export async function logout() {
  const session = await getSession();
  session.destroy();
}
