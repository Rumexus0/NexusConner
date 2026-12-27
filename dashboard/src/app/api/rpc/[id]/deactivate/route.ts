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
    const result = db
      .prepare('UPDATE rpc_profiles SET is_active = 0, updated_at = ? WHERE id = ? AND user_id = ?')
      .run(now, id, auth.userId);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'RPC profili bulunamadı.' }, { status: 404 });
    }

    const updated = db
      .prepare('SELECT * FROM rpc_profiles WHERE id = ? AND user_id = ?')
      .get(id, auth.userId) as RpcProfileRow | undefined;

    return NextResponse.json({
      success: true,
      profile: updated ? mapRpcProfileRow(updated) : null,
    });
  } catch (error) {
    console.error('RPC deactivate error:', error);
    return NextResponse.json({ error: 'Profil devre dışı bırakılamadı.' }, { status: 500 });
  }
}
