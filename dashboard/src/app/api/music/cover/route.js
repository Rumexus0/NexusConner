import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// ─── SSRF Koruması: Sadece izinli CDN domainlerine istek atılır ───
const ALLOWED_IMAGE_HOSTS = [
  'i.ytimg.com',
  'img.youtube.com',
  'yt3.googleusercontent.com',
  'yt3.ggpht.com',
  'image-cdn-fa.spotifycdn.com',
  'image-cdn-ak.spotifycdn.com',
  'i.scdn.co',
  'mosaic.scdn.co',
  'seed-mix-image.spotifycdn.com',
  'cdn-images.dzcdn.net',
  'e-cdns-images.dzcdn.net',
  'api.deezer.com',
  'images.unsplash.com',
  'plus.unsplash.com',
  'is1-ssl.mzstatic.com',
  'is2-ssl.mzstatic.com',
  'is3-ssl.mzstatic.com',
  'is4-ssl.mzstatic.com',
  'is5-ssl.mzstatic.com',
];

function isAllowedHost(urlString) {
  try {
    const parsed = new URL(urlString);
    // Özel/iç IP adreslerini engelle (SSRF koruması)
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('172.') ||
      hostname.startsWith('169.254.') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      return false;
    }
    return ALLOWED_IMAGE_HOSTS.some(allowed => hostname === allowed || hostname.endsWith('.' + allowed));
  } catch (e) {
    return false;
  }
}

function extractYoutubeId(target) {
  if (!target) return null;
  const match = target.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|vi\/)([\w-]{11})/i);
  return match ? match[1] : null;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const rawUrl = searchParams.get('url');

    if (!id && !rawUrl) {
      return new NextResponse('Image not found', { status: 404 });
    }

    // 1. Direct Image URL Proxy (Unsplash, Spotify, Deezer, CDNs, etc.)
    if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) && !rawUrl.includes('youtube.com/watch') && !rawUrl.includes('youtu.be/')) {
      const ytIdInUrl = extractYoutubeId(rawUrl);
      if (!ytIdInUrl && isAllowedHost(rawUrl)) {
        try {
          const directRes = await fetch(rawUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
              'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
            },
            signal: AbortSignal.timeout(5000)
          });

          if (directRes.ok) {
            const contentType = directRes.headers.get('content-type') || 'image/jpeg';
            // Content-Type doğrulaması: sadece resim formatları kabul edilir
            if (!contentType.startsWith('image/')) {
              return new NextResponse('Invalid content type', { status: 400 });
            }
            const buffer = await directRes.arrayBuffer();
            return new NextResponse(buffer, {
              headers: {
                'Content-Type': contentType,
                'Cache-Control': 'public, max-age=86400, immutable',
                'X-Content-Type-Options': 'nosniff'
              }
            });
          }
        } catch (e) {
          console.warn('Direct image proxy failed, trying fallback:', e.message);
        }
      }
    }

    // 2. YouTube Thumbnail Proxy (i.ytimg.com her zaman izinlidir)
    const ytId = id || extractYoutubeId(rawUrl);

    if (ytId) {
      // YouTube ID'yi doğrula: sadece alfanümerik, tire ve alt çizgi
      if (!/^[\w-]{11}$/.test(ytId)) {
        return new NextResponse('Invalid YouTube ID', { status: 400 });
      }

      const urls = [
        `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`,
        `https://i.ytimg.com/vi/${ytId}/0.jpg`
      ];

      for (const imgUrl of urls) {
        try {
          const res = await fetch(imgUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
            },
            signal: AbortSignal.timeout(5000)
          });

          if (res.ok) {
            const buffer = await res.arrayBuffer();
            return new NextResponse(buffer, {
              headers: {
                'Content-Type': 'image/jpeg',
                'Cache-Control': 'public, max-age=86400, immutable',
                'X-Content-Type-Options': 'nosniff'
              }
            });
          }
        } catch (e) {}
      }
    }

    // 3. Fallback: SADECE izin verilen hostlara istek atılır (SSRF koruması)
    if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) && isAllowedHost(rawUrl)) {
      try {
        const res = await fetch(rawUrl, { signal: AbortSignal.timeout(5000) });
        if (res.ok) {
          const contentType = res.headers.get('content-type') || 'image/jpeg';
          if (!contentType.startsWith('image/')) {
            return new NextResponse('Invalid content type', { status: 400 });
          }
          const buffer = await res.arrayBuffer();
          return new NextResponse(buffer, {
            headers: {
              'Content-Type': contentType,
              'Cache-Control': 'public, max-age=86400, immutable',
              'X-Content-Type-Options': 'nosniff'
            }
          });
        }
      } catch (e) {}
    }

    return new NextResponse('Failed to fetch cover', { status: 404 });
  } catch (error) {
    console.error('Cover proxy error:', error);
    return new NextResponse('Internal Error', { status: 500 });
  }
}
