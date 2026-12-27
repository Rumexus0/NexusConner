import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

function extractYoutubeId(target) {
  if (!target) return null;
  const match = target.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|vi\/)([\w-]{11})/i);
  return match ? match[1] : null;
}

function cleanTrackTitle(title) {
  if (!title) return '';
  return title
    .replace(/\[(official|resmi|video|audio|clip|klip|hd|4k|hq|lyrics|lyric|visualizer).*?\]/gi, '')
    .replace(/\((official|resmi|video|audio|clip|klip|hd|4k|hq|lyrics|lyric|visualizer).*?\)/gi, '')
    .replace(/\|.*?$/g, '')
    .replace(/ft\.?|feat\.?/gi, '')
    .replace(/official\s*(music)?\s*(video|audio|clip|visualizer)/gi, '')
    .replace(/resmi\s*(müzik)?\s*(video|klip|ses)/gi, '')
    .replace(/video\s*klip/gi, '')
    .replace(/lyrics\s*(video)?/gi, '')
    .replace(/hd|4k|hq/gi, '')
    // Strip emoji and common symbols like :) :D :( that pollute search queries
    .replace(/:[\)\(DdPpOo\|3><\/\\]+/g, '')
    .replace(/[#@$%^&*~\u{1F000}-\u{1FFFF}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeText(s) {
  if (!s) return '';
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ğüşıöç]/g, ' ')
    .trim();
}

function isTitleMatch(expected, candidate) {
  if (!expected || !candidate) return false;
  const exp = normalizeText(expected);
  const cand = normalizeText(candidate);
  if (exp === cand) return true;

  // Extract numeric versions/parts from both titles (e.g. "2", "pt 2", "vol 3")
  const getNumbers = (s) => (s.match(/\b\d+\b/g) || []).map(Number);
  const expNums = getNumbers(exp);
  const candNums = getNumbers(cand);
  // If expected has a number but candidate doesn't match it → reject
  if (expNums.length > 0 && candNums.length > 0) {
    const hasNumberMismatch = expNums.some(n => !candNums.includes(n));
    if (hasNumberMismatch) return false;
  }
  // If expected has a number but candidate has none at all → reject
  if (expNums.length > 0 && candNums.length === 0) return false;

  if (cand.includes(exp) || exp.includes(cand)) return true;

  const expTokens = exp.split(/\s+/).filter(t => t.length > 0);
  const candTokens = cand.split(/\s+/).filter(t => t.length > 0);
  if (expTokens.length === 0 || candTokens.length === 0) return false;

  if (expTokens.length === 1) {
    return candTokens.includes(expTokens[0]);
  }

  const matched = expTokens.filter(t => candTokens.includes(t));
  // Use stricter threshold: 70% for longer titles, 100% for very short (≤2 tokens)
  const threshold = expTokens.length <= 2 ? 1.0 : 0.7;
  return (matched.length / expTokens.length) >= threshold;
}

function isArtistMatch(expected, candidate) {
  if (!expected || !candidate) return true;
  const exp = normalizeText(expected);
  const cand = normalizeText(candidate);
  if (exp === cand) return true;
  if (cand.includes(exp) || exp.includes(cand)) return true;

  const expTokens = exp.split(/\s+/).filter(t => t.length > 1);
  const candTokens = cand.split(/\s+/).filter(t => t.length > 1);
  if (expTokens.length === 0 || candTokens.length === 0) return true;
  return expTokens.some(t => candTokens.includes(t)) || candTokens.some(t => expTokens.includes(t));
}

