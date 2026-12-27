import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

function extractYoutubeId(url) {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/i);
  return match ? match[1] : null;
}

function cleanTitle(raw) {
  if (!raw) return '';
  return raw
    .replace(/\s*\([^)]*(?:official|video|audio|remix|clip|live|hd|4k|lyric|prod|ft|feat)[^)]*\)/gi, '')
    .replace(/\s*\[[^\]]*(?:official|video|audio|remix|clip|live|hd|4k|lyric|prod|ft|feat)[^\]]*\]/gi, '')
    .replace(/\s*-\s*official\s*video/gi, '')
    .trim();
}

async function searchYoutubeId(query) {
  try {
    const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8'
      },
      next: { revalidate: 3600 }
    });
    if (!res.ok) return null;
    const text = await res.text();
    const match = text.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    return match ? match[1] : null;
  } catch (e) {
    console.warn('YouTube search scrape error:', e.message);
    return null;
  }
}

export async function GET(request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const title = searchParams.get('title') || '';
    const author = searchParams.get('author') || '';
    const rawUrl = searchParams.get('url') || '';

    let ytId = extractYoutubeId(rawUrl);
    const cleaned = cleanTitle(title);
    const query = `${cleaned} ${author && author !== 'Bilinmiyor' ? author : ''}`.trim();

    let previewData = {
      previewUrl: null,
      thumbnail: null,
      duration: null,
      author: author,
      title: title,
      youtubeId: ytId
    };

    // 1. If no direct YouTube ID, search YouTube for the full song video ID
    if (!ytId && query) {
      ytId = await searchYoutubeId(query);
      if (ytId) {
        previewData.youtubeId = ytId;
        previewData.thumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
      }
    }

    // 2. Also search Deezer for high quality album art and metadata
    if (query) {
      try {
        const deezerRes = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=1`, {
          headers: { 'User-Agent': 'NexusMusic/1.0' },
          next: { revalidate: 3600 }
        });

        if (deezerRes.ok) {
          const data = await deezerRes.json();
          const first = data.data?.[0];
          if (first) {
            previewData.previewUrl = first.preview || null;
            previewData.thumbnail = first.album?.cover_big || first.album?.cover_medium || previewData.thumbnail;
            previewData.duration = first.duration || previewData.duration;
            if (first.artist?.name && (!previewData.author || previewData.author === 'Bilinmiyor')) {
              previewData.author = first.artist.name;
            }
          }
        }
      } catch (err) {
        console.warn('Deezer metadata fetch error:', err.message);
      }
    }

    // 3. Fallback thumbnail from YouTube ID
    if (!previewData.thumbnail && ytId) {
      previewData.thumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    }

    return NextResponse.json(previewData);
  } catch (error) {
    console.error('Preview resolver error:', error);
    return NextResponse.json({ error: 'Preview could not be resolved' }, { status: 500 });
  }
}
