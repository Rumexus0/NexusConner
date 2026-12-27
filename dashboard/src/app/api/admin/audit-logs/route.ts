import { NextResponse } from 'next/server';
import { checkAdminAccess } from '@/lib/adminAccess';
import { getDatabase } from '@/lib/database';

export async function GET(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    
    // Tabloyu oluştur (yoksa) - Normalde auditLogger'da da var ama emin olmak için
    db.prepare(`
      CREATE TABLE IF NOT EXISTS security_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_type TEXT NOT NULL,
        severity TEXT DEFAULT 'info',
        user_id TEXT,
        discord_id TEXT,
        guild_id TEXT,
        ip_address TEXT,
        user_agent TEXT,
        action TEXT NOT NULL,
        details TEXT,
        success BOOLEAN DEFAULT 1,
        created_at INTEGER NOT NULL
      )
    `).run();

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit')) || 100;

    // En son 100 logu getir
    const logs = db.prepare('SELECT * FROM security_audit_logs ORDER BY created_at DESC LIMIT ?').all(limit);
    
    return NextResponse.json({ logs });
  } catch (error) {
    console.error('Admin API GET audit-logs error:', error);
    return NextResponse.json({ error: 'Veriler alınamadı' }, { status: 500 });
  }
}
