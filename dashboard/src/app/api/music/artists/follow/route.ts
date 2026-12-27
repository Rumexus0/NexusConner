import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMusicDatabase } from '@/lib/database';
import { ensureMusicPgTables } from '@/lib/musicPg';

export const dynamic = 'force-dynamic';

const VERIFIED_ARTIST_AVATARS: Record<string, string> = {
  'manifest': 'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5eb069f894ef5e89de31bef668e',
  'motive': 'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5eb0512d2bb2a5fbbf46e29433f',
  'the weeknd': 'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5ebc1719ac9e6a75c1c25835018',
  'uzi': 'https://yt3.googleusercontent.com/l-38z97gxevqq0Gmaz2yANQyhrppPjS0sVhgrEudEMx1ILX9i2BrAsG_2uLUEmJX56G9-R99fI4=s800-c-k-c0x00ffffff-no-rj',
  'blok3': 'https://cdn-images.dzcdn.net/images/artist/bcd7669bc107dd4b066deb45a31b1f9d/1000x1000-000000-80-0-0.jpg',
  'duman': 'https://cdn-images.dzcdn.net/images/artist/420bd789cacec4d562f981f6eae6c76e/1000x1000-000000-80-0-0.jpg',
  'semicenk': 'https://cdn-images.dzcdn.net/images/artist/f213929354a3ce3aaf7e8657507f0e34/1000x1000-000000-80-0-0.jpg',
  'tarkan': 'https://cdn-images.dzcdn.net/images/artist/71f42a0742089955587933a5e97c41e7/1000x1000-000000-80-0-0.jpg',
  'ezhel': 'https://cdn-images.dzcdn.net/images/artist/2cb3fa089551c6c5b058728dff4e3113/1000x1000-000000-80-0-0.jpg',
  'lvbel c5': 'https://cdn-images.dzcdn.net/images/artist/9c1bcf4b76a086dcfd76eb7706d860e6/1000x1000-000000-80-0-0.jpg',
  'reckol': 'https://cdn-images.dzcdn.net/images/artist/86aeae43a9f029cb66191b4c3eef5916/1000x1000-000000-80-0-0.jpg',
  'swirf': 'https://i.ytimg.com/vi/ZSnfxVt2LLs/hqdefault.jpg',
  'killoki': 'https://i.ytimg.com/vi/-E8v9-RK8tQ/hqdefault.jpg',
  '13 killoki': 'https://i.ytimg.com/vi/-E8v9-RK8tQ/hqdefault.jpg',
};

export async function GET() {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const pg = await ensureMusicPgTables();
    const rows = pg
      ? (
          await pg.query(
            'SELECT id, artist_name, avatar_url, created_at FROM user_followed_artists WHERE user_id = $1 ORDER BY created_at DESC',
            [userId]
          )
        ).rows
      : getMusicDatabase()
          .prepare('SELECT id, artist_name, avatar_url, created_at FROM user_followed_artists WHERE user_id = ? ORDER BY created_at DESC')
          .all(userId);

    const artists = rows.map((r: any) => {
      const lower = r.artist_name.toLowerCase().trim();
      return {
        id: r.id,
        name: r.artist_name,
        avatar: VERIFIED_ARTIST_AVATARS[lower] || r.avatar_url || null,
        role: 'Sanatçı',
        created_at: r.created_at,
      };
    });

    return NextResponse.json({ artists });
  } catch (error) {
    console.error('Followed artists GET error:', error);
    return NextResponse.json({ error: 'Takip edilen sanatçılar alınamadı', artists: [] }, { status: 500 });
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
    const { artistName, avatarUrl } = body;

    if (!artistName || !artistName.trim()) {
      return NextResponse.json({ error: 'Sanatçı adı zorunludur' }, { status: 400 });
    }

    const cleanName = artistName.trim();
    const lower = cleanName.toLowerCase();
    const finalAvatar = VERIFIED_ARTIST_AVATARS[lower] || avatarUrl || null;

    const pg = await ensureMusicPgTables();
    if (pg) {
      const existing = await pg.query(
        'SELECT id FROM user_followed_artists WHERE user_id = $1 AND LOWER(artist_name) = $2',
        [userId, lower]
      );
      if (existing.rows[0]) {
        await pg.query('DELETE FROM user_followed_artists WHERE id = $1', [existing.rows[0].id]);
        return NextResponse.json({
          success: true,
          isFollowing: false,
          artistName: cleanName,
          message: `${cleanName} takipten çıkarıldı`,
        });
      }
      await pg.query(
        'INSERT INTO user_followed_artists (user_id, artist_name, avatar_url, created_at) VALUES ($1, $2, $3, $4)',
        [userId, cleanName, finalAvatar, Date.now()]
      );
      return NextResponse.json({
        success: true,
        isFollowing: true,
        artistName: cleanName,
        avatarUrl: finalAvatar,
        message: `${cleanName} takip edildi`,
      });
    }

    const db = getMusicDatabase();
    const existing = db.prepare(`
      SELECT id FROM user_followed_artists 
      WHERE user_id = ? AND LOWER(artist_name) = ?
    `).get(userId, lower);

    if (existing) {
      db.prepare('DELETE FROM user_followed_artists WHERE id = ?').run(existing.id);
      return NextResponse.json({
        success: true,
        isFollowing: false,
        artistName: cleanName,
        message: `${cleanName} takipten çıkarıldı`,
      });
    } else {
      db.prepare(`
        INSERT INTO user_followed_artists (user_id, artist_name, avatar_url, created_at)
        VALUES (?, ?, ?, ?)
      `).run(userId, cleanName, finalAvatar, Date.now());
      return NextResponse.json({
        success: true,
        isFollowing: true,
        artistName: cleanName,
        avatarUrl: finalAvatar,
        message: `${cleanName} takip edildi`,
      });
    }
  } catch (error) {
    console.error('Follow artist POST error:', error);
    return NextResponse.json({ error: 'Takip işlemi gerçekleştirilemedi' }, { status: 500 });
  }
}
