import { NextResponse } from 'next/server';
import { getRpcDatabase, mapRpcProfileRow, type RpcProfileRow } from '@/lib/rpc/schema';
import { parsePositiveIntId, requireRpcAuth } from '@/lib/rpc/guard';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    const { id: rawId } = await context.params;
    const id = parsePositiveIntId(rawId);
    if (!id) {
      return NextResponse.json({ error: 'Geçersiz profil ID.' }, { status: 400 });
    }

    const db = getRpcDatabase();
    const now = Date.now();

    const activateTx = db.transaction((targetId: number, userId: string) => {
      const target = db
        .prepare('SELECT id FROM rpc_profiles WHERE id = ? AND user_id = ?')
        .get(targetId, userId) as { id: number } | undefined;
      if (!target) return false;

      db.prepare('UPDATE rpc_profiles SET is_active = 0 WHERE user_id = ? AND is_active = 1').run(userId);
      db.prepare('UPDATE rpc_profiles SET is_active = 1, updated_at = ? WHERE id = ? AND user_id = ?').run(
        now,
        targetId,
        userId
      );
      return true;
    });

    const ok = activateTx(id, auth.userId);
    if (!ok) {
      return NextResponse.json({ error: 'RPC profili bulunamadı.' }, { status: 404 });
    }

    const updated = db
      .prepare('SELECT * FROM rpc_profiles WHERE id = ? AND user_id = ?')
      .get(id, auth.userId) as RpcProfileRow | undefined;

    return NextResponse.json({
      success: true,
      profile: updated ? mapRpcProfileRow(updated) : null,
      directWebPublishingSupported: false,
      note: 'Profil web panelinde seçili olarak işaretlendi. Tarayıcıdan doğrudan Discord profil yayını desteklenmez.',
    });
  } catch (error) {
    console.error('RPC activate error:', error);
    return NextResponse.json({ error: 'Profil aktifleştirilemedi.' }, { status: 500 });
  }
}
