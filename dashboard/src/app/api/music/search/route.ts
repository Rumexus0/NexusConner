import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

export const dynamic = 'force-dynamic';

// ─── SEARCH CACHE ───
// Repeat searches (history clicks, same query, back navigation) answer instantly.
if (!global.__musicSearchCache) {
  global.__musicSearchCache = new Map();
}

const SEARCH_CACHE_TTL = 5 * 60 * 1000;
const SEARCH_CACHE_MAX = 200;

function readSearchCache(key) {
  const hit = global.__musicSearchCache.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    global.__musicSearchCache.delete(key);
    return null;
  }
  return hit.payload;
}

function writeSearchCache(key, payload) {
  if (global.__musicSearchCache.size >= SEARCH_CACHE_MAX) {
    const oldestKey = global.__musicSearchCache.keys().next().value;
    if (oldestKey) global.__musicSearchCache.delete(oldestKey);
  }
  global.__musicSearchCache.set(key, {
    payload,
    expires: Date.now() + SEARCH_CACHE_TTL
  });
}

function formatSeconds(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const remainingSec = s % 60;
  const h = Math.floor(m / 60);
  const remainingMin = m % 60;
  if (h > 0) {
    return `${h}:${remainingMin < 10 ? '0' : ''}${remainingMin}:${remainingSec < 10 ? '0' : ''}${remainingSec}`;
  }
  return `${m}:${remainingSec < 10 ? '0' : ''}${remainingSec}`;
}

function extractYoutubeId(url) {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|vi\/)([\w-]{11})/i);
  return match ? match[1] : null;
}

// ─── ŞARKI TEKİLLEŞTİRME & DEDUPLICATION YARDIMCILARI ───
// Türkçe karakterleri ve aksanları eşitle
function normalizeTurkish(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');
}

// Şarkı başlığındaki gereksiz etiketleri (Official Video, Klip, Leak vb.) ve sanatçı ön ekini temizle
function cleanSongTitle(title, author) {
  if (!title) return '';
  let clean = normalizeTurkish(title);

  // 1. Parantez veya köşeli parantez içindeki etiketleri temizle
  clean = clean
    .replace(/[\(\[\{][^\)\]\}]*(?:official|resmi|video|audio|visualizer|klip|clip|lyric|lyrics|hd|4k|hq|remastered|st[uü]dyo|leak|kayit|en temiz|full|prod|dir|feat|ft|sözde dost|live|canl[iı]|konser|concert|akustik|acoustic|cover|remix)[^\)\]\}]*[\)\]\}]/gi, '')
    .replace(/[\(\[\{](?:official|audio|video|lyrics?|visualizer|klip|clip|hd|4k)[\)\]\}]/gi, '')
    .replace(/\b(?:official\s*(?:music)?\s*(?:video|audio|visualizer)|resmi\s*(?:video|klip|m[uü]zik))\b/gi, '');

  // 2. Eğer başlık "Sanatçı - Şarkı Adı" şeklinde ise sanatçı kısmını kırp
  const cleanAuth = normalizeTurkish(author || '').replace(/- topic/gi, '').trim();
  if (clean.includes(' - ') || clean.includes(' – ') || clean.includes(' — ') || clean.includes(':')) {
    const parts = clean.split(/\s*[-–—:]\s*/);
    if (parts.length >= 2) {
      const p0 = parts[0].trim().replace(/[^a-z0-9]/g, '');
      const p1 = parts.slice(1).join(' ').trim();
      const authNorm = cleanAuth.replace(/[^a-z0-9]/g, '');
      if (authNorm && (authNorm.includes(p0) || p0.includes(authNorm))) {
        clean = p1;
      }
    }
  }

  // 3. Sadece alfanumerik karakterleri döndür
  return clean.replace(/[^a-z0-9]/g, '');
}

