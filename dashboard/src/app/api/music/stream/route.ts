import { spawn } from 'child_process';
import { Readable } from 'stream';
import path from 'path';
import fs from 'fs';
import { getMusicDatabase } from '@/lib/database';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

// Global RAM cache for resolved direct stream URLs (<30ms instant playback)
const STREAM_CACHE_MAX = 500;
if (!global.__streamUrlCache) {
  global.__streamUrlCache = new Map();
}
if (!global.__inFlightResolves) {
  global.__inFlightResolves = new Map();
}

let activePreloadJobs = 0;

function pruneStreamCache() {
  const cache = global.__streamUrlCache;
  if (cache.size <= STREAM_CACHE_MAX) return;
  const now = Date.now();
  for (const [key, val] of cache) {
    if (val.expires < now) cache.delete(key);
  }
  while (cache.size > STREAM_CACHE_MAX) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
}

function getDirectUrlFromCache(targetUrl) {
  const cached = global.__streamUrlCache.get(targetUrl);
  if (cached && cached.expires > Date.now()) {
    return cached.url;
  }
  try {
    const db = getMusicDatabase();
    const row = db.prepare('SELECT direct_url, expires_at FROM stream_cache WHERE target_url = ?').get(targetUrl);
    if (row && row.expires_at > Date.now()) {
      global.__streamUrlCache.set(targetUrl, {
        url: row.direct_url,
        expires: row.expires_at
      });
      return row.direct_url;
    }
  } catch (e) {}
  return null;
}

function saveDirectUrlToCache(targetUrl, directUrl) {
  const expires = Date.now() + 5 * 3600 * 1000;
  global.__streamUrlCache.set(targetUrl, {
    url: directUrl,
    expires: expires
  });
  pruneStreamCache();
  try {
    const db = getMusicDatabase();
    db.prepare('INSERT OR REPLACE INTO stream_cache (target_url, direct_url, expires_at) VALUES (?, ?, ?)').run(
      targetUrl, directUrl, expires
    );
  } catch (e) {}
}

function extractYoutubeId(target) {
  if (!target) return null;
  const match = target.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|vi\/)([\w-]{11})/i);
  return match ? match[1] : null;
}

// Canlı/konser/cover videolarını tespit etmek için yardımcı
const LIVE_CONCERT_PATTERNS = /\b(live|canl[iı]|konser|concert|akustik|acoustic|cover|remix|karaoke|reaction|tepki|1\s*(?:hour|saat)|slowed|reverb|bass\s*boosted|mashup|parodi|parody)\b/i;

// Hızlı InnerTube API ile saniyeler süren yt-dlp aramasını ~200ms'ye indir
async function fastSearchYoutubeId(query) {
  try {
    const cleanQ = query
      .replace(/ytsearch\d*:/gi, '')
      .replace(/official\s*audio/gi, '')
      .trim();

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
        query: `${cleanQ} official audio`
      }),
      signal: AbortSignal.timeout(3000)
    });

    if (!res.ok) return null;
    const data = await res.json();
    const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];

    // İlk olarak canlı/konser/cover olmayan temiz sonucu bul
    let fallbackId = null;
    for (const item of contents) {
      const vr = item.videoRenderer;
      if (!vr?.videoId) continue;

      const title = (vr.title?.runs?.[0]?.text || '').toLowerCase();
      const channel = (vr.ownerText?.runs?.[0]?.text || '').toLowerCase();

      // Canlı/konser/cover kontrolü
      if (LIVE_CONCERT_PATTERNS.test(title)) {
        // İlk fallback olarak kaydet (hiç temiz sonuç yoksa kullanılır)
        if (!fallbackId) fallbackId = vr.videoId;
        continue;
      }

      // Süre kontrolü: 10 dakikadan uzun videolar muhtemelen konser/derleme
      const lengthText = vr.lengthText?.simpleText || '';
      if (lengthText) {
        const parts = lengthText.split(':').map(Number);
        let totalSec = 0;
        if (parts.length === 2) totalSec = parts[0] * 60 + parts[1];
        else if (parts.length === 3) totalSec = parts[0] * 3600 + parts[1] * 60 + parts[2];
        // 10 dakikadan uzunsa muhtemelen konser/mix — atla
        if (totalSec > 600) {
          if (!fallbackId) fallbackId = vr.videoId;
          continue;
        }
      }

      // Topic kanalları ve official audio en güvenilir kaynak
      if (channel.includes('- topic') || title.includes('official audio')) {
        return vr.videoId; // En iyi eşleşme, hemen döndür
      }

      // Temiz sonuç bulundu
      return vr.videoId;
    }

    // Hiç temiz sonuç bulunamadıysa en azından fallback döndür
    return fallbackId;
  } catch (e) {}
  return null;
}

