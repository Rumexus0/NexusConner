import { NextResponse } from 'next/server';
import { checkAdminAccess } from '@/lib/adminAccess';
import { getDatabase } from '@/lib/database';

export async function GET(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    
    // Tabloları garanti altına al
    db.prepare(`
      CREATE TABLE IF NOT EXISTS ip_bans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT UNIQUE NOT NULL,
        ban_type TEXT NOT NULL,
        reason TEXT,
        violation_count INTEGER DEFAULT 1,
        banned_at INTEGER,
        expires_at INTEGER,
        created_by TEXT
      )
    `).run();
    db.prepare(`
      CREATE TABLE IF NOT EXISTS ip_whitelist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT UNIQUE NOT NULL,
        reason TEXT,
        created_at INTEGER,
        created_by TEXT
      )
    `).run();

    const stats = {
      totalBans: db.prepare('SELECT COUNT(*) as count FROM ip_bans').get().count,
      permanentBans: db.prepare('SELECT COUNT(*) as count FROM ip_bans WHERE ban_type = ?').get('permanent').count,
      tempBans: db.prepare('SELECT COUNT(*) as count FROM ip_bans WHERE ban_type = ?').get('temp').count,
      whitelistedIPs: db.prepare('SELECT COUNT(*) as count FROM ip_whitelist').get().count,
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error('Admin API GET stats error:', error);
    return NextResponse.json({ error: 'İstatistikler alınamadı' }, { status: 500 });
  }
}