// Sanatçı adını standardize et
function cleanAuthorName(author) {
  if (!author) return '';
  return normalizeTurkish(author)
    .replace(/- topic/gi, '')
    .replace(/\b(?:official|channel|records|music|vevo|production|entertainment|müzik kanalı)\b/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

// Şarkı için tekil parmak izi üret: "sanatci:sarkiaditemiz"
function getSongSignature(track) {
  const cTitle = cleanSongTitle(track.title, track.author);
  const cAuthor = cleanAuthorName(track.author);
  return `${cAuthor}:${cTitle}`;
}

// Çoklu kaynaklardan gelen şarkıları kusursuz şekilde tekilleştir
function addTrackWithDeduplication(track, combined, seenSigs, seenPureTitles, seenYtIds) {
  if (!track || !track.title) return false;

  // 1. YouTube ID kontrolü
  if (track.youtubeId) {
    if (seenYtIds.has(track.youtubeId)) return false;
  }
  if (track.id && seenYtIds.has(track.id)) return false;

  const sig = getSongSignature(track);
  const cTitle = cleanSongTitle(track.title, track.author);

  // 2. Tam sanatçı + şarkı imzası eşleşmesi kontrolü
  if (sig && seenSigs.has(sig)) return false;

  // 3. Aynı temiz şarkı adına ve benzer süreye sahip kopyaları engelle (20 saniye tolerans veya süre bilinmiyorsa)
  if (cTitle && cTitle.length >= 4 && seenPureTitles.has(cTitle)) {
    const existingDur = seenPureTitles.get(cTitle);
    const dur = track.durationSec || 0;
    if (!existingDur || !dur || Math.abs(existingDur - dur) <= 20) {
      return false;
    }
  }

  if (sig) seenSigs.add(sig);
  if (cTitle && track.durationSec) seenPureTitles.set(cTitle, track.durationSec);
  if (track.youtubeId) seenYtIds.add(track.youtubeId);
  if (track.id) seenYtIds.add(track.id);

  combined.push(track);
  return true;
}

// Canonical display names for top Turkish & Global artists
const CANONICAL_ARTIST_NAMES = {
  'uzi': 'UZI',
  'motive': 'Motive',
  'manifest': 'manifest',
  'swirf': 'SWIRF',
  'killoki': '13 Killoki',
  '13 killoki': '13 Killoki',
  'blok3': 'BLOK3',
  'billie eilish': 'Billie Eilish',
  'duman': 'Duman',
  'semicenk': 'Semicenk',
  'the weeknd': 'The Weeknd',
  'tarkan': 'Tarkan',
  'ezhel': 'Ezhel',
  'lvbel c5': 'Lvbel C5',
  'reckol': 'RECKOL',
  'anastacia': 'Anastacia',
  'arem ozguc': 'Arem Ozguc',
  'arman aydin': 'Arman Aydin'
};

// ─── Deezer Artist Top Tracks (disambiguated) ───
// For artists with common names that exist in multiple countries (e.g. "UZI" exists as both
// a Turkish and French rapper), we disambiguate by checking track titles for Turkish characters.
async function fetchDeezerArtistTopTracks(artistName, limit = 20) {
  try {
    // 1. Search for all artists matching this name
    const artistRes = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(artistName)}&limit=10`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(3500) }
    );
    if (!artistRes.ok) return null;
    const artistData = await artistRes.json();

    // Filter to exact name matches only
    const exactMatches = (artistData.data || []).filter(a =>
      a.name.toLowerCase().trim() === artistName.toLowerCase().trim()
    );

    if (exactMatches.length === 0) return null;

    // 2. If only one match, use it directly
    let targetArtistId = exactMatches[0].id;

    // 3. If multiple matches, disambiguate by checking their top tracks for Turkish content
    if (exactMatches.length > 1) {
      const isTurkishKnown = CANONICAL_ARTIST_NAMES.hasOwnProperty(artistName.toLowerCase().trim());

      if (isTurkishKnown) {
        for (const candidate of exactMatches) {
          try {
            const topRes = await fetch(
              `https://api.deezer.com/artist/${candidate.id}/top?limit=5`,
              { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(2500) }
            );
            if (!topRes.ok) continue;
            const topData = await topRes.json();
            const allText = (topData.data || []).map(t =>
              `${t.title} ${t.album?.title || ''}`
            ).join(' ');

            // Check for Turkish characters (ı, ö, ü, ş, ç, ğ, İ, Ö, Ü, Ş, Ç, Ğ)
            if (/[ıöüşçğİÖÜŞÇĞ]/.test(allText)) {
              targetArtistId = candidate.id;
              break;
            }
          } catch (e) {}
        }
      }
    }

    // 4. Fetch top tracks for the correct artist
    const topRes = await fetch(
      `https://api.deezer.com/artist/${targetArtistId}/top?limit=${limit}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(3500) }
    );
    if (!topRes.ok) return null;
    const topData = await topRes.json();

    return (topData.data || []).map(t => {
      const durSec = t.duration || 0;
      const hdCover = t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || null;
      return {
        id: `sp_${t.id}`,
        title: t.title || t.title_short,
        author: t.artist?.name || artistName,
        duration: formatSeconds(durSec),
        durationSec: durSec,
        thumbnail: hdCover,
        previewUrl: t.preview || null,
        url: null,
        query: `${t.title} ${t.artist?.name || ''}`,
        album: t.album?.title || null,
        source: 'spotify',
        platform: 'Spotify'
      };
    });
  } catch (e) {
    return null;
  }
}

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
  '13 killoki': 'https://i.ytimg.com/vi/-E8v9-RK8tQ/hqdefault.jpg',
  'swirf': 'https://i.ytimg.com/vi/ZSnfxVt2LLs/hqdefault.jpg',
  'kava': 'https://i.ytimg.com/vi/o60N9h2dBHY/hqdefault.jpg',
  'ezhel': 'https://cdn-images.dzcdn.net/images/artist/2cb3fa089551c6c5b058728dff4e3113/1000x1000-000000-80-0-0.jpg',
  'lvbel c5': 'https://cdn-images.dzcdn.net/images/artist/9c1bcf4b76a086dcfd76eb7706d860e6/1000x1000-000000-80-0-0.jpg',
  'reckol': 'https://cdn-images.dzcdn.net/images/artist/86aeae43a9f029cb66191b4c3eef5916/1000x1000-000000-80-0-0.jpg'
};

// ─── 1. ARTIST SEARCH ───
async function searchArtists(query) {
  const cleanQ = query.toLowerCase().trim();
  const artists = [];

  for (const [key, avatar] of Object.entries(VERIFIED_ARTIST_AVATARS)) {
    if (key === cleanQ || key.startsWith(cleanQ) || cleanQ.startsWith(key)) {
      const canonicalName = CANONICAL_ARTIST_NAMES[key] || key.charAt(0).toUpperCase() + key.slice(1);
      if (!artists.some(a => a.name.toLowerCase() === canonicalName.toLowerCase())) {
        artists.push({
          id: `art-${key}`,
          name: canonicalName,
          avatar: avatar,
          verified: true,
          role: 'Sanatçı',
          query: canonicalName
        });
      }
    }
  }

  try {
    const res = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(query)}&limit=5`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(3000)
    });
    if (res.ok) {
      const data = await res.json();
      for (const a of (data.data || [])) {
        if (!artists.some(existing => existing.name.toLowerCase() === a.name.toLowerCase())) {
          const pic = a.picture_xl || a.picture_big || a.picture_medium;
          if (pic && !pic.includes('-000000-80-0-0')) {
            artists.push({
              id: `dz-art-${a.id}`,
              name: a.name,
              avatar: pic,
              verified: (a.nb_fan || 0) > 1000,
              role: 'Sanatçı',
              query: a.name
            });
          }
        }
      }
    }
  } catch (e) {}

  return artists.slice(0, 4);
}