function parseLrc(lrcString, autoOffset = 0) {
  if (!lrcString) return [];
  const lines = lrcString.split('\n');
  const result = [];
  let offset = autoOffset || 0; // offset in seconds

  // Check for [offset: +/- milliseconds]
  const offsetMatch = lrcString.match(/\[offset:\s*([+-]?\d+)\]/i);
  if (offsetMatch) {
    offset += parseInt(offsetMatch[1], 10) / 1000;
  }

  const timeRegex = /\[(\d{2}):(\d{2}(?:\.\d+)?)\]/;

  // Comprehensive regex for non-lyric intro/outro artifacts and symbols
  const noiseRegex = /^(\s*(\(|\[|\{)?\s*(intro|giriş|enstrümantal|instrumental|music|müzik|beat|solo|outro|kapanış|ara\s*müzik|interlude|♪|♫|🎵|🎶|\.\.\.|\-|\—|\~|\*)+\s*(\)|\]|\})?\s*)+$/i;
  const creditsRegex = /^(lyrics\s*by|written\s*by|produced\s*by|arranged\s*by|söz:|müzik:|beste:|düzenleme:|sync\s*by|encoded\s*by|provided\s*by|yapım:|mix:)/i;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Ignore LRC metadata headers like [ar: ...], [ti: ...], [al: ...], [by: ...], etc.
    if (/^\[(ar|ti|al|by|offset|length|re|ve):/i.test(trimmed)) continue;

    const match = trimmed.match(timeRegex);
    if (match) {
      const min = parseInt(match[1], 10);
      const sec = parseFloat(match[2]);
      const totalSec = Math.max(0, (min * 60 + sec) + offset);
      const text = trimmed.replace(timeRegex, '').trim();

      if (!text) continue;
      if (noiseRegex.test(text)) continue;
      if (creditsRegex.test(text) && totalSec < 10) continue;

      result.push({
        time: Math.round(totalSec * 100) / 100,
        text: text
      });
    }
  }

  return result.sort((a, b) => a.time - b.time);
}

function parsePlainLyrics(plain) {
  if (!plain) return [];
  return plain
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(text => ({
      time: null,
      text
    }));
}

