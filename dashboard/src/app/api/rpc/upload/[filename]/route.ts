import { NextResponse } from 'next/server';
import path from 'node:path';
import fs from 'node:fs/promises';
import { getRpcDatabase } from '@/lib/rpc/schema';
import { requireRpcAuth } from '@/lib/rpc/guard';
import { isSafeRpcFilename } from '@/lib/rpc/images';

interface RouteContext {
  params: Promise<{ filename: string }>;
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    const { filename } = await context.params;
    if (!isSafeRpcFilename(filename)) {
      return NextResponse.json({ error: 'Geçersiz dosya adı.' }, { status: 400 });
    }

    const db = getRpcDatabase();
    const record = db
      .prepare('SELECT id, filename FROM rpc_uploads WHERE filename = ? AND user_id = ?')
      .get(filename, auth.userId) as { id: number; filename: string } | undefined;

    if (!record) {
      return NextResponse.json({ error: 'Görsel bulunamadı.' }, { status: 404 });
    }

    db.prepare('DELETE FROM rpc_uploads WHERE id = ? AND user_id = ?').run(record.id, auth.userId);

    const filePath = path.join(process.cwd(), 'public', 'uploads', 'rpc', filename);
    await fs.unlink(filePath).catch(() => {});

    return NextResponse.json({ success: true, filename });
  } catch (error) {
    console.error('RPC upload DELETE error:', error);
    return NextResponse.json({ error: 'Görsel silinemedi.' }, { status: 500 });
  }
}
