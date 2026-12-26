import { NextResponse } from 'next/server';
import { checkAdminAccess } from '@/lib/adminAccess';
import { getDatabase } from '@/lib/database';

export async function GET() {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();

    // Tablo oluştur (yoksa)
    db.prepare(`
      CREATE TABLE IF NOT EXISTS maintenance_mode (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        enabled BOOLEAN DEFAULT false,
        reason TEXT DEFAULT 'Bakım çalışması yapılmaktadır.',
        allowed_users TEXT DEFAULT '[]'
      )
    `).run();

    const row = db.prepare('SELECT * FROM maintenance_mode WHERE id = 1').get();

    return NextResponse.json({
      enabled: row ? !!row.enabled : false,
      reason: row?.reason || 'Bakım çalışması yapılmaktadır.',
      allowedUsers: row?.allowed_users ? JSON.parse(row.allowed_users) : []
    });
  } catch (error) {
    console.error('Admin maintenance GET error:', error);
    return NextResponse.json({ error: 'Bakım modu bilgisi alınamadı' }, { status: 500 });
  }
}

export async function PUT(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();

    // Tablo oluştur (yoksa)
    db.prepare(`
      CREATE TABLE IF NOT EXISTS maintenance_mode (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        enabled BOOLEAN DEFAULT false,
        reason TEXT DEFAULT 'Bakım çalışması yapılmaktadır.',
        allowed_users TEXT DEFAULT '[]'
      )
    `).run();

    const enabled = body.enabled ? 1 : 0;
    const reason = body.reason || 'Bakım çalışması yapılmaktadır.';

    // config.json'dan owner listesini al — bakım modunda owner'lar her zaman erişebilsin
    const { getBotConfig } = await import('@/lib/adminAccess');
    const config = getBotConfig();
    const owners = config?.bot?.owners || [];

    db.prepare(`
      INSERT OR REPLACE INTO maintenance_mode (id, enabled, reason, allowed_users)
      VALUES (1, ?, ?, ?)
    `).run(enabled, reason, JSON.stringify(owners));

    return NextResponse.json({
      success: true,
      enabled: !!enabled,
      reason
    });
  } catch (error) {
    console.error('Admin maintenance PUT error:', error);
    return NextResponse.json({ error: 'Bakım modu güncellenemedi' }, { status: 500 });
  }
}