// ─── Scrape Lyrics from Genius.com with Strict Title & Artist Validation ───
async function fetchGeniusLyrics(query, targetTitle, targetArtist) {
  try {
    const searchRes = await fetch(`https://genius.com/api/search/multi?q=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      },
      next: { revalidate: 3600 }
    });

    if (!searchRes.ok) return null;
    const data = await searchRes.json();
    const songSection = data.response?.sections?.find(s => s.type === 'song');
    const hits = songSection?.hits || [];

    if (hits.length === 0) return null;

    let bestHit = null;
    for (const hit of hits.slice(0, 5)) {
      const res = hit.result;
      if (!res) continue;
      if (targetTitle && !isTitleMatch(targetTitle, res.title)) continue;
      if (targetArtist && !isArtistMatch(targetArtist, res.primary_artist?.name)) continue;
      bestHit = res;
      break;
    }
    if (!bestHit && hits.length > 0) {
      if (!targetTitle || isTitleMatch(targetTitle, hits[0].result?.title)) {
        bestHit = hits[0].result;
      }
    }
    if (!bestHit || !bestHit.url) return null;

    const pageRes = await fetch(bestHit.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      },
      next: { revalidate: 3600 }
    });

    if (!pageRes.ok) return null;
    const html = await pageRes.text();

    const regex = /<div[^>]+data-lyrics-container=["']true["'][^>]*>([\s\S]*?)<\/div>/gi;
    let match;
    let lyrics = '';

    while ((match = regex.exec(html)) !== null) {
      let chunk = match[1];
      chunk = chunk.replace(/<br\s*\/?>/gi, '\n');
      chunk = chunk.replace(/<[^>]+>/g, '');
      lyrics += chunk + '\n';
    }

    lyrics = lyrics
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&#39;/g, "'")
      .trim();

    lyrics = lyrics.replace(/^\d+\s+Contributors[\s\S]*?\n\n/i, '').trim();

    if (lyrics.length > 20) {
      return {
        trackName: bestHit.title || query,
        artistName: bestHit.primary_artist?.name || '',
        plainLyrics: lyrics,
        syncedLyrics: null
      };
    }
  } catch (err) {
    console.error('Genius fetch error:', err);
  }
  return null;
}

function extractPureSongAndArtist(rawTitle, rawAuthor) {
  let cleanT = (rawTitle || '')
    .replace(/\s*[\(\[](?:Official|Lyric|Audio|Video|4K|Remix|Live|Clip|HD|HQ|Visualizer|Music Video|Feat|Ft|Prod).*?[\)\]]/gi, '')
    .replace(/\|.*$/g, '')
    .trim();

  let detectedArtist = (rawAuthor && rawAuthor !== 'Bilinmiyor' && rawAuthor !== 'YouTube') ? rawAuthor : '';
  let songTitle = cleanT;

  if (cleanT.includes('-') || cleanT.includes('–') || cleanT.includes('—')) {
    const parts = cleanT.split(/[-–—]/);
    if (parts.length >= 2) {
      detectedArtist = parts[0].trim();
      songTitle = parts.slice(1).join('-').trim();
    }
  }

  songTitle = songTitle.replace(/^["'“”‘’](.*)["'“”‘’]$/, '$1').trim();
  const firstArtist = (detectedArtist || rawAuthor || '')
    .split(/[,&/|]/)[0]
    .replace(/ft\.?|feat\.?/gi, '')
    .replace(/and/gi, '')
    .trim();

  return {
    songTitle,
    detectedArtist,
    firstArtist
  };
}

export async function GET(request) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawTitle = searchParams.get('title');
    const rawAuthor = searchParams.get('author');
    const duration = searchParams.get('duration');

    if (!rawTitle) {
      return NextResponse.json({ error: 'Title parameter is required' }, { status: 400 });
    }

    const { songTitle, detectedArtist, firstArtist } = extractPureSongAndArtist(rawTitle, rawAuthor);
    const cleanTitle = cleanTrackTitle(rawTitle);
    const cleanAuthor = (rawAuthor && rawAuthor !== 'Bilinmiyor' && rawAuthor !== 'YouTube') 
      ? rawAuthor.replace(/and/gi, '').replace(/,/g, '').trim() 
      : '';

    const durNum = duration && !isNaN(Number(duration)) ? Number(duration) : 0;
    const targetTitle = songTitle || cleanTitle;
    const targetArtist = firstArtist || cleanAuthor || detectedArtist;

    let bestLyrics = null;
    let fallbackPlain = null;

    // 1. Direct match queries on lrclib using all smart permutations
    const directPairs = [
      { track: songTitle, artist: firstArtist },
      { track: songTitle, artist: detectedArtist },
      { track: cleanTitle, artist: firstArtist },
      { track: cleanTitle, artist: cleanAuthor },
      { track: firstArtist, artist: songTitle }, // Inverted check (e.g. Title - Artist)
      { track: detectedArtist, artist: songTitle }
    ].filter(p => p.track && p.artist && p.track.length > 0 && p.artist.length > 0);

    for (const pair of directPairs) {
      if (bestLyrics && bestLyrics.syncedLyrics) break;
      try {
        const durParam = durNum > 0 ? `&duration=${Math.round(durNum)}` : '';
        const res = await fetch(`https://lrclib.net/api/get?track_name=${encodeURIComponent(pair.track)}&artist_name=${encodeURIComponent(pair.artist)}${durParam}`, {
          headers: { 'User-Agent': 'NexusMusic/1.0' },
          next: { revalidate: 3600 }
        });
        if (res.ok) {
          const d = await res.json();
          // Verify track name matches
          if (d.trackName && isTitleMatch(targetTitle, d.trackName)) {
            if (d.syncedLyrics && d.syncedLyrics.length > 20) {
              bestLyrics = d;
              break;
            } else if (d.plainLyrics && !fallbackPlain) {
              fallbackPlain = d;
            }
          }
        }
      } catch (e) {}
    }

    // 2. Search candidate queries on lrclib to find true studio synced lyrics with duration scoring
    if (!bestLyrics || !bestLyrics.syncedLyrics) {
      const candidateQueries = [
        `${songTitle} ${firstArtist}`.trim(),
        `${firstArtist} ${songTitle}`.trim(),
        `${songTitle} ${detectedArtist}`.trim(),
        `${cleanTitle} ${cleanAuthor}`.trim(),
        `${cleanAuthor} ${cleanTitle}`.trim(),
        songTitle,
        cleanTitle
      ].filter(Boolean);

      const seen = new Set();
      const uniqueQueries = candidateQueries.filter(q => {
        const low = q.toLowerCase();
        if (seen.has(low)) return false;
        seen.add(low);
        return true;
      });

      const hasLive = /live|canlı|konser|concert/i.test(rawTitle);
      const hasRemix = /remix|rmx/i.test(rawTitle);
      const hasAcoustic = /acoustic|akustik/i.test(rawTitle);

      for (const query of uniqueQueries) {
        try {
          const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`, {
            headers: { 'User-Agent': 'NexusMusic/1.0' },
            next: { revalidate: 3600 }
          });
          if (res.ok) {
            const list = await res.json();
            if (Array.isArray(list) && list.length > 0) {
              const validSynced = list.filter(r => {
                if (!r.syncedLyrics || r.syncedLyrics.length < 20) return false;
                // STRICT Title & Artist verification: Never accept a completely different song
                if (targetTitle && !isTitleMatch(targetTitle, r.trackName)) return false;
                if (targetArtist && !isArtistMatch(targetArtist, r.artistName)) return false;

                const trackLower = (r.trackName || '').toLowerCase();
                if (!hasLive && /live|canlı|konser|concert/i.test(trackLower)) return false;
                if (!hasRemix && /remix|rmx/i.test(trackLower)) return false;
                if (!hasAcoustic && /acoustic|akustik/i.test(trackLower)) return false;
                if (/karaoke|instrumental|enstrümantal|cover/i.test(trackLower)) return false;
                return true;
              });

              if (validSynced.length > 0) {
                // Rank candidates: 1) Artist Match, 2) Duration Closeness
                validSynced.sort((a, b) => {
                  const aArtist = targetArtist && isArtistMatch(targetArtist, a.artistName) ? 1 : 0;
                  const bArtist = targetArtist && isArtistMatch(targetArtist, b.artistName) ? 1 : 0;
                  if (aArtist !== bArtist) return bArtist - aArtist;

                  if (durNum > 0 && a.duration && b.duration) {
                    const diffA = Math.abs(a.duration - durNum);
                    const diffB = Math.abs(b.duration - durNum);
                    return diffA - diffB;
                  }
                  return 0;
                });

                bestLyrics = validSynced[0];
                break;
              }

              if (!fallbackPlain) {
                const plainMatch = list.find(r => {
                  if (!r.plainLyrics || r.plainLyrics.length < 20) return false;
                  if (targetTitle && !isTitleMatch(targetTitle, r.trackName)) return false;
                  if (targetArtist && !isArtistMatch(targetArtist, r.artistName)) return false;
                  return true;
                });
                if (plainMatch) fallbackPlain = plainMatch;
              }
            }
          }
        } catch (e) {}
      }
    }

    if (!bestLyrics && fallbackPlain) {
      bestLyrics = fallbackPlain;
    }

    // 3. Fallback: Search Genius.com with Strict Title & Artist Validation
    if (!bestLyrics || (!bestLyrics.syncedLyrics && !bestLyrics.plainLyrics)) {
      const geniusQueries = [
        `${songTitle} ${firstArtist}`.trim(),
        `${songTitle} ${detectedArtist}`.trim(),
        `${firstArtist} ${songTitle}`.trim(),
        `${cleanTitle} ${cleanAuthor}`.trim(),
        songTitle
      ].filter(Boolean);

      for (const q of geniusQueries) {
        const geniusResult = await fetchGeniusLyrics(q, targetTitle, targetArtist);
        if (geniusResult && geniusResult.plainLyrics) {
          bestLyrics = geniusResult;
          break;
        }
      }
    }

    // 4. Fallback: Lyrics.ovh API
    if (!bestLyrics && firstArtist && songTitle) {
      try {
        const ovhRes = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(firstArtist)}/${encodeURIComponent(songTitle)}`, {
          headers: { 'User-Agent': 'NexusMusic/1.0' }
        });
        if (ovhRes.ok) {
          const ovhData = await ovhRes.json();
          if (ovhData.lyrics) {
            bestLyrics = {
              trackName: songTitle,
              artistName: firstArtist,
              plainLyrics: ovhData.lyrics,
              syncedLyrics: null
            };
          }
        }
      } catch (e) {}
    }

    if (!bestLyrics || (!bestLyrics.syncedLyrics && !bestLyrics.plainLyrics)) {
      return NextResponse.json({
        found: false,
        synced: false,
        lines: [],
        message: 'Bu şarkı için şarkı sözü bulunamadı.'
      });
    }

    const isSynced = Boolean(bestLyrics.syncedLyrics && bestLyrics.syncedLyrics.length > 20);
    const lines = isSynced 
      ? parseLrc(bestLyrics.syncedLyrics, 0) 
      : parsePlainLyrics(bestLyrics.plainLyrics);

    return NextResponse.json({
      found: true,
      synced: isSynced,
      autoOffset: 0,
      lines: lines.length > 0 ? lines : parsePlainLyrics(bestLyrics.plainLyrics),
      trackName: bestLyrics.trackName || cleanTitle,
      artistName: bestLyrics.artistName || cleanAuthor,
      plainLyrics: bestLyrics.plainLyrics || null
    });
  } catch (error) {
    console.error('Lyrics API Error:', error);
    return NextResponse.json({ error: 'Şarkı sözleri yüklenirken hata oluştu', found: false, lines: [] }, { status: 500 });
  }
}
