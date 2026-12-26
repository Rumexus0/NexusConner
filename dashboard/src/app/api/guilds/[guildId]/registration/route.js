import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels, getGuildRoles } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    const kayit = db.prepare('SELECT * FROM kayit_ayar WHERE guild_id = ?').get(guildId);
    const [channels, roles] = await Promise.all([getGuildChannels(guildId), getGuildRoles(guildId)]);
    const textChannels = channels.filter(c => c.type === 0);

    return NextResponse.json({
      settings: kayit || { guild_id: guildId, kayitsiz_rol: '', kayitli_rol: '', kayit_kanal: '', log_kanal: '', kayit_yetkili_rol: '', isim_tagi: '' },
      channels: textChannels,
      roles
    });
  } catch (error) {
    console.error('Registration fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch registration settings' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();

    db.prepare(`
      INSERT OR REPLACE INTO kayit_ayar (guild_id, kayitsiz_rol, kayitli_rol, kayit_kanal, log_kanal, kayit_yetkili_rol, isim_tagi)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      guildId,
      body.kayitsiz_rol || '',
      body.kayitli_rol || '',
      body.kayit_kanal || '',
      body.log_kanal || '',
      body.kayit_yetkili_rol || '',
      body.isim_tagi || ''
    );

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    logDashboardAction(guildId, access.user.id, 'registration_update', { fields: Object.keys(body) });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Registration update error:', error);
    return NextResponse.json({ error: 'Failed to update registration settings' }, { status: 500 });
  }
}
