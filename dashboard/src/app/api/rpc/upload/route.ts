import { NextResponse } from 'next/server';
import path from 'node:path';
import fs from 'node:fs/promises';
import { getRpcDatabase } from '@/lib/rpc/schema';
import { requireRpcAuth } from '@/lib/rpc/guard';
import {
  RPC_MAX_UPLOAD_BYTES,
  detectImageSignature,
  generateRpcImageFilename,
} from '@/lib/rpc/images';

export async function POST(request: Request) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    const formData = await request.formData();
    const entry = formData.get('file');
    if (!(entry instanceof File)) {
      return NextResponse.json({ error: 'Görsel dosyası bulunamadı.' }, { status: 400 });
    }

    if (entry.size === 0) {
      return NextResponse.json({ error: 'Boş dosya yüklenemez.' }, { status: 400 });
    }

    if (entry.size > RPC_MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'Dosya boyutu en fazla 5 MB olabilir.' }, { status: 400 });
    }

    const buffer = new Uint8Array(await entry.arrayBuffer());
    const detected = detectImageSignature(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: 'Yalnızca gerçek PNG, JPG, WebP veya GIF görselleri yüklenebilir.' },
        { status: 400 }
      );
    }

    const filename = generateRpcImageFilename(detected.ext);
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'rpc');
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    const url = `/uploads/rpc/${filename}`;
    const db = getRpcDatabase();
    db.prepare(
      'INSERT INTO rpc_uploads (user_id, filename, mime_type, size_bytes, url, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(auth.userId, filename, detected.mimeType, buffer.byteLength, url, Date.now());

    return NextResponse.json(
      {
        success: true,
        filename,
        url,
        mimeType: detected.mimeType,
        sizeBytes: buffer.byteLength,
        warning: detected.isAnimatedFormat
          ? 'GIF görseller tüm Discord Rich Presence istemcilerinde animasyonlu olarak desteklenmeyebilir.'
          : null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('RPC upload POST error:', error);
    return NextResponse.json({ error: 'Görsel yüklenemedi.' }, { status: 500 });
  }
}
