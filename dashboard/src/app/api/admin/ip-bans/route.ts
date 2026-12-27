import { NextResponse } from 'next/server';
import { checkAdminAccess } from '@/lib/adminAccess';
import { getDatabase } from '@/lib/database';

export async function GET(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const bans = db.prepare('SELECT * FROM ip_bans ORDER BY banned_at DESC').all();
    return NextResponse.json({ bans });
  } catch (error) {
    console.error('Admin API GET ip-bans error:', error);
    return NextResponse.json({ error: 'Veriler alınamadı' }, { status: 500 });
  }
}

export async function POST(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const { ipAddress, reason, banType, durationMs } = await request.json();
    if (!ipAddress) return NextResponse.json({ error: 'IP Adresi gerekli' }, { status: 400 });

    const db = getDatabase();
    const now = Date.now();
    
    if (banType === 'permanent') {
      db.prepare(`
        INSERT OR REPLACE INTO ip_bans (ip_address, ban_type, reason, banned_at, expires_at, created_by)
        VALUES (?, 'permanent', ?, ?, NULL, ?)
      `).run(ipAddress, reason || 'Admin Manuel Ban', now, access.user.id);
    } else {
      const expiresAt = now + (durationMs || 60 * 60 * 1000);
      db.prepare(`
        INSERT OR REPLACE INTO ip_bans (ip_address, ban_type, reason, violation_count, banned_at, expires_at, created_by)
        VALUES (?, 'temp', ?, 1, ?, ?, ?)
      `).run(ipAddress, reason || 'Admin Manuel Geçici Ban', now, expiresAt, access.user.id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin API POST ip-bans error:', error);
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
    db.prepare('DELETE FROM ip_bans WHERE ip_address = ?').run(ipAddress);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin API DELETE ip-bans error:', error);
    return NextResponse.json({ error: 'İşlem başarısız' }, { status: 500 });
  }
}