// ─── 2. STAGE 1: SPOTIFY / DEEZER / ITUNES STUDIO TRACK SEARCH ───
async function searchSpotifyStudioTracks(query, limit = 15) {
  const tracks = [];
  const cleanQ = query.trim();

  // 1. Search Deezer (Spotify-equivalent studio metadata & HD covers)
  try {
    const res = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(cleanQ)}&limit=${limit}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(3500)
    });
    if (res.ok) {
      const data = await res.json();
      for (const t of (data.data || [])) {
        const durSec = t.duration || 0;
        const hdCover = t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || t.artist?.picture_big || null;
        tracks.push({
          id: `sp_${t.id}`,
          title: t.title || t.title_short,
          author: t.artist?.name || 'Bilinmiyor',
          duration: formatSeconds(durSec),
          durationSec: durSec,
          thumbnail: hdCover,
          previewUrl: t.preview || null,
          url: null,
          query: `${t.title} ${t.artist?.name || ''}`,
          album: t.album?.title || null,
          source: 'spotify',
          platform: 'Spotify'
        });
      }
    }
  } catch (e) {}

  // 2. Search iTunes if more results needed
  if (tracks.length < 5) {
    try {
      const itunesRes = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(cleanQ)}&entity=song&limit=10`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(3500)
      });
      if (itunesRes.ok) {
        const itunesData = await itunesRes.json();
        for (const t of (itunesData.results || [])) {
          const durSec = Math.floor((t.trackTimeMillis || 0) / 1000);
          const isDup = tracks.some(existing => existing.title.toLowerCase() === (t.trackName || '').toLowerCase());
          if (!isDup) {
            const hdCover = t.artworkUrl100 ? t.artworkUrl100.replace('100x100bb', '600x600bb') : null;
            tracks.push({
              id: `it_${t.trackId}`,
              title: t.trackName,
              author: t.artistName || 'Bilinmiyor',
              duration: formatSeconds(durSec),
              durationSec: durSec,
              thumbnail: hdCover,
              previewUrl: t.previewUrl || null,
              url: null,
              query: `${t.trackName} ${t.artistName || ''}`,
              album: t.collectionName || null,
              source: 'spotify',
              platform: 'Spotify'
            });
          }
        }
      }
    } catch (e) {}
  }

  return tracks;
}

// ─── 3. STAGE 2: YOUTUBE INNERTUBE & TOPIC AUDIO SEARCH ───
async function searchYouTubeInnerTube(query) {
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
      signal: AbortSignal.timeout(4000)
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

        results.push({
          id: vr.videoId,
          youtubeId: vr.videoId,
          title: title,
          author: author,
          duration: lengthText,
          durationSec: durationSec,
          thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/maxresdefault.jpg`,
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

// ─── 4. STAGE 3: SOUNDCLOUD SEARCH ───
async function searchSoundCloud(query, limit = 5) {
  try {
    const cleanQ = String(query || '').replace(/[^\p{L}\p{N}\s\-_.]/gu, ' ').trim();
    if (!cleanQ) return [];
    
    let exec;
    try {
      const ytdlExec = require('youtube-dl-exec');
      exec = ytdlExec.exec || ytdlExec;
    } catch (e) {
      return [];
    }

    // yt-dlp SoundCloud searches can hang for many seconds; never block the response on them.
    const out = await Promise.race([
      exec(`scsearch${limit}:${cleanQ}`, {
        dumpSingleJson: true,
        flatPlaylist: true,
        quiet: true,
        noWarnings: true
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('soundcloud timeout')), 7000))
    ]);
    if (!out?.stdout) return [];
    const json = JSON.parse(out.stdout);
    const entries = json.entries || (json.title ? [json] : []);
    
    return entries.map(e => {
      const sec = Math.floor(e.duration || 0);
      return {
        id: `sc_${e.id || e.url}`,
        title: e.title || 'SoundCloud Track',
        author: e.uploader || 'SoundCloud',
        duration: sec > 0 ? formatSeconds(sec) : 'Canlı',
        durationSec: sec,
        thumbnail: e.thumbnail || null,
        url: e.url,
        source: 'soundcloud',
        platform: 'SoundCloud'
      };
    });
  } catch (e) {
    return [];
  }
}

