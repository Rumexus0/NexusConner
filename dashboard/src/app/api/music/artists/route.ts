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

// Canonical display names for artists
const CANONICAL_ARTIST_NAMES = {
  'uzi': 'UZI',
  'motive': 'Motive',
  'manifest': 'manifest',
  'swirf': 'SWIRF',
  'killoki': 'KILLOKI',
  'kava': 'Kava',
  'anastacia': 'Anastacia',
  'arem ozguc': 'Arem Ozguc',
  'arman aydin': 'Arman Aydin',
  'reckol': 'RECKOL',
  'blok3': 'BLOK3',
  'duman': 'Duman',
  'semicenk': 'Semicenk',
  'the weeknd': 'The Weeknd',
  'tarkan': 'Tarkan',
  'ezhel': 'Ezhel',
  'lvbel c5': 'Lvbel C5'
};

// Curated verified official HD artist photos (Spotify & Official CDNs)
const VERIFIED_ARTIST_AVATARS = {
  'manifest': 'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5eb069f894ef5e89de31bef668e',
  'motive': 'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5eb0512d2bb2a5fbbf46e29433f',
  'the weeknd': 'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5ebc1719ac9e6a75c1c25835018',
  'uzi': 'https://yt3.googleusercontent.com/l-38z97gxevqq0Gmaz2yANQyhrppPjS0sVhgrEudEMx1ILX9i2BrAsG_2uLUEmJX56G9-R99fI4=s800-c-k-c0x00ffffff-no-rj',
  'blok3': 'https://cdn-images.dzcdn.net/images/artist/bcd7669bc107dd4b066deb45a31b1f9d/1000x1000-000000-80-0-0.jpg',
  'duman': 'https://cdn-images.dzcdn.net/images/artist/420bd789cacec4d562f981f6eae6c76e/1000x1000-000000-80-0-0.jpg',
  'semicenk': 'https://cdn-images.dzcdn.net/images/artist/f213929354a3ce3aaf7e8657507f0e34/1000x1000-000000-80-0-0.jpg',
  'tarkan': 'https://cdn-images.dzcdn.net/images/artist/71f42a0742089955587933a5e97c41e7/1000x1000-000000-80-0-0.jpg',
  'anastacia': 'https://cdn-images.dzcdn.net/images/artist/518712c4627a31bfd423882f3fac295a/1000x1000-000000-80-0-0.jpg',
  'arem ozguc': 'https://cdn-images.dzcdn.net/images/artist/66163bb703a131d371e706240139f829/1000x1000-000000-80-0-0.jpg',
  'arman aydin': 'https://cdn-images.dzcdn.net/images/artist/66163bb703a131d371e706240139f829/1000x1000-000000-80-0-0.jpg',
  'killoki': 'https://i.ytimg.com/vi/-E8v9-RK8tQ/hqdefault.jpg',
  'swirf': 'https://i.ytimg.com/vi/ZSnfxVt2LLs/hqdefault.jpg',
  'kava': 'https://i.ytimg.com/vi/o60N9h2dBHY/hqdefault.jpg',
  'reckol': 'https://cdn-images.dzcdn.net/images/artist/86aeae43a9f029cb66191b4c3eef5916/1000x1000-000000-80-0-0.jpg',
  'ezhel': 'https://cdn-images.dzcdn.net/images/artist/2cb3fa089551c6c5b058728dff4e3113/1000x1000-000000-80-0-0.jpg',
  'lvbel c5': 'https://cdn-images.dzcdn.net/images/artist/9c1bcf4b76a086dcfd76eb7706d860e6/1000x1000-000000-80-0-0.jpg'
};

function isJunkUploader(name) {
  if (!name) return true;
  const lower = name.toLowerCase().trim();
  // Filter out random YouTube usernames with numbers at end (e.g. fvrkan216, user123)
  if (/^[a-z0-9_.-]{3,20}\d{2,}/.test(lower)) return true;
  // Filter out channel/production/junk terms unless verified
  if (/(channel|records|production|entertainment|müzik kanalı|official channel|audio lyrics|status|clip|tv$)/i.test(lower)) return true;
  if (['bilinmiyor', 'nexusmusic', 'various artists', 'unknown'].includes(lower)) return true;
  return false;
}

