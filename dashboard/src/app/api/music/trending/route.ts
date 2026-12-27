import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMusicDatabase } from '@/lib/database';
import { ensureMusicPgTables } from '@/lib/musicPg';

export const dynamic = 'force-dynamic';

function formatSeconds(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const remainingSec = s % 60;
  return `${m}:${remainingSec < 10 ? '0' : ''}${remainingSec}`;
}

function cleanYoutubeThumb(url) {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|i\.ytimg\.com\/vi\/)([\w-]{11})/i);
  if (match && match[1]) {
    return `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg`;
  }
  return url;
}

// ─── Extract clean artist name from messy YouTube strings ───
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

// ─── Fetch tracks for a specific artist or query from Deezer (Spotify-equivalent studio quality) ───
async function fetchArtistPopularDeezer(artistQuery, limit = 6) {
  try {
    const res = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(artistQuery)}&limit=${limit}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 1800 }
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.data || []).map(t => ({
      id: `dz_${t.id}`,
      title: t.title || t.title_short,
      author: t.artist?.name || artistQuery,
      duration: formatSeconds(t.duration),
      durationSec: t.duration,
      thumbnail: t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || t.artist?.picture_big || null,
      previewUrl: t.preview || null,
      url: null,
      query: `${t.title} ${t.artist?.name || ''}`,
      album: t.album?.title || null,
      source: 'spotify',
      platform: 'Spotify'
    }));
  } catch (e) {
    return [];
  }
}

// ─── YouTube Search Fallback / Enrichment ───
async function fetchTrendingYouTube(query) {
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20240410.01.00',
            hl: 'tr',
            gl: 'TR'
          }
        },
        query: query
      }),
      signal: AbortSignal.timeout(3500)
    });

    if (!res.ok) return [];
    const data = await res.json();
    const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];
    
    const results = [];
    for (const item of contents) {
      const vr = item.videoRenderer;
      if (vr && vr.videoId) {
        const title = vr.title?.runs?.[0]?.text || '';
        const author = vr.ownerText?.runs?.[0]?.text || vr.shortBylineText?.runs?.[0]?.text || 'Bilinmiyor';
        const lengthText = vr.lengthText?.simpleText || vr.lengthText?.runs?.[0]?.text || '0:00';
        const viewsText = vr.viewCountText?.simpleText || vr.viewCountText?.runs?.[0]?.text || '';

        let durationSec = 0;
        if (lengthText.includes(':')) {
          const parts = lengthText.split(':').map(Number);
          if (parts.length === 2) durationSec = parts[0] * 60 + parts[1];
          else if (parts.length === 3) durationSec = parts[0] * 3600 + parts[1] * 60 + parts[2];
        }

        // Filter out 1-hour spam or non-music
        if (durationSec > 700 || /1 saat|1 hour|tepki|reaction|karaoke/i.test(title)) continue;

        results.push({
          id: vr.videoId,
          youtubeId: vr.videoId,
          title: title,
          author: author,
          duration: lengthText,
          durationSec: durationSec,
          thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
          url: `https://www.youtube.com/watch?v=${vr.videoId}`,
          views: viewsText,
          source: 'youtube',
          platform: 'YouTube'
        });
      }
    }
    return results;
  } catch (e) {
    return [];
  }
}

