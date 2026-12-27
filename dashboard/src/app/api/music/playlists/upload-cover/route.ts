import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import path from 'path';
import fs from 'fs/promises';

export const dynamic = 'force-dynamic';

// SVG kaldırıldı - XSS açığı riski taşıyor (inline <script> ve onerror gömülebilir)
const ALLOWED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp'
];

// MIME tipine göre güvenli uzantı haritası (istemci tarafından gelen uzantı kullanılmaz)
const MIME_TO_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp'
};

// Dosya magic number doğrulaması: buffer'ın ilk byte'ları ile MIME tipini eşleştir
const MAGIC_NUMBERS = [
  { mime: 'image/png',  bytes: [0x89, 0x50, 0x4E, 0x47] },          // ‰PNG
  { mime: 'image/jpeg', bytes: [0xFF, 0xD8, 0xFF] },                 // ÿØÿ
  { mime: 'image/gif',  bytes: [0x47, 0x49, 0x46] },                 // GIF
  { mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46], offset4: [0x57, 0x45, 0x42, 0x50] } // RIFF....WEBP
];

function validateMagicNumber(buffer, declaredMime) {
  if (!buffer || buffer.length < 12) return false;

  for (const magic of MAGIC_NUMBERS) {
    const matchesStart = magic.bytes.every((byte, i) => buffer[i] === byte);
    if (matchesStart) {
      // WebP: ilk 4 byte RIFF, byte 8-11 WEBP olmalı
      if (magic.offset4) {
        const matchesOffset = magic.offset4.every((byte, i) => buffer[8 + i] === byte);
        if (!matchesOffset) continue;
      }
      // Doğrulanan magic number'ın MIME'ı, declare edilen MIME ile eşleşmeli
      const normalizedDeclared = declaredMime === 'image/jpg' ? 'image/jpeg' : declaredMime;
      const normalizedMagic = magic.mime === 'image/jpg' ? 'image/jpeg' : magic.mime;
      return normalizedDeclared === normalizedMagic;
    }
  }
  return false;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(request) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file) {
      return NextResponse.json({ error: 'Dosya bulunamadı.' }, { status: 400 });
    }

    // Validate file type (SVG artık kabul edilmiyor)
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({
        error: 'Desteklenmeyen dosya formatı. PNG, JPG, GIF veya WEBP yükleyebilirsiniz.'
      }, { status: 400 });
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({
        error: 'Dosya boyutu çok büyük. Maksimum 10MB yükleyebilirsiniz.'
      }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Magic number doğrulaması: dosya gerçekten iddia ettiği formatta mı?
    if (!validateMagicNumber(buffer, file.type)) {
      return NextResponse.json({
        error: 'Dosya içeriği belirtilen format ile eşleşmiyor. Geçerli bir resim dosyası yükleyin.'
      }, { status: 400 });
    }

    // Uzantıyı MIME tipine göre belirle (istemcinin file.name uzantısı kullanılmaz!)
    const ext = MIME_TO_EXT[file.type] || '.png';
    const fileName = `cover_${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;

    // Save to public/uploads/playlist-covers/
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'playlist-covers');
    await fs.mkdir(uploadDir, { recursive: true });

    const filePath = path.join(uploadDir, fileName);
    await fs.writeFile(filePath, buffer);

    const fileUrl = `/uploads/playlist-covers/${fileName}`;

    return NextResponse.json({ success: true, url: fileUrl });
  } catch (error) {
    console.error('Playlist cover upload error:', error);
    return NextResponse.json({ error: 'Dosya yükleme başarısız oldu.' }, { status: 500 });
  }
}