// Canlı/Konser/Cover gibi orijinal olmayan versiyonları tespit et
const LIVE_CONCERT_RE = /\b(live|canl[iı]|konser|concert|akustik|acoustic|cover|remix|karaoke|mashup|parodi|parody)\b/i;
const SPAM_RE = /\b(1\s*(?:hour|saat)|tepki|reaction|slowed|bass\s*boosted|reverb|nightcore|8d\s*audio|sped\s*up|lofi|lo-fi)\b/i;

// Rank & filter tracks to prioritize the searched query's exact/best matches
function rankArtistTracks(tracks, query) {
  const cleanQ = (query || '')
    .replace(/:[\)\(DdPpOo\|3><\/\\]+/g, '') // strip emoticons
    .toLowerCase()
    .trim();

  return [...tracks].sort((a, b) => {
    let aScore = 0;
    let bScore = 0;

    const aTitle = (a.title || '').toLowerCase();
    const bTitle = (b.title || '').toLowerCase();
    const aAuthor = (a.author || '').toLowerCase();
    const bAuthor = (b.author || '').toLowerCase();

    // 0. EXACT title match (highest priority)
    if (aTitle === cleanQ) aScore += 1000;
    if (bTitle === cleanQ) bScore += 1000;

    // 0b. Title STARTS WITH the query (very strong signal)
    if (aTitle.startsWith(cleanQ)) aScore += 800;
    if (bTitle.startsWith(cleanQ)) bScore += 800;

    // 0c. Title CONTAINS the full query string
    if (aTitle.includes(cleanQ)) aScore += 600;
    if (bTitle.includes(cleanQ)) bScore += 600;

    // 1. Exact artist prefix in title: "Motive - Song" or "UZI - Song"
    const aHasPrefix = aTitle.startsWith(`${cleanQ} -`) || aTitle.startsWith(`${cleanQ} –`) || aTitle.startsWith(`${cleanQ} —`);
    const bHasPrefix = bTitle.startsWith(`${cleanQ} -`) || bTitle.startsWith(`${cleanQ} –`) || bTitle.startsWith(`${cleanQ} —`);
    if (aHasPrefix) aScore += 500;
    if (bHasPrefix) bScore += 500;

    // 2. Channel/Author is the exact artist
    if (aAuthor === cleanQ || aAuthor.startsWith(`${cleanQ} `) || aAuthor.includes(cleanQ)) aScore += 400;
    if (bAuthor === cleanQ || bAuthor.startsWith(`${cleanQ} `) || bAuthor.includes(cleanQ)) bScore += 400;

    // 3. Title contains the query tokens
    const qTokens = cleanQ.split(/\s+/).filter(Boolean);
    const aMatchedTokens = qTokens.filter(t => aTitle.includes(t)).length;
    const bMatchedTokens = qTokens.filter(t => bTitle.includes(t)).length;
    aScore += aMatchedTokens * 80;
    bScore += bMatchedTokens * 80;

    // 4. Massive bonus for Official Audio / Topic tracks
    const aIsAudio = aTitle.includes('official audio') || aTitle.includes('(audio)') || aAuthor.includes('- topic');
    const bIsAudio = bTitle.includes('official audio') || bTitle.includes('(audio)') || bAuthor.includes('- topic');
    if (aIsAudio) aScore += 700;
    if (bIsAudio) bScore += 700;

    // 5. Official Video priority
    if (aTitle.includes('official') || aTitle.includes('resmi')) aScore += 100;
    if (bTitle.includes('official') || bTitle.includes('resmi')) bScore += 100;

    // 6. HEAVY penalty for live/konser/cover versions — kullanıcı orijinali istiyor
    if (LIVE_CONCERT_RE.test(aTitle)) aScore -= 600;
    if (LIVE_CONCERT_RE.test(bTitle)) bScore -= 600;

    // 7. Penalize spam/loops/reactions/edits
    if (SPAM_RE.test(aTitle)) aScore -= 500;
    if (SPAM_RE.test(bTitle)) bScore -= 500;

    // 8. Penalize very long videos (>10 min likely concert/compilation)
    if (a.durationSec && a.durationSec > 600) aScore -= 300;
    if (b.durationSec && b.durationSec > 600) bScore -= 300;

    // 9. Penalize very short videos (<30 sec likely shorts/teasers)
    if (a.durationSec && a.durationSec > 0 && a.durationSec < 30) aScore -= 200;
    if (b.durationSec && b.durationSec > 0 && b.durationSec < 30) bScore -= 200;

    return bScore - aScore;
  });
}

