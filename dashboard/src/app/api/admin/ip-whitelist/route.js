import { NextResponse } from 'next/server';
import { checkAdminAccess } from '@/lib/adminAccess';
import { getDatabase } from '@/lib/database';

export async function GET(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    // ip_whitelist tablosunu oluştur (eğer yoksa)
    db.prepare(`
      CREATE TABLE IF NOT EXISTS ip_whitelist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT UNIQUE NOT NULL,
        reason TEXT,
        created_at INTEGER,
        created_by TEXT
      )
    `).run();

    const whitelist = db.prepare('SELECT * FROM ip_whitelist ORDER BY created_at DESC').all();
    return NextResponse.json({ whitelist });
  } catch (error) {
    console.error('Admin API GET ip-whitelist error:', error);
    return NextResponse.json({ error: 'Veriler alınamadı' }, { status: 500 });
  }
}

export async function POST(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const { ipAddress, reason } = await request.json();
    if (!ipAddress) return NextResponse.json({ error: 'IP Adresi gerekli' }, { status: 400 });

    const db = getDatabase();
    const now = Date.now();
    
    // Tabloyu oluştur (eğer yoksa)
    db.prepare(`
      CREATE TABLE IF NOT EXISTS ip_whitelist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT UNIQUE NOT NULL,
        reason TEXT,
        created_at INTEGER,
        created_by TEXT
      )
    `).run();

    db.prepare(`
      INSERT OR REPLACE INTO ip_whitelist (ip_address, reason, created_at, created_by)
      VALUES (?, ?, ?, ?)
    `).run(ipAddress, reason || 'Admin Tarafından Eklendi', now, access.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin API POST ip-whitelist error:', error);
    return NextResponse.json({ error: 'İşlem başarısız' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const { searchParams } = new URL(request.url);
    const ipAddress = searchParams.get('ipAddress');
    
    if (!ipAddress) return NextResponse.json({ error: 'IP Adresi gerekli' }, { status: 400 });

    const db = getDatabase();
    db.prepare('DELETE FROM ip_whitelist WHERE ip_address = ?').run(ipAddress);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin API DELETE ip-whitelist error:', error);
    return NextResponse.json({ error: 'İşlem başarısız' }, { status: 500 });
  }
}
