import { getSession } from '@/lib/session';
import fs from 'fs';
import path from 'path';

// Bot config.json dosyasını oku
let cachedConfig = null;
let lastReadTime = 0;

export function getBotConfig() {
  const now = Date.now();
  // 5 dakikada bir cache yenile
  if (cachedConfig && (now - lastReadTime < 5 * 60 * 1000)) {
    return cachedConfig;
  }

  try {
    const configPath = path.join(process.cwd(), '../config.json');
    if (fs.existsSync(configPath)) {
      const configData = fs.readFileSync(configPath, 'utf8');
      cachedConfig = JSON.parse(configData);
      lastReadTime = now;
      return cachedConfig;
    }
  } catch (error) {
    console.error('Config okuma hatası:', error);
  }
  return null;
}

export async function checkAdminAccess() {
  const session = await getSession();
  
  if (!session?.user?.id) {
    return { hasAccess: false, error: 'Oturum bulunamadı', status: 401 };
  }

  const config = getBotConfig();
  const owners = config?.bot?.owners || [];

  if (!owners.includes(session.user.id)) {
    return { hasAccess: false, error: 'Bu sayfaya erişim yetkiniz yok', status: 403 };
  }

  return { hasAccess: true, user: session.user };
}
