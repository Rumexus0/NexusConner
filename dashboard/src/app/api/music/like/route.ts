import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMusicDatabase } from '@/lib/database';
import { ensureMusicPgTables } from '@/lib/musicPg';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ likedSongs: [] });
    }

    const userId = session.user.id;
    const pg = await ensureMusicPgTables();
    if (pg) {
      const res = await pg.query(
        `SELECT id, title, author, url, duration, thumbnail, created_at
         FROM user_playlists
         WHERE user_id = $1 AND playlist_name = 'Beğenilen Şarkılar'
         ORDER BY id DESC`,
        [userId]
      );
      return NextResponse.json({ likedSongs: res.rows || [] });
    }

    const db = getMusicDatabase();
    const rows = db.prepare(`
      SELECT id, title, author, url, duration, thumbnail, created_at
      FROM user_playlists
      WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar'
      ORDER BY id DESC
    `).all(userId);

    return NextResponse.json({ likedSongs: rows || [] });
  } catch (error) {
    console.error('Liked songs fetch error:', error);
    return NextResponse.json({ likedSongs: [] }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await request.json();
    const { track } = body;

    if (!track || !track.title) {
      return NextResponse.json({ error: 'Geçersiz şarkı' }, { status: 400 });
    }

    const title = track.title;
    const author = track.author || 'Bilinmiyor';
    const url = track.url || track.query || title;
    const duration = track.duration || 'Canlı';
    const thumbnail = track.thumbnail || null;

    const pg = await ensureMusicPgTables();
    if (pg) {
      const existing = await pg.query(
        `SELECT id FROM user_playlists
         WHERE user_id = $1 AND playlist_name = 'Beğenilen Şarkılar' AND (
           (title = $2 AND (author = $3 OR author IS NULL OR author = 'Bilinmiyor')) OR
           (url = $4 AND url IS NOT NULL AND url != '')
         ) LIMIT 1`,
        [userId, title, author, url]
      );

      let liked = false;
      if (existing.rows[0]) {
        await pg.query('DELETE FROM user_playlists WHERE id = $1', [existing.rows[0].id]);
      } else {
        await pg.query(
          `INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
           VALUES ($1, 'Beğenilen Şarkılar', $2, $3, $4, $5, $6, $7)`,
          [userId, title, author, url, duration, thumbnail, Date.now()]
        );
        liked = true;
      }

      const countRes = await pg.query(
        `SELECT COUNT(*)::text AS c FROM user_playlists WHERE user_id = $1 AND playlist_name = 'Beğenilen Şarkılar'`,
        [userId]
      );
      return NextResponse.json({ liked, count: Number(countRes.rows[0]?.c || 0) });
    }

    const db = getMusicDatabase();
    const existing = db.prepare(`
      SELECT id FROM user_playlists 
      WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar' AND (
        (title = ? AND (author = ? OR author IS NULL OR author = 'Bilinmiyor')) OR 
        (url = ? AND url IS NOT NULL AND url != '')
      ) LIMIT 1
    `).get(userId, title, author, url);

    if (existing) {
      db.prepare(`DELETE FROM user_playlists WHERE id = ?`).run(existing.id);
      const count = db.prepare(`
        SELECT COUNT(*) as c FROM user_playlists WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar'
      `).get(userId)?.c || 0;
      return NextResponse.json({ liked: false, count });
    } else {
      db.prepare(`
        INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
        VALUES (?, 'Beğenilen Şarkılar', ?, ?, ?, ?, ?, ?)
      `).run(userId, title, author, url, duration, thumbnail, Date.now());

      const count = db.prepare(`
        SELECT COUNT(*) as c FROM user_playlists WHERE user_id = ? AND playlist_name = 'Beğenilen Şarkılar'
      `).get(userId)?.c || 0;
      return NextResponse.json({ liked: true, count });
    }
  } catch (error) {
    console.error('Toggle like error:', error);
    return NextResponse.json({ error: 'İşlem başarısız' }, { status: 500 });
  }
}