// Platform-uyumlu binary yolları
function resolveYtdlPath() {
  const isWin = process.platform === 'win32';
  const ext = isWin ? '.exe' : '';
  const candidates = [
    path.join(process.cwd(), `../NexusMusic/node_modules/youtube-dl-exec/bin/yt-dlp${ext}`),
    path.join(process.cwd(), `../NexusMusic/node_modules/.bin/yt-dlp${ext}`),
    path.join(process.cwd(), `node_modules/youtube-dl-exec/bin/yt-dlp${ext}`),
  ];
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch (e) {}
  }
  return isWin ? 'yt-dlp.exe' : 'yt-dlp';
}

function resolveFfmpegPath() {
  const isWin = process.platform === 'win32';
  const ext = isWin ? '.exe' : '';
  const candidates = [
    path.join(process.cwd(), `../NexusMusic/node_modules/ffmpeg-static/ffmpeg${ext}`),
    path.join(process.cwd(), `../NexusMusic/node_modules/.bin/ffmpeg${ext}`),
    path.join(process.cwd(), `node_modules/ffmpeg-static/ffmpeg${ext}`),
  ];
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch (e) {}
  }
  return isWin ? 'ffmpeg.exe' : 'ffmpeg';
}

function safeKill(proc) {
  if (!proc) return;
  try { proc.kill('SIGKILL'); } catch (e) {}
}

// yt-dlp ile direct Google CDN stream linkini çözer (Arka planda önbelleğe alır)
function resolveDirectAudioUrl(targetUrl, ytdlPath) {
  const cached = getDirectUrlFromCache(targetUrl);
  if (cached) {
    return Promise.resolve(cached);
  }

  if (global.__inFlightResolves.has(targetUrl)) {
    return global.__inFlightResolves.get(targetUrl);
  }

  const promise = new Promise((resolve) => {
    const proc = spawn(ytdlPath, [
      '-f', '251/140/bestaudio/best',
      '-g',
      '--no-warnings',
      '--no-playlist',
      '--',
      targetUrl
    ], { stdio: ['ignore', 'pipe', 'ignore'] });

    let url = '';
    proc.stdout.on('data', chunk => { url += chunk.toString(); });
    proc.on('close', code => {
      global.__inFlightResolves.delete(targetUrl);
      const cleanUrl = url.trim().split('\n')[0].trim();
      if (code === 0 && cleanUrl.startsWith('http')) {
        saveDirectUrlToCache(targetUrl, cleanUrl);
        resolve(cleanUrl);
      } else {
        resolve(null);
      }
    });
    proc.on('error', () => {
      global.__inFlightResolves.delete(targetUrl);
      resolve(null);
    });

    setTimeout(() => {
      safeKill(proc);
      global.__inFlightResolves.delete(targetUrl);
      resolve(null);
    }, 7000);
  });

  global.__inFlightResolves.set(targetUrl, promise);
  return promise;
}