export async function GET(request) {
  try {
    const session = await getSession();
    const userId = session?.user?.id;

    let userTopArtists = [];
    let isPersonalized = false;

    if (userId) {
      const pg = await ensureMusicPgTables();
      const artistRows = pg
        ? (
            await pg.query(
              `SELECT MAX(title) AS title, author, COUNT(*) AS count
               FROM user_playlists
               WHERE user_id = $1
                 AND author IS NOT NULL
                 AND author != 'Bilinmiyor'
                 AND author != 'NexusMusic'
                 AND author != 'YouTube'
                 AND title != 'Oynatma Listesi Oluşturuldu'
               GROUP BY LOWER(TRIM(author)), author
               ORDER BY count DESC
               LIMIT 6`,
              [userId]
            )
          ).rows
        : getMusicDatabase().prepare(`
            SELECT author, title, COUNT(*) as count 
            FROM user_playlists 
            WHERE user_id = ? 
              AND author IS NOT NULL 
              AND author != 'Bilinmiyor' 
              AND author != 'NexusMusic'
              AND author != 'YouTube'
              AND title != 'Oynatma Listesi Oluşturuldu'
            GROUP BY LOWER(TRIM(author))
            ORDER BY count DESC 
            LIMIT 6
          `).all(userId);

      if (artistRows.length > 0) {
        userTopArtists = artistRows.map((r: any) => extractCleanArtist(r.title, r.author)).filter(Boolean);
        // Deduplicate
        userTopArtists = Array.from(new Set(userTopArtists));
      }

      // Also check followed artists table if exists
      try {
        const followedRows = pg
          ? (
              await pg.query(
                `SELECT artist_name FROM user_followed_artists WHERE user_id = $1 ORDER BY id DESC LIMIT 4`,
                [userId]
              )
            ).rows
          : getMusicDatabase().prepare(`
              SELECT artist_name FROM user_followed_artists 
              WHERE user_id = ? 
              ORDER BY id DESC LIMIT 4
            `).all(userId);
        if (followedRows.length > 0) {
          const names = followedRows.map((r: any) => r.artist_name).filter(Boolean);
          userTopArtists = Array.from(new Set([...names, ...userTopArtists]));
        }
      } catch (e) {}
    }

    let finalTracks = [];
    const seenTitles = new Set();
    const normalizeKey = (t, a) => `${(t || '').toLowerCase().replace(/[^a-z0-9]/g, '')}_${(a || '').toLowerCase().replace(/[^a-z0-9]/g, '')}`;

    if (userTopArtists.length > 0) {
      isPersonalized = true;
      const topSlice = userTopArtists.slice(0, 4);

      // Fetch top popular hits for each of the user's favorite artists in parallel
      const artistFetches = topSlice.map(artist => fetchArtistPopularDeezer(artist, 5));
      const artistResults = await Promise.all(artistFetches);

      // Interleave songs from user's favorite artists for a dynamic mix
      let maxLen = Math.max(...artistResults.map(r => r.length), 0);
      for (let i = 0; i < maxLen; i++) {
        for (let j = 0; j < artistResults.length; j++) {
          const track = artistResults[j][i];
          if (track) {
            const key = normalizeKey(track.title, track.author);
            if (!seenTitles.has(key)) {
              seenTitles.add(key);
              finalTracks.push(track);
            }
          }
        }
      }

      // If we need more tracks to fill up to 12, fetch a mix query for the primary artist
      if (finalTracks.length < 10 && topSlice[0]) {
        const extraYt = await fetchTrendingYouTube(`${topSlice[0]} mix popüler`);
        for (const track of extraYt) {
          const key = normalizeKey(track.title, track.author);
          if (!seenTitles.has(key)) {
            seenTitles.add(key);
            finalTracks.push(track);
          }
        }
      }
    }

    // ─── Fallback if new user or not enough tracks: Global & Turkey Hot Trends ───
    if (finalTracks.length < 8) {
      const defaultArtists = ['Motive', 'UZI', 'BLOK3', 'Semicenk', 'The Weeknd', 'Billie Eilish'];
      const defaultFetches = defaultArtists.map(artist => fetchArtistPopularDeezer(artist, 3));
      const defaultResults = await Promise.all(defaultFetches);

      for (const list of defaultResults) {
        for (const track of list) {
          const key = normalizeKey(track.title, track.author);
          if (!seenTitles.has(key)) {
            seenTitles.add(key);
            finalTracks.push(track);
          }
        }
      }

      if (finalTracks.length < 8) {
        const ytTrends = await fetchTrendingYouTube('Top 50 Turkey Hit Müzikler');
        for (const track of ytTrends) {
          const key = normalizeKey(track.title, track.author);
          if (!seenTitles.has(key)) {
            seenTitles.add(key);
            finalTracks.push(track);
          }
        }
      }
    }

    return NextResponse.json({
      results: finalTracks.slice(0, 15),
      isPersonalized,
      personalizedArtists: userTopArtists.slice(0, 4)
    });
  } catch (error) {
    console.error('Trending personalized route error:', error);
    return NextResponse.json({ results: [], isPersonalized: false }, { status: 500 });
  }
}
