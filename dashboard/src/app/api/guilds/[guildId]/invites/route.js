import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getDiscordUser, getGuildMembers } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();

    // Tabloları garanti et
    db.prepare(`
      CREATE TABLE IF NOT EXISTS invite_settings (
        guild_id TEXT PRIMARY KEY,
        log_channel_id TEXT,
        message_format TEXT DEFAULT '{user} has arrived by using the invite {code}.'
      )
    `).run();

    db.prepare(`
      CREATE TABLE IF NOT EXISTS invite_counts (
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        regular INTEGER DEFAULT 0,
        fake INTEGER DEFAULT 0,
        leave INTEGER DEFAULT 0,
        PRIMARY KEY (guild_id, user_id)
      )
    `).run();

    const settings = db.prepare('SELECT * FROM invite_settings WHERE guild_id = ?').get(guildId);
    const leaderboard = db.prepare(`
      SELECT user_id, regular, fake, leave, (regular - leave) as total
      FROM invite_counts
      WHERE guild_id = ? AND regular > 0
      ORDER BY total DESC, regular DESC
      LIMIT 20
    `).all(guildId);

    await getGuildMembers(guildId).catch(() => {});

    const leaderboardWithProfiles = await Promise.all(leaderboard.map(async (row) => {
      let profile = null;
      try {
        profile = await getDiscordUser(row.user_id);
      } catch (e) {}

      return {
        userId: row.user_id,
        regular: row.regular || 0,
        fake: row.fake || 0,
        leave: row.leave || 0,
        total: Math.max(0, row.total || 0),
        profile
      };
    }));

    return NextResponse.json({
      logChannelId: settings?.log_channel_id || null,
      leaderboard: leaderboardWithProfiles
    });
  } catch (error) {
    console.error('Invite API GET error:', error);
    return NextResponse.json({ error: 'Davet ayarları alınamadı' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { logChannelId } = body;
    const db = getDatabase();

    db.prepare(`
      INSERT INTO invite_settings (guild_id, log_channel_id)
      VALUES (?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET log_channel_id = excluded.log_channel_id
    `).run(guildId, logChannelId || null);

    await logDashboardAction({
      guildId,
      userId: access.session?.user?.id || 'unknown',
      action: 'UPDATE_INVITE_CHANNEL',
      details: { logChannelId }
    }).catch(() => {});

    return NextResponse.json({ success: true, logChannelId });
  } catch (error) {
    console.error('Invite API PUT error:', error);
    return NextResponse.json({ error: 'Davet ayarları güncellenemedi' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const { searchParams } = new URL(request.url);
    const targetUserId = searchParams.get('userId');
    const resetAll = searchParams.get('all') === 'true';

    const db = getDatabase();

    if (targetUserId) {
      db.prepare('DELETE FROM invite_counts WHERE guild_id = ? AND user_id = ?').run(guildId, targetUserId);
      db.prepare('DELETE FROM invite_records WHERE guild_id = ? AND inviter_id = ?').run(guildId, targetUserId);
      
      await logDashboardAction({
        guildId,
        userId: access.session?.user?.id || 'unknown',
        action: 'RESET_USER_INVITES',
        details: { targetUserId }
      }).catch(() => {});

      return NextResponse.json({ success: true, message: 'Kullanıcının davetleri sıfırlandı.' });
    }

    if (resetAll) {
      db.prepare('DELETE FROM invite_counts WHERE guild_id = ?').run(guildId);
      db.prepare('DELETE FROM invite_records WHERE guild_id = ?').run(guildId);

      await logDashboardAction({
        guildId,
        userId: access.session?.user?.id || 'unknown',
        action: 'RESET_ALL_INVITES',
        details: { resetAll: true }
      }).catch(() => {});

      return NextResponse.json({ success: true, message: 'Tüm davet verileri sıfırlandı.' });
    }

    return NextResponse.json({ error: 'Geçersiz parametre' }, { status: 400 });
  } catch (error) {
    console.error('Invite API DELETE error:', error);
    return NextResponse.json({ error: 'Davet verileri sıfırlanamadı' }, { status: 500 });
  }
}