export async function GET(request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const rawUrl = searchParams.get('url');
    const rawStart = searchParams.get('start') || searchParams.get('ss');
    const isPreload = searchParams.get('preload') === 'true';

    let targetUrl = null;
    let ytId = id || extractYoutubeId(rawUrl);

    if (ytId) {
      targetUrl = `https://www.youtube.com/watch?v=${ytId}`;
    } else if (rawUrl) {
      const decoded = decodeURIComponent(rawUrl).trim();
      if (/^https?:\/\//i.test(decoded)) {
        targetUrl = decoded;
      } else {
        const fastId = await fastSearchYoutubeId(decoded);
        if (fastId) {
          targetUrl = `https://www.youtube.com/watch?v=${fastId}`;
        } else {
          targetUrl = `ytsearch1:${decoded} official audio`;
        }
      }
    }

    if (!targetUrl || targetUrl.startsWith('-')) {
      return new Response('Geçersiz şarkı bağlantısı', { status: 400 });
    }

    const ytdlPath = resolveYtdlPath();

    // ─── PRELOAD İSTEĞİ (CPU kitlemeyi önlemek için azami 1 eşzamanlı preload) ───
    if (isPreload) {
      if (activePreloadJobs >= 1 || getDirectUrlFromCache(targetUrl)) {
        return Response.json({ preloaded: true, cached: true });
      }
      activePreloadJobs++;
      resolveDirectAudioUrl(targetUrl, ytdlPath)
        .catch(() => {})
        .finally(() => {
          activePreloadJobs = Math.max(0, activePreloadJobs - 1);
        });
      return Response.json({ preloaded: true, targetUrl });
    }

    const clientRange = request.headers.get('range');

    // ─── 1. ÖNCELİKLİ YOL: Önbellekteki Doğrudan CDN URL'si (<30ms Anında Başlama) ───
    const directUrl = getDirectUrlFromCache(targetUrl);

    if (directUrl) {
      try {
        const fetchHeaders = {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
        };
        if (clientRange) {
          fetchHeaders['Range'] = clientRange;
        }

        const directRes = await fetch(directUrl, {
          headers: fetchHeaders,
          signal: request.signal
        });

        if (directRes.ok || directRes.status === 206) {
          const resHeaders = new Headers();
          const contentType = directRes.headers.get('content-type') || 'audio/webm';
          resHeaders.set('Content-Type', contentType);
          resHeaders.set('Accept-Ranges', 'bytes');
          resHeaders.set('Cache-Control', 'public, max-age=14400');

          if (directRes.headers.get('content-length')) {
            resHeaders.set('Content-Length', directRes.headers.get('content-length'));
          }
          if (directRes.headers.get('content-range')) {
            resHeaders.set('Content-Range', directRes.headers.get('content-range'));
          }

          return new Response(directRes.body, {
            status: directRes.status,
            headers: resHeaders
          });
        } else {
          global.__streamUrlCache.delete(targetUrl);
        }
      } catch (directErr) {
        if (request.signal?.aborted) {
          return new Response(null, { status: 499 });
        }
      }
    }

    // ─── 2. HIZLI YOL: yt-dlp Doğrudan Stdout Streaming (Sıfır CPU Yeniden Kodlama) ───
    // Arka planda sonraki istekler için doğrudan CDN linkini de önbelleğe al
    resolveDirectAudioUrl(targetUrl, ytdlPath).catch(() => {});

    const ytdlProc = spawn(ytdlPath, [
      '-f', '251/140/bestaudio/best',
      '-o', '-',
      '-q',
      '--no-warnings',
      '--no-playlist',
      '--',
      targetUrl
    ], { stdio: ['ignore', 'pipe', 'ignore'] });

    let isClosed = false;
    const cleanup = () => {
      if (isClosed) return;
      isClosed = true;
      safeKill(ytdlProc);
    };

    if (request.signal) {
      request.signal.addEventListener('abort', cleanup, { once: true });
    }

    const webStream = new ReadableStream({
      start(controller) {
        ytdlProc.stdout.on('data', chunk => {
          if (isClosed) return;
          try {
            controller.enqueue(new Uint8Array(chunk));
          } catch (e) {
            cleanup();
          }
        });
        ytdlProc.stdout.on('end', () => {
          if (!isClosed) {
            isClosed = true;
            try { controller.close(); } catch (e) {}
          }
        });
        ytdlProc.stdout.on('error', err => {
          if (!isClosed) {
            isClosed = true;
            try { controller.error(err); } catch (e) {}
          }
        });
      },
      cancel() {
        cleanup();
      }
    });

    return new Response(webStream, {
      headers: {
        'Content-Type': 'audio/webm',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache, no-store'
      }
    });
  } catch (error) {
    console.error('Audio stream hatası:', error);
    return new Response('Stream error', { status: 500 });
  }
}
