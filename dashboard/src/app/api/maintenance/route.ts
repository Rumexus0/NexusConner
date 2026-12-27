import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/database';

export async function GET() {
  try {
    const db = getDatabase();

    // Ensure table exists
    try {
      db.prepare(`CREATE TABLE IF NOT EXISTS maintenance_mode (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        enabled BOOLEAN DEFAULT false,
        reason TEXT DEFAULT 'Bakım çalışması yapılmaktadır.',
        allowed_users TEXT DEFAULT '[]'
      )`).run();
    } catch (e) {}

    const row = db.prepare('SELECT * FROM maintenance_mode WHERE id = 1').get();

    if (row && row.enabled) {
      return NextResponse.json({
        maintenance: true,
        reason: row.reason || 'Bakım çalışması yapılmaktadır.',
        allowedUsers: JSON.parse(row.allowed_users || '[]')
      });
    }

    return NextResponse.json({ maintenance: false });
  } catch (error) {
    console.error('Maintenance check error:', error);
    return NextResponse.json({ maintenance: false });
  }
}
