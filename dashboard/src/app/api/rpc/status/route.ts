import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getRpcDatabase } from '@/lib/rpc/schema';
import type { RpcStatusResponse } from '@/lib/rpc/types';

interface SessionShape {
  user?: { id?: string };
}

interface ActiveRow {
  id: number;
  name: string;
}

export async function GET() {
  try {
    const session = (await getSession()) as SessionShape;
    const userId = session?.user?.id;

    let activeProfile: ActiveRow | undefined;
    if (userId) {
      const db = getRpcDatabase();
      activeProfile = db
        .prepare('SELECT id, name FROM rpc_profiles WHERE user_id = ? AND is_active = 1 LIMIT 1')
        .get(userId) as ActiveRow | undefined;
    }

    const payload: RpcStatusResponse = {
      authenticated: Boolean(userId),
      activeProfileId: activeProfile?.id ?? null,
      activeProfileName: activeProfile?.name ?? null,
      directWebPublishingSupported: false,
      reason:
        'Discord, bağımsız bir web sitesinden veya uzak sunucudan kişisel profile Rich Presence yayını için resmi bir REST API sağlamaz. OAuth2 girişi tek başına profil durumu değiştirmez; gerçek yayın için yerel Discord IPC istemcisi veya Discord Activity iframe ortamı gerekir.',
      supportedTransports: [
        'Web Konfigürasyon & Canlı Önizleme (Aktif)',
        'JSON / Node.js / Python Yerel IPC Script Dışa Aktarımı (Aktif)',
        'Discord Embedded App SDK (Yalnızca Activity iframe içinde — planlanabilir)',
      ],
      officialDocsUrl: 'https://discord.com/developers/docs/rich-presence/overview',
      serverTime: Date.now(),
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error('RPC status GET error:', error);
    return NextResponse.json({ error: 'Entegrasyon durumu alınamadı.' }, { status: 500 });
  }
}
