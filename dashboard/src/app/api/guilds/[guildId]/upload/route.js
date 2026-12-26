import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import path from 'path';
import fs from 'fs/promises';

const ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request, { params }) {
  const { guildId } = await params;
  if (!/^\d{17,20}$/.test(String(guildId || ''))) {
    return NextResponse.json({ error: 'Geçersiz sunucu ID.' }, { status: 400 });
  }
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file) {
      return NextResponse.json({ error: 'Dosya bulunamadı.' }, { status: 400 });
    }

    const ext = (path.extname(file.name || '') || '').toLowerCase();
    if (!ALLOWED_EXTS.has(ext) || (file.type && !ALLOWED_MIMES.has(file.type))) {
      return NextResponse.json({ error: 'Yalnızca PNG, JPG, WEBP veya GIF dosyaları yüklenebilir.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'Dosya boyutu 10 MB sınırını aşıyor.' }, { status: 400 });
    }

    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 10)}${ext}`;
    
    // public/uploads/[guildId] dizinini oluştur
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', guildId);
    await fs.mkdir(uploadDir, { recursive: true });

    // Dosyayı kaydet
    const filePath = path.join(uploadDir, fileName);
    await fs.writeFile(filePath, buffer);

    // URL'yi döndür
    const fileUrl = `/uploads/${guildId}/${fileName}`;

    return NextResponse.json({ success: true, url: fileUrl });
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json({ error: 'Dosya yükleme başarısız oldu.' }, { status: 500 });
  }
}
