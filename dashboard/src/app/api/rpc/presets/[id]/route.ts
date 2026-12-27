import { NextResponse } from 'next/server';
import { getRpcDatabase } from '@/lib/rpc/schema';
import { parsePositiveIntId, requireRpcAuth } from '@/lib/rpc/guard';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    const { id: rawId } = await context.params;
    const id = parsePositiveIntId(rawId);
    if (!id) {
      return NextResponse.json({ error: 'Geçersiz şablon ID.' }, { status: 400 });
    }

    const db = getRpcDatabase();
    const result = db
      .prepare('DELETE FROM user_rpc_presets WHERE id = ? AND user_id = ?')
      .run(id, auth.userId);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'Şablon bulunamadı.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('RPC presets [id] DELETE error:', error);
    return NextResponse.json({ error: 'Şablon silinemedi.' }, { status: 500 });
  }
}