function extractRealArtistsFromSong(title, author) {
  const artists = [];
  const rawAuthor = (author || '').trim();
  const rawTitle = (title || '').trim();

  let candidates = [];

  // 1. If author contains multiple artists with delimiters (e.g. "manifest, Arem Ozguc, Arman Aydin" or "manifest and Motive")
  if (rawAuthor.includes(',') || rawAuthor.includes('&') || rawAuthor.includes(' and ') || rawAuthor.includes(' feat. ') || rawAuthor.includes(' ft. ')) {
    candidates.push(rawAuthor);
  } 
  // 2. If title has "Artist - Song" pattern (e.g. "Uzi & Motive - Aklın Hep Bende")
  else if (rawTitle.includes('-') || rawTitle.includes('–') || rawTitle.includes('—')) {
    const titleClean = rawTitle
      .replace(/\s*[\(\[](?:Official|Lyric|Audio|Video|4K|Remix|Live|Clip|HD|Visualizer).*?[\)\]]/gi, '')
      .trim();

    const parts = titleClean.split(/[-–—]/);
    if (parts.length >= 2) {
      const left = parts[0].trim();
      const right = parts[1].trim();

      // If author is a junk uploader (e.g. fvrkan216, Vuela Alto) or does not match title, prefer the left part of the title!
      if (isJunkUploader(rawAuthor) || (!rawAuthor.toLowerCase().includes(left.toLowerCase()) && !left.toLowerCase().includes(rawAuthor.toLowerCase()))) {
        candidates.push(left);
      } else {
        candidates.push(rawAuthor);
      }
    } else {
      if (rawAuthor && !isJunkUploader(rawAuthor)) candidates.push(rawAuthor);
    }
  } 
  // 3. Fallback: use author if not junk
  else {
    if (rawAuthor && !isJunkUploader(rawAuthor)) candidates.push(rawAuthor);
  }

  // Split multiple artist delimiters
  for (const raw of candidates) {
    let parts = [raw];
    if (raw.includes(',')) parts = raw.split(',');
    else if (raw.includes(' & ')) parts = raw.split(' & ');
    else if (raw.includes(' and ')) parts = raw.split(' and ');
    else if (raw.includes(' x ')) parts = raw.split(' x ');
    else if (raw.includes(' X ')) parts = raw.split(' X ');
    else if (raw.includes(' feat. ')) parts = raw.split(' feat. ');
    else if (raw.includes(' ft. ')) parts = raw.split(' ft. ');

    for (let p of parts) {
      p = p.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
      if (p.length >= 2 && !isJunkUploader(p)) {
        const canonical = CANONICAL_ARTIST_NAMES[p.toLowerCase()] || p;
        if (!artists.some(a => a.toLowerCase() === canonical.toLowerCase())) {
          artists.push(canonical);
        }
      }
    }
  }

  return artists;
}

async function fetchDynamicArtistProfile(name, sampleTitle) {
  const cleanKey = name.toLowerCase().trim();
  if (VERIFIED_ARTIST_AVATARS[cleanKey]) {
    return VERIFIED_ARTIST_AVATARS[cleanKey];
  }

  try {
    // 1. Search Deezer by artist + sample track for accurate matching
    const query = sampleTitle ? `${name} ${sampleTitle}` : name;
    const searchRes = await fetch(
      `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=1`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (searchData.data && searchData.data.length > 0) {
        const item = searchData.data[0];
        if (item.artist && item.artist.picture_xl) return item.artist.picture_xl;
        if (item.artist && item.artist.picture_big) return item.artist.picture_big;
        if (item.album && item.album.cover_xl) return item.album.cover_xl;
      }
    }
  } catch (e) {}

  try {
    // 2. Direct artist search on Deezer
    const artistRes = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=1`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    if (artistRes.ok) {
      const artistData = await artistRes.json();
      if (artistData.data && artistData.data.length > 0) {
        const a = artistData.data[0];
        if (a.picture_xl && !a.picture_xl.includes('-000000-80-0-0')) return a.picture_xl;
        if (a.picture_big && !a.picture_big.includes('-000000-80-0-0')) return a.picture_big;
      }
    }
  } catch (e) {}

  return null;
}

export async function GET(request) {
  try {
    const session = await getSession();
    const artistsMap = new Map();

    if (session.user) {
      const userId = session.user.id;
      const pg = await ensureMusicPgTables();
      const rows = pg
        ? (
            await pg.query(
              `SELECT title, author, thumbnail, url
               FROM user_playlists
               WHERE user_id = $1 AND title IS NOT NULL
               ORDER BY id DESC`,
              [userId]
            )
          ).rows
        : getMusicDatabase().prepare(`
            SELECT title, author, thumbnail, url 
            FROM user_playlists 
            WHERE user_id = ? AND title IS NOT NULL
            ORDER BY id DESC
          `).all(userId);

      for (const r of rows) {
        const extractedArtists = extractRealArtistsFromSong(r.title, r.author);

        for (const artistName of extractedArtists) {
          const key = artistName.toLowerCase().trim();
          if (!artistsMap.has(key)) {
            artistsMap.set(key, {
              name: artistName,
              count: 0,
              sampleTitle: r.title,
              sampleThumb: cleanYoutubeThumb(r.thumbnail || r.url)
            });
          }
          const entry = artistsMap.get(key);
          entry.count++;
          if (!entry.sampleThumb && (r.thumbnail || r.url)) {
            entry.sampleThumb = cleanYoutubeThumb(r.thumbnail || r.url);
          }
        }
      }
    }

    // Sort by most frequent songs by that artist
    const topArtists = Array.from(artistsMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    // Resolve accurate Spotify / HD profile photo for each artist
    const resolvedArtists = await Promise.all(
      topArtists.map(async (data) => {
        const accuratePhoto = await fetchDynamicArtistProfile(data.name, data.sampleTitle);
        const finalAvatar = accuratePhoto || data.sampleThumb || null;

        return {
          id: `art-${encodeURIComponent(data.name)}`,
          name: data.name,
          songCount: data.count,
          avatar: finalAvatar,
          role: 'Sanatçı',
          query: data.name
        };
      })
    );

    return NextResponse.json({
      artists: resolvedArtists
    });
  } catch (error) {
    console.error('Artists fetch error:', error);
    return NextResponse.json({ artists: [] }, { status: 500 });
  }
}
