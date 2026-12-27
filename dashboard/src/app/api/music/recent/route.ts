import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMusicDatabase } from '@/lib/database';
import { ensureMusicPgTables } from '@/lib/musicPg';

export const dynamic = 'force-dynamic';

function cleanYoutubeThumb(url) {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|i\.ytimg\.com\/vi\/)([\w-]{11})/i);
  if (match && match[1]) {
    return `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg`;
  }
  return url;
}

function extractCleanArtist(title, author) {
  const rawAuthor = (author || '').trim();
  const rawTitle = (title || '').trim();

  const isJunk = !rawAuthor || 
    /^[a-z0-9_.-]{3,20}\d{2,}/i.test(rawAuthor) || 
    /(channel|records|production|entertainment|müzik kanalı|official channel|clip|tv$|bilinmiyor|nexusmusic)/i.test(rawAuthor);

  if (isJunk && (rawTitle.includes('-') || rawTitle.includes('–') || rawTitle.includes('—'))) {
    const titleClean = rawTitle
      .replace(/\s*[\(\[](?:Official|Lyric|Audio|Video|4K|Remix|Live|Clip|HD|Visualizer).*?[\)\]]/gi, '')
      .trim();
    const parts = titleClean.split(/[-–—]/);
    if (parts.length >= 2) {
      return parts[0].trim();
    }
  }

  return rawAuthor || 'Bilinmiyor';
}

export async function GET(request) {
  try {
    const session = await getSession();
    let recentSongs = [];

    if (session.user) {
      const userId = session.user.id;
      const pg = await ensureMusicPgTables();
      const rows = pg
        ? (
            await pg.query(
              `SELECT id, title, author, url, duration, thumbnail, playlist_name
               FROM user_playlists
               WHERE user_id = $1 AND title IS NOT NULL AND title != '' AND title != 'Oynatma Listesi Oluşturuldu'
               ORDER BY id DESC
               LIMIT 12`,
              [userId]
            )
          ).rows
        : getMusicDatabase().prepare(`
            SELECT id, title, author, url, duration, thumbnail, playlist_name 
            FROM user_playlists 
            WHERE user_id = ? AND title IS NOT NULL AND title != '' AND title != 'Oynatma Listesi Oluşturuldu'
            ORDER BY id DESC 
            LIMIT 12
          `).all(userId);

      recentSongs = rows.map(r => ({
        id: r.id,
        title: r.title,
        author: extractCleanArtist(r.title, r.author),
        url: r.url,
        duration: r.duration || 'Canlı',
        thumbnail: cleanYoutubeThumb(r.thumbnail || r.url),
        playlistName: r.playlist_name
      }));
    }

    return NextResponse.json({
      recent: recentSongs
    });
  } catch (error) {
    console.error('Recent songs fetch error:', error);
    return NextResponse.json({ recent: [] }, { status: 500 });
  }
}
