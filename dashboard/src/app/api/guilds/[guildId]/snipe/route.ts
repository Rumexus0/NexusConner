import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    
    let enabled = 1;
    try {
      const row = db.prepare('SELECT enabled FROM snipe_settings WHERE guild_id = ?').get(guildId);
      if (row) enabled = row.enabled;
    } catch (e) {}

    let snipes = [];
    try {
      if (userId) {
        snipes = db.prepare('SELECT * FROM snipes WHERE guild_id = ? AND author_id = ? ORDER BY timestamp DESC LIMIT 50').all(guildId, userId);
      } else {
        snipes = db.prepare('SELECT * FROM snipes WHERE guild_id = ? ORDER BY timestamp DESC LIMIT 50').all(guildId);
      }
    } catch (e) {}

    return NextResponse.json({ enabled, snipes });
  } catch (error) {
    console.error('Snipe fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch snipes' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { enabled } = body;
    const db = getDatabase();

    db.prepare('INSERT OR REPLACE INTO snipe_settings (guild_id, enabled) VALUES (?, ?)').run(guildId, enabled ? 1 : 0);

    logDashboardAction(guildId, access.user.id, 'snipe_update', { enabled });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Snipe update error:', error);
    return NextResponse.json({ error: 'Failed to update snipe settings' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    db.prepare('DELETE FROM snipes WHERE guild_id = ?').run(guildId);

    logDashboardAction(guildId, access.user.id, 'snipe_clear', {});
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Snipe clear error:', error);
    return NextResponse.json({ error: 'Failed to clear snipes' }, { status: 500 });
  }
}