export async function GET(request) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || !query.trim()) {
      return NextResponse.json({ results: [], artists: [] });
    }

    const rawQuery = query.trim();
    // Clean query: strip emoji, :) :D style emoticons, excess punctuation
    const cleanedQuery = rawQuery
      .replace(/:[\)\(DdPpOo\|3><\/\\]+/g, '')
      .replace(/[\u{1F000}-\u{1FFFF}]/gu, '')
      .replace(/[#@$%^&*~]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    // 1. Direct YouTube URL check
    const ytVideoId = extractYoutubeId(rawQuery);
    if (ytVideoId) {
      return NextResponse.json({
        artists: [],
        results: [{
          id: ytVideoId,
          youtubeId: ytVideoId,
          title: 'YouTube Şarkısı',
          author: 'YouTube',
          duration: 'Canlı',
          durationSec: 0,
          thumbnail: `https://i.ytimg.com/vi/${ytVideoId}/maxresdefault.jpg`,
          url: `https://www.youtube.com/watch?v=${ytVideoId}`,
          source: 'youtube',
          platform: 'YouTube'
        }],
        query: rawQuery
      });
    }

    // Use cleanedQuery for all API calls from here on
    const searchQuery = cleanedQuery || rawQuery;
    const cacheKey = searchQuery.toLowerCase().trim();

    const cachedPayload = readSearchCache(cacheKey);
    if (cachedPayload) {
      return NextResponse.json({ ...cachedPayload, cached: true });
    }

    // ─── CHECK IF QUERY IS A KNOWN ARTIST NAME ───
    const normQ = searchQuery.toLowerCase().trim();
    const isKnownArtistQuery = CANONICAL_ARTIST_NAMES.hasOwnProperty(normQ);

    // If this is an artist search, use dedicated artist top tracks with disambiguation
    if (isKnownArtistQuery) {
      const [matchedArtists, artistTopTracks, ytMain, ytAudio] = await Promise.all([
        searchArtists(rawQuery),
        fetchDeezerArtistTopTracks(rawQuery, 20),
        searchYouTubeInnerTube(`${rawQuery} şarkıları`),
        searchYouTubeInnerTube(`${rawQuery} official audio`)
      ]);

      const combined = [];
      const seenSigs = new Set();
      const seenPureTitles = new Map();
      const seenYtIds = new Set();
      const canonicalName = CANONICAL_ARTIST_NAMES[normQ];

      // 1. Deezer sanatçı top şarkılarını ekle (stüdyo kalitesi ve doğrulanmış)
      if (artistTopTracks) {
        for (const t of artistTopTracks) {
          addTrackWithDeduplication(t, combined, seenSigs, seenPureTitles, seenYtIds);
        }
      }

      // 2. YouTube şarkılarını ekle (sadece sanatçıya ait olanlar ve kopyasız)
      const allYt = [...ytMain, ...ytAudio];
      for (const track of allYt) {
        const author = (track.author || '').toLowerCase();
        const title = (track.title || '').toLowerCase();
        const artistLower = canonicalName.toLowerCase();

        // Only include if the artist name is in the author or title prefix
        const belongsToArtist =
          author.includes(artistLower) ||
          title.startsWith(`${artistLower} -`) ||
          title.startsWith(`${artistLower} –`) ||
          title.startsWith(`${artistLower} —`) ||
          title.includes(`feat. ${artistLower}`) ||
          title.includes(`ft. ${artistLower}`);

        if (belongsToArtist) {
          addTrackWithDeduplication(track, combined, seenSigs, seenPureTitles, seenYtIds);
        }
      }

      const payload = {
        artists: matchedArtists,
        results: combined.slice(0, 35),
        count: Math.min(combined.length, 35),
        query: rawQuery
      };

      writeSearchCache(cacheKey, payload);

      return NextResponse.json(payload);
    }

    // ─── GENERIC SEARCH: FAST STAGE (STUDIO METADATA + YOUTUBE) ───
    // SoundCloud (yt-dlp) is intentionally NOT in the blocking path: it is slow and
    // almost never the best match. It only runs as a last-resort fallback below.
    const [
      matchedArtists,
      spotifyTracks,
      ytMain,
      ytAudio,
      ytArtistSongs,
      artistTopCandidate
    ] = await Promise.all([
      searchArtists(searchQuery),
      searchSpotifyStudioTracks(searchQuery, 20),
      searchYouTubeInnerTube(searchQuery),
      searchYouTubeInnerTube(`${searchQuery} audio`),
      searchQuery.split(' ').length <= 2 ? searchYouTubeInnerTube(`${searchQuery} şarkıları`) : Promise.resolve([]),
      // Short queries are very often artist names: resolve their real top tracks in parallel
      // (the helper returns null unless there is an exact artist name match).
      searchQuery.split(' ').length <= 3 ? fetchDeezerArtistTopTracks(searchQuery, 12) : Promise.resolve(null)
    ]);

    // Rank YouTube tracks
    const allYt = [...ytMain, ...ytAudio, ...ytArtistSongs];
    const seenYt = new Set();
    const uniqueYt = [];
    for (const track of allYt) {
      if (!seenYt.has(track.youtubeId)) {
        seenYt.add(track.youtubeId);
        uniqueYt.push(track);
      }
    }
    const rankedYt = rankArtistTracks(uniqueYt, searchQuery);

    // If the query is exactly an artist name (not just a known preset), lead with that
    // artist's real top tracks so results feel like an artist page, not a random mix.
    const exactArtistMatch = matchedArtists.find(
      a => (a.name || '').toLowerCase().trim() === searchQuery.toLowerCase().trim()
    );
    const exactArtistTopTracks = exactArtistMatch ? artistTopCandidate : null;

    // Waterfall Assembly: Artist top tracks -> Studio metadata -> YouTube -> SoundCloud
    const combined = [];
    const seenSigs = new Set();
    const seenPureTitles = new Map();
    const seenYtIds = new Set();

    // 0. Tam eşleşen sanatçının top parçaları
    for (const t of (exactArtistTopTracks || [])) {
      addTrackWithDeduplication(t, combined, seenSigs, seenPureTitles, seenYtIds);
    }

    // 1. Spotify/Deezer/iTunes stüdyo parçalarını ekle
    for (const sp of spotifyTracks) {
      addTrackWithDeduplication(sp, combined, seenSigs, seenPureTitles, seenYtIds);
    }

    // 2. YouTube parçalarını ekle (kopyalar ve mükerrer yüklemeler otomatik elenir)
    for (const yt of rankedYt) {
      addTrackWithDeduplication(yt, combined, seenSigs, seenPureTitles, seenYtIds);
    }

    // 3. Çok az sonuç varsa SoundCloud'dan tamamla
    if (combined.length < 6) {
      const soundcloudTracks = await searchSoundCloud(searchQuery, 8);
      for (const sc of soundcloudTracks) {
        addTrackWithDeduplication(sc, combined, seenSigs, seenPureTitles, seenYtIds);
      }
    }

    const finalResults = combined.slice(0, 35);

    const payload = {
      artists: matchedArtists,
      results: finalResults,
      count: finalResults.length,
      query: rawQuery
    };

    writeSearchCache(cacheKey, payload);

    return NextResponse.json(payload);
  } catch (error) {
    console.error('Müzik arama hatası:', error);
    return NextResponse.json({ error: 'Arama yapılırken hata oluştu', results: [], artists: [] }, { status: 500 });
  }
}
