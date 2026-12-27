import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMusicDatabase } from '@/lib/database';
import { ensureMusicPgTables } from '@/lib/musicPg';

export const dynamic = 'force-dynamic';

function extractYoutubeId(url: string | null | undefined, thumb: string | null | undefined) {
  const target = `${url || ''} ${thumb || ''}`;
  const match = target.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|vi\/)([\w-]{11})/i);
  return match ? match[1] : null;
}

function normalizeCoverUrl(url: string | null | undefined) {
  if (!url) return null;
  const match = url.match(/\/uploads\/playlist-covers\/[^\s"')]+/);
  if (match) return match[0];
  return url;
}

function normalizeThumbnail(url: string | null | undefined, existingThumb: string | null | undefined) {
  const ytId = extractYoutubeId(url, existingThumb);
  if (ytId) return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
  return existingThumb || null;
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const pg = await ensureMusicPgTables();

    if (pg) {
      const plRes = await pg.query(
        `SELECT
           playlist_name,
           COUNT(CASE WHEN title != 'Oynatma Listesi Oluşturuldu' AND url != 'https://nexusmusic.bot' THEN 1 END)::int AS song_count,
           MAX(created_at) AS last_updated
         FROM user_playlists
         WHERE user_id = $1 AND title IS NOT NULL AND title != ''
         GROUP BY playlist_name
         ORDER BY CASE WHEN playlist_name = 'Beğenilen Şarkılar' THEN 0 ELSE 1 END, playlist_name ASC`,
        [userId]
      );

      const enhanced = [];
      for (const pl of plRes.rows) {
        const sampleRes = await pg.query(
          `SELECT thumbnail, title, author, duration, url
           FROM user_playlists
           WHERE user_id = $1 AND playlist_name = $2 AND title IS NOT NULL AND title != ''
             AND title != 'Oynatma Listesi Oluşturuldu' AND url != 'https://nexusmusic.bot'
           ORDER BY id ASC
           LIMIT 4`,
          [userId, pl.playlist_name]
        );

        let settingsRes = await pg.query(
          `SELECT cover_url, description FROM user_playlist_settings WHERE user_id = $1 AND playlist_name = $2`,
          [userId, pl.playlist_name]
        );
        if (!settingsRes.rows[0]) {
          settingsRes = await pg.query(
            `SELECT cover_url, description FROM user_playlist_settings WHERE playlist_name = $1 LIMIT 1`,
            [pl.playlist_name]
          );
        }
        const settings = settingsRes.rows[0];

        let stats: any = null;
        try {
          const statsRes = await pg.query(
            `SELECT total_listen_seconds, play_count, last_listened_at FROM user_playlist_stats WHERE user_id = $1 AND playlist_name = $2`,
            [userId, pl.playlist_name]
          );
          stats = statsRes.rows[0] || null;
        } catch {}

        const resolvedThumbnails = sampleRes.rows
          .map((s: any) => normalizeThumbnail(s.url, s.thumbnail))
          .filter(Boolean);

        enhanced.push({
          name: pl.playlist_name,
          songCount: Number(pl.song_count || 0),
          lastUpdated: Number(pl.last_updated || 0),
          customCover: normalizeCoverUrl(settings?.cover_url),
          description: settings?.description || null,
          thumbnails: resolvedThumbnails,
          sampleSongs: sampleRes.rows,
          isLikedSongs: pl.playlist_name === 'Beğenilen Şarkılar',
          listenSeconds: Number(stats?.total_listen_seconds || 0),
          playCount: Number(stats?.play_count || 0),
        });
      }

      return NextResponse.json({ playlists: enhanced });
    }

    const db = getMusicDatabase();
    const playlists = db.prepare(`
      SELECT 
        playlist_name, 
        COUNT(CASE WHEN title != 'Oynatma Listesi Oluşturuldu' AND url != 'https://nexusmusic.bot' THEN 1 END) as song_count,
        MAX(created_at) as last_updated
      FROM user_playlists 
      WHERE user_id = ? AND title IS NOT NULL AND title != ''
      GROUP BY playlist_name
      ORDER BY CASE WHEN playlist_name = 'Beğenilen Şarkılar' THEN 0 ELSE 1 END, playlist_name ASC
    `).all(userId);

    const enhancedPlaylists = playlists.map((pl: any) => {
      const sampleSongs = db.prepare(`
        SELECT thumbnail, title, author, duration, url
        FROM user_playlists
        WHERE user_id = ? AND playlist_name = ? AND title IS NOT NULL AND title != '' AND title != 'Oynatma Listesi Oluşturuldu' AND url != 'https://nexusmusic.bot'
        ORDER BY id ASC
        LIMIT 4
      `).all(userId, pl.playlist_name);

      let settings = db.prepare(`
        SELECT cover_url, description 
        FROM user_playlist_settings 
        WHERE user_id = ? AND playlist_name = ?
      `).get(userId, pl.playlist_name);

      if (!settings) {
        settings = db.prepare(`
          SELECT cover_url, description 
          FROM user_playlist_settings 
          WHERE playlist_name = ?
          LIMIT 1
        `).get(pl.playlist_name);
      }

      let stats: any = null;
      try {
        stats = db.prepare(`
          SELECT total_listen_seconds, play_count, last_listened_at
          FROM user_playlist_stats
          WHERE user_id = ? AND playlist_name = ?
        `).get(userId, pl.playlist_name);
      } catch {}

      const resolvedThumbnails = sampleSongs.map((s: any) => normalizeThumbnail(s.url, s.thumbnail)).filter(Boolean);

      return {
        name: pl.playlist_name,
        songCount: pl.song_count,
        lastUpdated: pl.last_updated,
        customCover: normalizeCoverUrl(settings?.cover_url),
        description: settings?.description || null,
        thumbnails: resolvedThumbnails,
        sampleSongs: sampleSongs,
        isLikedSongs: pl.playlist_name === 'Beğenilen Şarkılar',
        listenSeconds: stats?.total_listen_seconds || 0,
        playCount: stats?.play_count || 0
      };
    });

    return NextResponse.json({ playlists: enhancedPlaylists });
  } catch (error) {
    console.error('Playlist getirme hatası:', error);
    return NextResponse.json({ error: 'Playlistler getirilemedi' }, { status: 500 });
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
    const { name, song, coverUrl } = body;

    const playlistName = (name || '').trim();
    if (!playlistName || playlistName.length < 1 || playlistName.length > 32) {
      return NextResponse.json({ error: 'Playlist adı 1-32 karakter arasında olmalıdır' }, { status: 400 });
    }

    const pg = await ensureMusicPgTables();
    if (pg) {
      const existing = await pg.query(
        'SELECT id FROM user_playlists WHERE user_id = $1 AND playlist_name = $2 LIMIT 1',
        [userId, playlistName]
      );
      if (existing.rows[0]) {
        return NextResponse.json({ error: `"${playlistName}" isimli bir oynatma listesi zaten mevcut.` }, { status: 400 });
      }

      if (song && song.title) {
        const thumb = normalizeThumbnail(song.url, song.thumbnail) || song.thumbnail;
        await pg.query(
          `INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [userId, playlistName, song.title, song.author || 'Bilinmiyor', song.url || song.title, song.duration || 'Canlı', thumb, Date.now()]
        );
      } else {
        await pg.query(
          `INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
           VALUES ($1, $2, 'Oynatma Listesi Oluşturuldu', 'NexusMusic', 'https://nexusmusic.bot', '0:00', NULL, $3)`,
          [userId, playlistName, Date.now()]
        );
      }

      if (coverUrl) {
        const now = Date.now();
        await pg.query(
          `INSERT INTO user_playlist_settings (user_id, playlist_name, cover_url, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (user_id, playlist_name) DO UPDATE SET cover_url = EXCLUDED.cover_url, updated_at = EXCLUDED.updated_at`,
          [userId, playlistName, coverUrl.trim(), now, now]
        );
      }

      return NextResponse.json({ success: true, name: playlistName });
    }

    const db = getMusicDatabase();
    const existing = db.prepare(`
      SELECT id FROM user_playlists 
      WHERE user_id = ? AND playlist_name = ?
      LIMIT 1
    `).get(userId, playlistName);

    if (existing) {
      return NextResponse.json({ error: `"${playlistName}" isimli bir oynatma listesi zaten mevcut.` }, { status: 400 });
    }

    if (song && song.title) {
      const thumb = normalizeThumbnail(song.url, song.thumbnail) || song.thumbnail;
      db.prepare(`
        INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(userId, playlistName, song.title, song.author || 'Bilinmiyor', song.url || song.title, song.duration || 'Canlı', thumb, Date.now());
    } else {
      db.prepare(`
        INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(userId, playlistName, 'Oynatma Listesi Oluşturuldu', 'NexusMusic', 'https://nexusmusic.bot', '0:00', null, Date.now());
    }

    if (coverUrl) {
      db.prepare(`
        INSERT INTO user_playlist_settings (user_id, playlist_name, cover_url, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(userId, playlistName, coverUrl.trim(), Date.now(), Date.now());
    }

    return NextResponse.json({ success: true, name: playlistName });
  } catch (error) {
    console.error('Playlist oluşturma hatası:', error);
    return NextResponse.json({ error: 'Playlist oluşturulamadı' }, { status: 500 });
  }
}
