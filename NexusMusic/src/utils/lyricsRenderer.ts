/**
 * NexusMusic — Ultra-Lüks Spotify Studio Canlı Şarkı Sözleri Motoru
 * 
 * Özellikler:
 * - Şarkı kapağı temalı ve animasyonlu ekolayzır (visualizer) içeren Studio GIF Banner
 * - LRC formatındaki milisaniyelik zaman damgaları (Synced Lyrics) ile şarkıyla birebir senkronizasyon
 * - Sıfır kırpışma ve sıfır gecikmeyle (0ms flicker) akan lüks Spotify karaoke arayüzü
 * - Vurgulu neon çerçeve, geçmiş satır yumuşatması ve canlı ses ilerleme göstergesi
 */

import path = require('path');
import EMOJIS = require('./emojis');
import fs = require('fs');
import GIFEncoder = require('gif-encoder-2');
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { AttachmentBuilder } from 'discord.js';

// Varsayılan zengin yedek temalar (Sıcak Kehribar/Bal ve diğerleri)
const DEFAULT_THEMES = [
    {
        r: 255, g: 120, b: 20,
        bgStart: '#140A04',
        bgMid1: '#2E1508',
        bgEnd: '#0A0502',
        glow1: 'rgba(255, 130, 20, 0.45)',
        glow2: 'rgba(255, 180, 50, 0.25)'
    }
];

// Performans için çıkarılan temaları, resimleri ve üretilen banner GIF bufferlarını önbelleğe al
const themeCache = new Map();
const bannerCache = new Map();
const imageCache = new Map();
// Aynı banner aynı anda birden fazla yerden istenirse tek bir üretim yapılır.
const pendingBanners = new Map();

/**
 * Yüklenen görselleri küçültür: GIF'ler en fazla 140px'e çizildiği için
 * 1000px'lik kapakları indirmek gereksiz yavaşlık yaratıyor.
 */
function optimizeImageUrl(url: any) {
    if (!url || typeof url !== 'string') return url;
    let optimized = url;
    if (/(i\.ytimg\.com|img\.youtube\.com)/i.test(optimized)) {
        optimized = optimized.replace(/\/(maxresdefault|sddefault|hqdefault)\.(jpg|jpeg|webp)/i, '/mqdefault.$2');
    }
    if (/dzcdn\.net/i.test(optimized)) {
        optimized = optimized.replace(/\/(1000|1200|1400)x(1000|1200|1400)-/, '/500x500-');
    }
    if (/mzstatic\.com/i.test(optimized)) {
        optimized = optimized.replace(/\/\d+x\d+bb\./, '/300x300bb.');
    }
    return optimized;
}

async function safeLoadImage(urlOrPath: any, timeoutMs = 1100) {
    if (!urlOrPath || typeof urlOrPath !== 'string') return null;
    if (imageCache.has(urlOrPath)) return imageCache.get(urlOrPath);

    try {
        let loadTarget = optimizeImageUrl(urlOrPath);

        // Eğer yerel web yükleme yolu ise (/uploads/playlist-covers/...) diskteki dosyayı bul
        if (urlOrPath.startsWith('/') || urlOrPath.startsWith('\\') || urlOrPath.includes('uploads')) {
            const cleanPath = urlOrPath.startsWith('/') ? urlOrPath.substring(1) : urlOrPath;
            const candidatePaths = [
                path.resolve(__dirname, '../../../../dashboard/public', cleanPath),
                path.resolve(__dirname, '../../../dashboard/public', cleanPath),
                path.resolve(process.cwd(), 'dashboard/public', cleanPath),
                path.resolve(process.cwd(), '../dashboard/public', cleanPath),
                path.resolve(urlOrPath)
            ];
            for (const p of candidatePaths) {
                if (fs.existsSync(p)) {
                    loadTarget = p;
                    break;
                }
            }
        }

        if (!loadTarget.startsWith('http') && !loadTarget.startsWith('data:') && !fs.existsSync(loadTarget)) {
            return null;
        }

        const img = await Promise.race([
            loadImage(loadTarget),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Image timeout')), timeoutMs))
        ]);
        if (img) {
            if (imageCache.size > 100) {
                const firstKey = imageCache.keys().next().value;
                imageCache.delete(firstKey);
            }
            imageCache.set(urlOrPath, img);
        }
        return img;
    } catch (e) {
        return null;
    }
}

function getCachedBanner(key: any) {
    if (bannerCache.has(key)) return bannerCache.get(key);
    return null;
}

function setCachedBanner(key: any, buffer: any) {
    if (bannerCache.size > 150) {
        const firstKey = bannerCache.keys().next().value;
        bannerCache.delete(firstKey);
    }
    bannerCache.set(key, buffer);
}

/**
 * Önbellekte varsa anında döndürür; yoksa tek bir üretim başlatır.
 * Aynı banner için eşzamanlı istekler aynı Promise'i bekler (CPU israfı yok).
 */
async function cacheOrGenerateBanner(key: any, generator: any) {
    const cached = getCachedBanner(key);
    if (cached) return cached;

    if (pendingBanners.has(key)) return pendingBanners.get(key);

    const promise = (async () => {
        const buffer = await generator();
        setCachedBanner(key, buffer);
        return buffer;
    })();

    pendingBanners.set(key, promise);
    try {
        return await promise;
    } finally {
        pendingBanners.delete(key);
    }
}

function hashBannerKey(input: any) {
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
}

/**
 * Şarkı kapağından (thumbnail) baskın renk temasını çıkarır
 */
async function extractThemeFromCover(thumbnailUrl: any) {
    if (!thumbnailUrl || typeof thumbnailUrl !== 'string') {
        return DEFAULT_THEMES[0];
    }

    if (themeCache.has(thumbnailUrl)) {
        return themeCache.get(thumbnailUrl);
    }

    try {
        const img = await safeLoadImage(thumbnailUrl);
        if (!img) return DEFAULT_THEMES[0];
        const sampleCanvas = createCanvas(32, 32);
        const sCtx = sampleCanvas.getContext('2d');
        sCtx.drawImage(img, 0, 0, 32, 32);

        const imgData = sCtx.getImageData(0, 0, 32, 32).data;
        let rTotal = 0, gTotal = 0, bTotal = 0, count = 0;

        for (let i = 0; i < imgData.length; i += 4) {
            const r = imgData[i];
            const g = imgData[i + 1];
            const b = imgData[i + 2];
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const brightness = (r + g + b) / 3;

            if (brightness > 25 && brightness < 230 && (max - min) > 15) {
                rTotal += r;
                gTotal += g;
                bTotal += b;
                count++;
            }
        }

        if (count === 0) {
            for (let i = 0; i < imgData.length; i += 4) {
                rTotal += imgData[i];
                gTotal += imgData[i + 1];
                bTotal += imgData[i + 2];
                count++;
            }
        }

        const r = Math.round(rTotal / (count || 1));
        const g = Math.round(gTotal / (count || 1));
        const b = Math.round(bTotal / (count || 1));

        const theme = {
            r, g, b,
            bgStart: `rgb(${Math.round(r * 0.15)}, ${Math.round(g * 0.15)}, ${Math.round(b * 0.15)})`,
            bgMid1: `rgb(${Math.round(r * 0.35)}, ${Math.round(g * 0.35)}, ${Math.round(b * 0.35)})`,
            bgEnd: `rgb(${Math.round(r * 0.08)}, ${Math.round(g * 0.08)}, ${Math.round(b * 0.08)})`,
            glow1: `rgba(${r}, ${g}, ${b}, 0.50)`,
            glow2: `rgba(${Math.min(255, r + 45)}, ${Math.min(255, g + 45)}, ${Math.min(255, b + 45)}, 0.30)`
        };

        themeCache.set(thumbnailUrl, theme);
        return theme;
    } catch (e) {
        return DEFAULT_THEMES[0];
    }
}

/**
 * Süre metnini (örn: "2:35", "1:05:20") milisaniyeye çevirir
 */
function parseDurationMs(durationStr: any, fallbackMs = 0) {
    if (typeof durationStr === 'number' && durationStr > 0) return durationStr;
    if (typeof fallbackMs === 'number' && fallbackMs > 0) return fallbackMs;
    if (typeof durationStr === 'string') {
        const parts = durationStr.split(':').map(Number);
        if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
            return (parts[0] * 60 + parts[1]) * 1000;
        } else if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
            return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
        }
    }
    return 180000;
}

/**
 * Milisaniyeyi "m:ss" veya "h:mm:ss" formatına çevirir
 */
function formatMsToTime(ms: any) {
    if (typeof ms !== 'number' || isNaN(ms) || ms < 0) return '0:00';
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const formattedSeconds = seconds < 10 ? `0${seconds}` : `${seconds}`;

    if (hours > 0) {
        const formattedMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
        return `${hours}:${formattedMinutes}:${formattedSeconds}`;
    }
    return `${minutes}:${formattedSeconds}`;
}

/**
 * Akıllı Otomatik Senkronizasyon Ofseti Hesaplayıcı
 * 
 * LRCLIB stüdyo kaydı süresi ile YouTube video süresi arasındaki farkı analiz ederek
 * her şarkıya özel milisaniye hassasiyetinde otomatik ofset üretir.
 * 
 * @param {number} videoDurationMs - YouTube videosunun süresi (ms)
 * @param {number} lrcDurationSec - LRCLIB stüdyo kaydının süresi (saniye, 0 ise bilinmiyor)
 * @param {Array}  parsedLines     - Ayrıştırılmış LRC satırları
 * @returns {number} Otomatik ofset (ms, negatif = sözleri geciktir, pozitif = sözleri ilerlet)
 */
function calculateAutoSyncOffset(videoDurationMs: any, lrcDurationSec: any, parsedLines: any[] = []) {
    // Spotify Standardı: +750ms görsel okuma ve vokal öncülük payı
    // Şarkı sözünün vokalden hemen önce ekrana akmasını sağlar, böylece sözler asla arkada kalmaz.
    const baseLeadMs = 750;

    if (!lrcDurationSec || lrcDurationSec < 30 || !videoDurationMs || videoDurationMs < 30000) {
        return baseLeadMs;
    }

    const videoDurationSec = videoDurationMs / 1000;
    const diffSec = videoDurationSec - lrcDurationSec;

    // Fark 3 saniyeden azsa: Stüdyo kaydı ile tam eşleşmedir
    if (Math.abs(diffSec) <= 3) {
        return baseLeadMs;
    }

    // Video stüdyo kaydından uzunsa:
    // Müzik kliplerindeki süre fazlalığı (örn. 26s, 44s) video başındaki diyalog/kurgu intro sahnesidir
    if (diffSec > 3) {
        const outroSlack = Math.min(2.0, diffSec * 0.08); // 1-2 saniye jenerik/logo payı
        const introSkitSec = diffSec - outroSlack;
        const introEstimateMs = Math.round(introSkitSec * 1000);
        return baseLeadMs - introEstimateMs;
    }

    return baseLeadMs;
}

/**
 * LRC formatındaki senkronize şarkı sözlerini milisaniye bazlı hassas şekilde ayrıştırır
 * Destekler: [mm:ss.xx], [mm:ss.xxx], [mm:ss], çoklu zaman etiketleri [00:10.00][00:20.00] ve metadata temizleme.
 */
function parseLrc(lrcContent: any) {
    if (!lrcContent || typeof lrcContent !== 'string') return [];
    const rawLines = lrcContent.split('\n');
    const result = [];

    // [offset:+/-ms] etiketini kontrol et
    let globalOffsetMs = 0;
    for (const raw of rawLines) {
        const offsetMatch = raw.match(/\[offset:\s*([+-]?\d+)\s*\]/i);
        if (offsetMatch) {
            globalOffsetMs = parseInt(offsetMatch[1], 10) || 0;
            break;
        }
    }

    for (const rawLine of rawLines) {
        const line = rawLine.trim();
        if (!line) continue;

        // Metadata etiketlerini atla ([ar:...], [ti:...], [al:...], [by:...], [length:...])
        if (/^\[(ar|ti|al|by|offset|length|re|ve):/i.test(line)) {
            continue;
        }

        // Çoklu zaman damgası eşleşmesi: [01:23.45][02:34.56] Şarkı sözü...
        const timeRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{2,3}))?\]/g;
        const timeMatches = [...line.matchAll(timeRegex)];

        if (timeMatches.length > 0) {
            // Zaman damgalarını çıkarıp geriye kalan metni al
            const text = line.replace(timeRegex, '').trim();
            const isPlaceholder = /^[\s♪🎵♩♫♬\.\-—_…\(\)\[\]]+$/i.test(text) || /^\((?:instrumental|intro|music|melodi|solo)\)$/i.test(text);
            if (text.length > 0 && text !== '//' && !isPlaceholder) {
                for (const match of timeMatches) {
                    const min = parseInt(match[1], 10);
                    const sec = parseInt(match[2], 10);
                    let ms = 0;
                    if (match[3]) {
                        const msRaw = match[3].padEnd(3, '0').slice(0, 3);
                        ms = parseInt(msRaw, 10);
                    }
                    const totalMs = Math.max(0, ((min * 60 + sec) * 1000 + ms) + globalOffsetMs);
                    result.push({ timeMs: totalMs, text });
                }
            }
        }
    }

    // Zaman sırasına göre diz
    result.sort((a, b) => a.timeMs - b.timeMs);

    // Yinelenen zaman damgalarını temizle
    const unique = [];
    for (const item of result) {
        if (unique.length === 0 || unique[unique.length - 1].timeMs !== item.timeMs || unique[unique.length - 1].text !== item.text) {
            unique.push(item);
        }
    }

    // Akıllı Intro Etiketi & Fısıltı Ayrıştırması:
    // Eğer ilk satır 0-10s arasındaysa ve 2. satırla arasında 6+ saniye enstrümantal solo/boşluk varsa
    // ve ilk satır parantez içindeyse veya kısa bir intro etiketi/fısıltısıysa (örn: "(manifest)", "(yeah)")
    // İlk kıtayı 2. satır olarak belirle ki enstrümantal intro ekranı erken kapanmasın.
    if (unique.length >= 2) {
        const first = unique[0];
        const second = unique[1];
        const isParenthesized = /^\([^\)]+\)$/.test(first.text.trim()) || /^\[[^\]]+\]$/.test(first.text.trim());
        const isShortTag = first.text.trim().split(/\s+/).length <= 2;
        const isBigGap = (second.timeMs - first.timeMs) >= 6000;

        if (first.timeMs < 10000 && isBigGap && (isParenthesized || isShortTag)) {
            return unique.slice(1);
        }
    }

    return unique;
}

/**
 * Senkronize olmayan düz metin sözleri, hece ve kelime ağırlıklı akıllı zamanlama ile böler
 */
function createEstimatedLrc(plainLyrics: any, totalDurationMs = 180000) {
    if (!plainLyrics || typeof plainLyrics !== 'string') return [];

    const stanzas = plainLyrics.split(/\n\s*\n/).map(s => s.trim()).filter(s => s.length > 0);
    if (stanzas.length === 0) return [];

    const countSyllables = (text: any) => {
        const matches = text.match(/[aeıioöuüAEIİOÖUÜyY]/g);
        return matches ? Math.max(1, matches.length) : Math.max(1, Math.ceil(text.length / 3));
    };

    const parsedStanzas = [];
    let isIntroExplicit = false;

    for (const stanza of stanzas) {
        const rawLines = stanza.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        const cleanLines = [];
        let isChorus = false;

        for (const line of rawLines) {
            if (line.startsWith('[') && line.endsWith(']')) {
                const tag = line.toLowerCase();
                if (tag.includes('intro') || tag.includes('giris') || tag.includes('giriş')) isIntroExplicit = true;
                if (tag.includes('chorus') || tag.includes('nakarat')) isChorus = true;
                continue;
            }
            cleanLines.push({ text: line, isChorus });
        }
        if (cleanLines.length > 0) {
            parsedStanzas.push(cleanLines);
        }
    }

    if (parsedStanzas.length === 0) return [];

    const introDuration = isIntroExplicit
        ? Math.min(28000, Math.max(15000, totalDurationMs * 0.10))
        : Math.min(22000, Math.max(12000, totalDurationMs * 0.08));
    const outroDuration = Math.min(20000, Math.max(10000, totalDurationMs * 0.07));
    const stanzaPauseMs = 2200;
    const totalStanzaPauses = Math.max(0, parsedStanzas.length - 1) * stanzaPauseMs;

    const usableSingingTime = Math.max(15000, totalDurationMs - introDuration - outroDuration - totalStanzaPauses);

    let allLinesWithWeights = [];
    for (const stanza of parsedStanzas) {
        for (const item of stanza) {
            const syllables = countSyllables(item.text);
            const words = item.text.split(/\s+/).length;
            const tempoMultiplier = item.isChorus ? 1.25 : 1.0;
            const weight = ((syllables * 0.70) + (words * 0.30)) * tempoMultiplier;
            allLinesWithWeights.push({
                text: item.text,
                weight: Math.max(1.5, weight),
                isStanzaEnd: false
            });
        }
        if (allLinesWithWeights.length > 0) {
            allLinesWithWeights[allLinesWithWeights.length - 1].isStanzaEnd = true;
        }
    }

    const totalWeight = allLinesWithWeights.reduce((a, b) => a + b.weight, 0) || 1;

    let currentTimestamp = introDuration;
    const result = [];

    for (const item of allLinesWithWeights) {
        result.push({
            timeMs: Math.round(currentTimestamp),
            text: item.text
        });
        const lineDuration = (item.weight / totalWeight) * usableSingingTime;
        currentTimestamp += lineDuration;
        if (item.isStanzaEnd) {
            currentTimestamp += stanzaPauseMs;
        }
    }

    return result;
}

/**
 * Canlı Discord Embed açıklamasını daima 4 eşit ve sabit satır olarak biçimlendirir (Boyut atlaması yapmaz)
 * @param {Array} parsedLines - Ayrıştırılmış LRC satırları
 * @param {number} currentMs - Geçerli çalma süresi (ms)
 * @param {number} totalMs - Toplam şarkı süresi (ms)
 * @param {number} [offsetMs=0] - Senkronizasyon ofseti (ms). calculateAutoSyncOffset ile hesaplanmalı.
 * @param {boolean} [isPaused=false] - Şarkının duraklatılıp duraklatılmadığı
 */
function formatLiveLyricsEmbed(parsedLines: any, currentMs: any, totalMs: any, offsetMs = 0, isPaused = false) {
    if (!parsedLines || parsedLines.length === 0) {
        return '*(Sözler yükleniyor veya bulunamadı)*';
    }

    const effectiveMs = Math.max(0, currentMs + offsetMs);

    // O anki aktif satırı ikili arama / hassas indeks ile bul
    let activeIdx = -1;
    for (let i = 0; i < parsedLines.length; i++) {
        if (effectiveMs >= parsedLines[i].timeMs) {
            activeIdx = i;
        } else {
            break;
        }
    }

    const isIntro = (activeIdx === -1);
    if (activeIdx === -1) activeIdx = 0;

    // Gerçek Enstrümantal Solo/Melodi Tespiti:
    // Sadece gerçekten uzun (12+ saniye) solo, melodi veya köprü aralarında devreye girer.
    // Normal slow şarkılardaki 4-7 saniyelik satır geçişlerinde sözler sabit ve akıcı kalır.
    const curLine = parsedLines[activeIdx];
    const nextLine = parsedLines[activeIdx + 1];
    const gap = nextLine ? (nextLine.timeMs - curLine.timeMs) : 0;
    const isBreak = (!isIntro && nextLine && (gap >= 12000) && (effectiveMs > curLine.timeMs + 4500) && (effectiveMs < nextLine.timeMs));

    let l1 = '', l2 = '', l3 = '', l4 = '';

    if (isIntro) {
        l1 = '🎵 *(Şarkı Başlıyor)*';
        l2 = '🎵 ılı.lıllılı. *(Enstrümantal Giriş)* ılı.lıllılı.';
        l3 = parsedLines[0]?.text ? `⏳ ${parsedLines[0].text}` : '🎵 *(Enstrümantal)*';
        l4 = parsedLines[1]?.text ? parsedLines[1].text : '🎵 *(Bitiş)*';
    } else if (isBreak) {
        l1 = curLine.text;
        l2 = '🎵 ılı.lıllılı. *(Enstrümantal / Melodi)* ılı.lıllılı.';
        l3 = `⏳ ${nextLine.text}`;
        l4 = parsedLines[activeIdx + 2]?.text ? parsedLines[activeIdx + 2].text : '🎵 *(Bitiş)*';
    } else {
        l1 = activeIdx === 0 ? '🎵 *(Giriş)*' : parsedLines[activeIdx - 1].text;
        l2 = curLine.text;
        l3 = nextLine?.text ? nextLine.text : '🎵 *(Enstrümantal / Bitiş)*';
        l4 = parsedLines[activeIdx + 2]?.text ? parsedLines[activeIdx + 2].text : '🎵 *(Bitiş)*';
    }

    // Spotify İlerleme Çubuğu ve Süre
    const ratio = totalMs > 0 ? Math.min(1.0, Math.max(0.0, currentMs / totalMs)) : 0;
    const barLength = 14;
    const progressIndex = Math.round(ratio * barLength);
    const pin = '⚪';
    const bar = '━'.repeat(Math.max(0, progressIndex)) + pin + '─'.repeat(Math.max(0, barLength - progressIndex));

    const curSec = Math.floor(currentMs / 1000);
    const curTime = `${Math.floor(curSec / 60)}:${String(curSec % 60).padStart(2, '0')}`;
    const totSec = Math.floor(totalMs / 1000);
    const totTime = `${Math.floor(totSec / 60)}:${String(totSec % 60).padStart(2, '0')}`;

    return `${l1}\n${l2}\n${l3}\n${l4}\n\n${isPaused ? '⏸️ ' : ''}\`${curTime}\` ${bar} \`${totTime}\`${isPaused ? ' *(Duraklatıldı)*' : ''}`;
}

/**
 * Premium Sinematik Lyrics Banner GIF — NexusMusic Studio
 * Apple Music + Spotify Canvas ilham: Dalga formu visualizer, cam-morph paneller, parçacık efektleri
 */
async function generateLyricsBannerGif(title: any, artist: any, thumbnailUrl: any = null) {
    const WIDTH = 720;
    const HEIGHT = 180;
    const NUM_FRAMES = 8;

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const encoder = new GIFEncoder(WIDTH, HEIGHT, 'octree', true);
    encoder.setDelay(95); // 8 karede akıcı döngü
    encoder.setRepeat(0);
    encoder.start();

    let coverImg = null;
    if (thumbnailUrl && typeof thumbnailUrl === 'string' && thumbnailUrl.startsWith('http')) {
        try {
            coverImg = await safeLoadImage(thumbnailUrl);
        } catch (e) { }
    }

    const theme = await extractThemeFromCover(thumbnailUrl);
    const r = theme.r || 255;
    const g = theme.g || 120;
    const b = theme.b || 20;

    // Dalga formu verileri (12 karelik sinüzoidal döngü)
    const waveSegments = 48;

    // Parçacık konumları (sabit, her karede hareket eder)
    const particles = [];
    for (let p = 0; p < 12; p++) {
        particles.push({
            x: Math.random() * WIDTH,
            y: Math.random() * HEIGHT,
            size: 1.2 + Math.random() * 2.5,
            speed: 0.3 + Math.random() * 0.8,
            opacity: 0.15 + Math.random() * 0.35
        });
    }

    for (let f = 0; f < NUM_FRAMES; f++) {
        if (f > 0 && f % 2 === 0) {
            await new Promise(resolve => setImmediate(resolve));
        }

        const t = f / NUM_FRAMES;
        const phase = Math.sin(t * Math.PI * 2);
        const phase2 = Math.cos(t * Math.PI * 2);

        // ═══ 1. SİNEMATİK ARKA PLAN — Derin Gradyan + Gürültü Dokusu ═══
        const bgGrad = ctx.createLinearGradient(0, 0, WIDTH * 0.3, HEIGHT);
        bgGrad.addColorStop(0.0, `rgb(${Math.round(r * 0.10)}, ${Math.round(g * 0.08)}, ${Math.round(b * 0.12)})`);
        bgGrad.addColorStop(0.4, `rgb(${Math.round(r * 0.06)}, ${Math.round(g * 0.05)}, ${Math.round(b * 0.07)})`);
        bgGrad.addColorStop(1.0, `rgb(${Math.round(r * 0.03)}, ${Math.round(g * 0.02)}, ${Math.round(b * 0.04)})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Sağ üst köşeden yumuşak ambiyans ışığı
        const ambient = ctx.createRadialGradient(WIDTH * 0.75, HEIGHT * 0.2, 5, WIDTH * 0.75, HEIGHT * 0.2, WIDTH * 0.5);
        ambient.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${0.12 + phase * 0.06})`);
        ambient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${0.04 + phase * 0.02})`);
        ambient.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = ambient;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // ═══ 2. YÜZER PARÇACIKLAR (Bokeh / Toz Efekti) ═══
        for (const p of particles) {
            const px = (p.x + f * p.speed * 12) % WIDTH;
            const py = p.y + Math.sin(t * Math.PI * 2 + p.x) * 4;
            const po = p.opacity * (0.6 + phase2 * 0.4);
            ctx.beginPath();
            ctx.arc(px, py, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${Math.min(255, r + 80)}, ${Math.min(255, g + 80)}, ${Math.min(255, b + 80)}, ${po})`;
            ctx.fill();
        }

        // ═══ 3. ŞARKI KAPAĞI — Yuvarlatılmış Kare + Neon Gölge ═══
        const coverX = 24;
        const coverY = 22;
        const coverSize = 136;
        const coverRadius = 18;

        if (coverImg) {
            // Neon gölge efekti (kapağın arkasında)
            ctx.save();
            ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${0.50 + phase * 0.15})`;
            ctx.shadowBlur = 28;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 4;
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.3)`;
            ctx.fill();
            ctx.restore();

            // Kapağı yuvarlatılmış karede çiz
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
            ctx.clip();
            ctx.drawImage(coverImg, coverX, coverY, coverSize, coverSize);
            ctx.restore();

            // İnce parlak kenarlık
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 + phase * 0.08})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }

        // ═══ 4. GLASSMORPHIC BİLGİ PANELİ ═══
        const panelX = coverImg ? 182 : 32;
        const panelY = 22;
        const panelW = coverImg ? WIDTH - panelX - 22 : WIDTH - 54;
        const panelH = 136;
        const panelR = 14;

        // Cam efekti arka plan
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(panelX, panelY, panelW, panelH, panelR);
        ctx.fillStyle = `rgba(255, 255, 255, 0.04)`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, 0.08)`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        // ═══ 5. ŞARKI ADI + SANATÇI ═══
        const textX = panelX + 18;

        // Şarkı adı — kalın, büyük, hafif glow
        ctx.save();
        ctx.font = 'bold 22px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = `rgba(255, 255, 255, 0.25)`;
        ctx.shadowBlur = 6;

        let renderTitle = title;
        const maxTitleW = panelW - 36;
        while (ctx.measureText(renderTitle).width > maxTitleW && renderTitle.length > 5) {
            renderTitle = renderTitle.substring(0, renderTitle.length - 4) + '...';
        }
        ctx.fillText(renderTitle, textX, panelY + 34);
        ctx.restore();

        // Sanatçı adı — ince, soluk
        ctx.font = '500 15px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = `rgba(${Math.min(255, r + 60)}, ${Math.min(255, g + 60)}, ${Math.min(255, b + 60)}, 0.75)`;
        ctx.fillText(artist, textX, panelY + 58);

        // ═══ 6. DALGA FORMU VİSUALİZER (Waveform) ═══
        const waveY = panelY + 90;
        const waveW = panelW - 36;
        const waveH = 28;
        const waveStartX = textX;

        ctx.save();
        ctx.beginPath();

        // Üst dalga
        for (let s = 0; s <= waveSegments; s++) {
            const sx = waveStartX + (s / waveSegments) * waveW;
            const noise1 = Math.sin(s * 0.4 + t * Math.PI * 2) * 0.6;
            const noise2 = Math.sin(s * 0.7 - t * Math.PI * 3) * 0.4;
            const noise3 = Math.cos(s * 0.2 + t * Math.PI * 4) * 0.3;
            const amplitude = (noise1 + noise2 + noise3) * (waveH * 0.35);
            const sy = waveY - Math.abs(amplitude);

            if (s === 0) ctx.moveTo(sx, waveY);
            else ctx.lineTo(sx, sy);
        }

        // Alt dalga (ayna)
        for (let s = waveSegments; s >= 0; s--) {
            const sx = waveStartX + (s / waveSegments) * waveW;
            const noise1 = Math.sin(s * 0.4 + t * Math.PI * 2) * 0.6;
            const noise2 = Math.sin(s * 0.7 - t * Math.PI * 3) * 0.4;
            const noise3 = Math.cos(s * 0.2 + t * Math.PI * 4) * 0.3;
            const amplitude = (noise1 + noise2 + noise3) * (waveH * 0.25);
            const sy = waveY + Math.abs(amplitude);
            ctx.lineTo(sx, sy);
        }

        ctx.closePath();

        // Dalga gradyanı — tema renginden Spotify yeşiline
        const waveGrad = ctx.createLinearGradient(waveStartX, waveY - waveH, waveStartX + waveW, waveY + waveH);
        waveGrad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${0.70 + phase * 0.15})`);
        waveGrad.addColorStop(0.5, `rgba(30, 215, 96, ${0.55 + phase2 * 0.15})`);
        waveGrad.addColorStop(1.0, `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 40)}, ${0.50 + phase * 0.10})`);
        ctx.fillStyle = waveGrad;
        ctx.fill();

        // Dalga üst çizgisi — parlak çerçeve
        ctx.beginPath();
        for (let s = 0; s <= waveSegments; s++) {
            const sx = waveStartX + (s / waveSegments) * waveW;
            const noise1 = Math.sin(s * 0.4 + t * Math.PI * 2) * 0.6;
            const noise2 = Math.sin(s * 0.7 - t * Math.PI * 3) * 0.4;
            const noise3 = Math.cos(s * 0.2 + t * Math.PI * 4) * 0.3;
            const amplitude = (noise1 + noise2 + noise3) * (waveH * 0.35);
            const sy = waveY - Math.abs(amplitude);
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 + phase * 0.15})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // ═══ 7. CANLI ROZET — Nabız Noktası ═══
        const badgeX = textX;
        const badgeY = panelY + 72;

        // Nabız halka animasyonu
        const pulseRadius = 4 + Math.abs(phase) * 2;
        ctx.beginPath();
        ctx.arc(badgeX + 5, badgeY, pulseRadius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(30, 215, 96, ${0.15 + Math.abs(phase) * 0.10})`;
        ctx.fill();

        // Merkez nokta
        ctx.beginPath();
        ctx.arc(badgeX + 5, badgeY, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#1ED760';
        ctx.fill();

        ctx.font = 'bold 11px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(30, 215, 96, 0.90)';
        ctx.fillText('LIVE', badgeX + 14, badgeY + 4);

        // Ayırıcı nokta
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.arc(badgeX + 48, badgeY, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '500 11px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillText('NexusMusic', badgeX + 55, badgeY + 4);

        // ═══ 8. ALT ÇİZGİ AKSAN ═══
        const accentGrad = ctx.createLinearGradient(0, HEIGHT - 2, WIDTH, HEIGHT - 2);
        accentGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        accentGrad.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, ${0.35 + phase * 0.15})`);
        accentGrad.addColorStop(0.5, `rgba(30, 215, 96, ${0.50 + phase2 * 0.15})`);
        accentGrad.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, ${0.35 + phase * 0.15})`);
        accentGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = accentGrad;
        ctx.fillRect(0, HEIGHT - 2.5, WIDTH, 2.5);

        encoder.addFrame(ctx);
    }

    encoder.finish();
    return encoder.out.getData();
}

/**
 * Lyrics banner GIF'ini Discord AttachmentBuilder olarak döndürür
 */
async function createLyricsBannerAttachment(title: any, artist: any, thumbnailUrl: any = null) {
    const cacheKey = `lyrics_${title}_${artist}_${thumbnailUrl || ''}`;
    const buffer = await cacheOrGenerateBanner(cacheKey, () =>
        generateLyricsBannerGif(title, artist, thumbnailUrl)
    );
    return new AttachmentBuilder(buffer, { name: 'lyrics_banner.gif' });
}

/**
 * Hızlı İleri/Geri, Başa Al ve Duraklat/Devam Et buton satırı oluşturur
 */
function createSeekButtons(isPaused: any) {
    const { ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');

    const startBtn = new ButtonBuilder()
        .setCustomId('btn_seek_start')
        .setLabel('Başa Al')
        .setEmoji(EMOJIS.PREV)
        .setStyle(ButtonStyle.Secondary);

    const rewindBtn = new ButtonBuilder()
        .setCustomId('btn_seek_rewind_15')
        .setLabel('10s Geri')
        .setEmoji(EMOJIS.REWIND)
        .setStyle(ButtonStyle.Secondary);

    const pauseResumeBtn = new ButtonBuilder()
        .setCustomId('btn_seek_pause_resume')
        .setLabel(isPaused ? 'Devam Et' : 'Duraklat')
        .setEmoji(isPaused ? EMOJIS.PLAY : EMOJIS.PAUSE)
        .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Secondary);

    const forwardBtn = new ButtonBuilder()
        .setCustomId('btn_seek_forward_15')
        .setLabel('10s İleri')
        .setEmoji(EMOJIS.FORWARD)
        .setStyle(ButtonStyle.Secondary);

    return new ActionRowBuilder().addComponents(startBtn, rewindBtn, pauseResumeBtn, forwardBtn);
}

/**
 * Premium Playlist Banner GIF — NexusMusic Studio
 * Üstte: Büyük playlist kapağı, başlık, Playlist rozeti, Oluşturulma tarihi, Şarkı sayısı ve Toplam Süre
 * Altta: İlk 5 şarkının sıralı listesi, klip kapakları, sanatçıları ve süreleri
 */
async function generatePlaylistBannerGif(playlistName: any, songCountOrTracks: any, thumbnailUrl: any = null, extraInfo : any = {}) {
    const WIDTH = 680;
    const HEIGHT = 580;
    // 4 kare aynı görsel akıcılığı verirken kodlamayı ~%25 hızlandırır.
    const NUM_FRAMES = 4;

    const isOverview = !!extraInfo.isOverview;
    const tracks = Array.isArray(songCountOrTracks) ? songCountOrTracks : [];
    const songCount = Array.isArray(songCountOrTracks) ? songCountOrTracks.length : (typeof songCountOrTracks === 'number' ? songCountOrTracks : 0);

    // Toplam çalma süresini hesapla
    let calculatedTotalMs = (typeof extraInfo.totalDurationMs === 'number' && extraInfo.totalDurationMs > 0) ? extraInfo.totalDurationMs : 0;
    if (calculatedTotalMs === 0 && tracks.length > 0) {
        tracks.forEach(t => {
            calculatedTotalMs += parseDurationMs(t.duration, t.durationMs || 0);
        });
    }

    let totalDurationText = extraInfo.totalDurationText;
    if (!totalDurationText) {
        if (calculatedTotalMs >= 3600000) {
            const h = Math.floor(calculatedTotalMs / 3600000);
            const m = Math.floor((calculatedTotalMs % 3600000) / 60000);
            totalDurationText = `${h} sa ${m} dk`;
        } else if (calculatedTotalMs > 0) {
            const m = Math.floor(calculatedTotalMs / 60000);
            const s = Math.floor((calculatedTotalMs % 60000) / 1000);
            totalDurationText = `${m} dk ${s} sn`;
        } else {
            totalDurationText = `${songCount} Parça`;
        }
    }

    // Oluşturulma tarihini formatla
    const rawCreatedAt = extraInfo.createdAt || tracks[0]?.created_at || null;
    let formattedDate = null;
    if (rawCreatedAt) {
        const cDate = new Date(typeof rawCreatedAt === 'number' ? rawCreatedAt : rawCreatedAt);
        if (!isNaN(cDate.getTime())) {
            const day = String(cDate.getDate()).padStart(2, '0');
            const month = String(cDate.getMonth() + 1).padStart(2, '0');
            const year = cDate.getFullYear();
            formattedDate = `${day}.${month}.${year}`;
        }
    }
    if (!formattedDate) {
        const now = new Date();
        formattedDate = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
    }

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const encoder = new GIFEncoder(WIDTH, HEIGHT, 'octree', true);
    encoder.setDelay(175); // 4 karede de akıcı görünen döngü
    encoder.setRepeat(0);
    encoder.start();

    // Ana playlist kapağı
    const mainThumb = thumbnailUrl || tracks[0]?.thumbnail || (isOverview && Array.isArray(extraInfo.playlists) && extraInfo.playlists[0]?.sample_thumb) || null;
    let coverImg = null;
    if (mainThumb && typeof mainThumb === 'string') {
        try {
            coverImg = await safeLoadImage(mainThumb, 800);
        } catch (e) { }
    }

    // Genel Bakış ise: Kayıtlı playlistlerin kapaklarını çek
    const overviewPlaylists = (isOverview && Array.isArray(extraInfo.playlists)) ? extraInfo.playlists.slice(0, 5) : [];
    // Genel bakışta 5 sıra gösterilir; tekil playlistte ilk 4 şarkı kapağı yeterli.
    const overviewImages = await Promise.all(
        overviewPlaylists.map(async (p: any) => {
            if (p.sample_thumb && typeof p.sample_thumb === 'string') {
                try {
                    return await safeLoadImage(p.sample_thumb, 800);
                } catch (e) {
                    return null;
                }
            }
            return null;
        })
    );

    // Tekil Playlist ise: İlk 5 şarkının klip kapaklarını yükle
    const songsToRender = isOverview ? [] : tracks.slice(0, 5);
    const trackImages = await Promise.all(
        songsToRender.map(async (t) => {
            if (t.thumbnail && typeof t.thumbnail === 'string') {
                try {
                    return await safeLoadImage(t.thumbnail, 800);
                } catch (e) {
                    return null;
                }
            }
            return null;
        })
    );

    const theme = await extractThemeFromCover(mainThumb);
    const r = theme.r || 160;
    const g = theme.g || 85;
    const b = theme.b || 10;

    // Mini ekolayzır barları için seedler
    const miniEqSeeds = [
        { speed: 1.2, phase: 0.1 },
        { speed: 1.8, phase: 1.5 },
        { speed: 1.4, phase: 3.2 },
        { speed: 2.0, phase: 4.8 }
    ];

    // Ambient yüzen parçacıklar
    const particles = [];
    for (let i = 0; i < 12; i++) {
        particles.push({
            x: Math.random() * WIDTH,
            y: Math.random() * HEIGHT,
            size: 1 + Math.random() * 2,
            speed: 0.3 + Math.random() * 0.6,
            opacity: 0.08 + Math.random() * 0.20
        });
    }

    for (let f = 0; f < NUM_FRAMES; f++) {
        if (f > 0 && f % 2 === 0) {
            await new Promise(resolve => setImmediate(resolve));
        }

        const t = f / NUM_FRAMES;
        const phase = Math.sin(t * Math.PI * 2);
        const phase2 = Math.cos(t * Math.PI * 2);

        // ═══ 1. YUMUŞAK & KESİNTİSİZ AMBİYANS ARKA PLANI (SİYAH YERLER SOFTLAŞTIRILDI) ═══
        const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
        bgGrad.addColorStop(0.0, `rgb(${Math.min(255, Math.round(r * 0.52 + 25))}, ${Math.min(255, Math.round(g * 0.44 + 20))}, ${Math.min(255, Math.round(b * 0.48 + 22))})`);
        bgGrad.addColorStop(0.35, `rgb(${Math.round(r * 0.36 + 20)}, ${Math.round(g * 0.29 + 16)}, ${Math.round(b * 0.32 + 18)})`);
        bgGrad.addColorStop(0.70, `rgb(${Math.round(r * 0.24 + 18)}, ${Math.round(g * 0.19 + 15)}, ${Math.round(b * 0.22 + 16)})`);
        bgGrad.addColorStop(1.0, `rgb(${Math.round(r * 0.17 + 18)}, ${Math.round(g * 0.14 + 15)}, ${Math.round(b * 0.16 + 16)})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Sol üst köşe yumuşak ışık halesi (Ambient Radial Glow)
        const ambientGlow = ctx.createRadialGradient(110, 110, 10, 110, 110, 280);
        ambientGlow.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${0.28 + phase * 0.06})`);
        ambientGlow.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${0.09 + phase * 0.02})`);
        ambientGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = ambientGlow;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // ═══ 2. YÜZEN PARÇACIKLAR ═══
        for (const p of particles) {
            const px = (p.x + f * p.speed * 8) % WIDTH;
            const py = p.y + Math.sin(t * Math.PI * 2 + p.x) * 3;
            ctx.beginPath();
            ctx.arc(px, py, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity * (0.5 + phase2 * 0.3)})`;
            ctx.fill();
        }

        // ═══ 3. BÜYÜK PLAYLIST KAPAĞI (SOL ÜST) ═══
        const coverX = 28;
        const coverY = 24;
        const coverSize = 140;

        if (coverImg) {
            ctx.save();
            ctx.shadowColor = `rgba(${Math.round(r * 0.5)}, ${Math.round(g * 0.5)}, ${Math.round(b * 0.5)}, 0.35)`;
            ctx.shadowBlur = 18;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 4;
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 12);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 12);
            ctx.clip();
            ctx.drawImage(coverImg, coverX, coverY, coverSize, coverSize);
            ctx.restore();

            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 12);
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 + phase * 0.08})`;
            ctx.lineWidth = 1.2;
            ctx.stroke();
        } else {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 12);
            const isLikedTheme = playlistName === 'Beğenilen Şarkılar' || extraInfo.isLikedSongs;
            const defCoverGrad = ctx.createLinearGradient(coverX, coverY, coverX + coverSize, coverY + coverSize);
            if (isLikedTheme) {
                defCoverGrad.addColorStop(0.0, '#450af5');
                defCoverGrad.addColorStop(1.0, '#8e8ee5');
            } else {
                defCoverGrad.addColorStop(0.0, '#FF8A00');
                defCoverGrad.addColorStop(1.0, '#E52E71');
            }
            ctx.fillStyle = defCoverGrad;
            ctx.fill();
            ctx.restore();

            if (isLikedTheme) {
                ctx.font = '36px "Segoe UI", Arial, sans-serif';
                ctx.fillStyle = '#FFFFFF';
                ctx.textAlign = 'center';
                ctx.fillText('💚', coverX + coverSize / 2, coverY + coverSize / 2 + 12);
            } else {
                ctx.font = 'bold 22px "Segoe UI", sans-serif';
                ctx.fillStyle = '#FFFFFF';
                ctx.textAlign = 'center';
                ctx.fillText('MUSIC', coverX + coverSize / 2, coverY + coverSize / 2 + 8);
            }
            ctx.textAlign = 'left';
        }

        // ═══ 4. SAĞ ÜST: BAŞLIK & METADATA BİLGİLERİ ═══
        const textStartX = 190;

        // Üst Kategori Rozeti (● PLAYLIST veya 💚 BEĞENİLENLER)
        const isLikedPl = playlistName === 'Beğenilen Şarkılar' || extraInfo.isLikedSongs;
        const plBadgeText = isLikedPl ? 'BEĞENİLEN ŞARKILAR' : 'PLAYLIST';
        ctx.font = 'bold 11px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        const plBadgeW = ctx.measureText(plBadgeText).width + 24;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(textStartX, 28, plBadgeW, 22, 11);
        ctx.fillStyle = `rgba(30, 215, 96, ${0.16 + Math.abs(phase) * 0.06})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 215, 96, 0.40)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Yeşil canlı nokta / Kalp
        ctx.beginPath();
        ctx.arc(textStartX + 9, 39, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#1ED760';
        ctx.fill();

        ctx.fillStyle = '#1ED760';
        ctx.fillText(plBadgeText, textStartX + 16, 43);
        ctx.restore();

        // Yanına Oluşturulma Tarihi Rozeti (17.08.2026)
        const dateBadgeText = formattedDate;
        ctx.font = '500 11px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        const dateBadgeW = ctx.measureText(dateBadgeText).width + 16;
        const dateBadgeX = textStartX + plBadgeW + 8;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(dateBadgeX, 28, dateBadgeW, 22, 11);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillText(dateBadgeText, dateBadgeX + 8, 43);
        ctx.restore();

        // Dinlenme İstatistiği Rozeti (🎧 85 Dk Dinlendi)
        if (extraInfo.totalListenText) {
            const listenBadgeText = extraInfo.totalListenText;
            ctx.font = 'bold 11px "Segoe UI", "SF Pro Display", Arial, sans-serif';
            const listenBadgeW = ctx.measureText(listenBadgeText).width + 16;
            const listenBadgeX = dateBadgeX + dateBadgeW + 8;

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(listenBadgeX, 28, listenBadgeW, 22, 11);
            ctx.fillStyle = 'rgba(29, 185, 84, 0.18)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(29, 185, 84, 0.45)';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = '#1ED760';
            ctx.fillText(listenBadgeText, listenBadgeX + 8, 43);
            ctx.restore();
        }

        // Playlist Başlığı
        ctx.save();
        ctx.font = 'bold 28px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 8;
        let renderPlTitle = playlistName;
        const maxTitleW = WIDTH - textStartX - 28;
        while (ctx.measureText(renderPlTitle).width > maxTitleW && renderPlTitle.length > 5) {
            renderPlTitle = renderPlTitle.substring(0, renderPlTitle.length - 4) + '...';
        }
        ctx.fillText(renderPlTitle, textStartX, 78);
        ctx.restore();

        // Alt Başlık (X Şarkı  •  Toplam Süre)
        ctx.save();
        ctx.font = '600 14.5px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
        ctx.fillText(`${songCount} Şarkı   ·   ${totalDurationText}`, textStartX, 108);
        ctx.restore();

        // Alt Bilgi Satırı
        ctx.font = '500 12.5px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.50)';
        ctx.fillText('Kişisel Müzik Koleksiyonu  •  NexusMusic Studio', textStartX, 134);

        // ═══ 5. ALT ŞARKI LİSTESİ PANELİ (FROSTED GLASS) ═══
        const listPanelY = 184;
        const listPanelH = HEIGHT - listPanelY - 14;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(14, listPanelY, WIDTH - 28, listPanelH, 14);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        const rowHeight = 70;

        if (isOverview && overviewPlaylists.length > 0) {
            // Genel Bakış Modu: Kayıtlı playlistleri listele (Artık boş şarkı uyarısı vermez!)
            for (let i = 0; i < overviewPlaylists.length; i++) {
                const pl = overviewPlaylists[i];
                const rowY = listPanelY + 10 + i * rowHeight;
                const plImg = overviewImages[i];

                if (i === 0) {
                    ctx.save();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
                    ctx.beginPath();
                    ctx.roundRect(22, rowY - 4, WIDTH - 44, 60, 10);
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.restore();
                }

                // Sıra Numarası (1, 2, 3...)
                ctx.save();
                ctx.font = 'bold 16px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = i === 0 ? '#1ED760' : 'rgba(255, 255, 255, 0.85)';
                ctx.fillText(String(i + 1), 36, rowY + 34);
                ctx.restore();

                let contentStartX = 66;

                // Mini Playlist Kapağı veya Klasör İkonu
                const thumbSize = 46;
                if (plImg) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect(contentStartX, rowY + 3, thumbSize, thumbSize, 8);
                    ctx.clip();
                    ctx.drawImage(plImg, contentStartX, rowY + 3, thumbSize, thumbSize);
                    ctx.restore();

                    ctx.beginPath();
                    ctx.roundRect(contentStartX, rowY + 3, thumbSize, thumbSize, 8);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
                    ctx.lineWidth = 1;
                    ctx.stroke();

                    contentStartX += thumbSize + 14;
                } else {
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect(contentStartX, rowY + 3, thumbSize, thumbSize, 8);
                    ctx.fillStyle = 'rgba(30, 215, 96, 0.12)';
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(30, 215, 96, 0.35)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.font = '20px "Segoe UI", Arial, sans-serif';
                    ctx.fillStyle = '#1ED760';
                    ctx.textAlign = 'center';
                    ctx.fillText('📁', contentStartX + thumbSize / 2, rowY + 31);
                    ctx.textAlign = 'left';
                    ctx.restore();

                    contentStartX += thumbSize + 14;
                }

                // Playlist Başlığı
                ctx.save();
                ctx.font = 'bold 16px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = '#FFFFFF';
                let plTitle = pl.playlist_name || 'İsimsiz Liste';
                const maxPlTitleW = WIDTH - contentStartX - 130;
                while (ctx.measureText(plTitle).width > maxPlTitleW && plTitle.length > 5) {
                    plTitle = plTitle.substring(0, plTitle.length - 4) + '...';
                }
                ctx.fillText(plTitle, contentStartX, rowY + 23);
                ctx.restore();

                // Playlist Şarkı Sayısı
                ctx.save();
                ctx.font = '500 13px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
                ctx.fillText(`🎵 ${pl.song_count} Şarkı Kayıtlı`, contentStartX, rowY + 43);
                ctx.restore();

                // Sağ Taraf Aksiyon Rozeti
                ctx.save();
                ctx.font = '600 12.5px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = '#1ED760';
                ctx.textAlign = 'right';
                ctx.fillText('Listeyi İncele ❯', WIDTH - 34, rowY + 34);
                ctx.textAlign = 'left';
                ctx.restore();
            }
        } else if (songsToRender.length === 0) {
            ctx.font = '500 15px "Segoe UI", sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.fillText(isOverview ? 'Kayıtlı oynatma listeniz bulunmuyor.' : 'Bu listede henüz şarkı bulunmuyor.', 42, listPanelY + 50);
        } else {
            for (let i = 0; i < songsToRender.length; i++) {
                const s = songsToRender[i];
                const rowY = listPanelY + 10 + i * rowHeight;
                const trackImg = trackImages[i];

                // 1. Şarkı için zarif aktif satır parlaması
                if (i === 0) {
                    ctx.save();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
                    ctx.beginPath();
                    ctx.roundRect(22, rowY - 4, WIDTH - 44, 60, 10);
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.restore();
                }

                // Sıra Numarası (1, 2, 3, 4, 5)
                ctx.save();
                ctx.font = 'bold 16px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = i === 0 ? '#FFAA00' : 'rgba(255, 255, 255, 0.85)';
                ctx.fillText(String(i + 1), 36, rowY + 34);
                ctx.restore();

                // 1. Şarkı için mini canlı ekolayzır dalgası
                let contentStartX = 66;
                if (i === 0) {
                    const eqMiniX = 50;
                    const eqMiniY = rowY + 34;
                    for (let bIdx = 0; bIdx < miniEqSeeds.length; bIdx++) {
                        const seed = miniEqSeeds[bIdx];
                        const barH = (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * seed.speed + seed.phase))) * 14;
                        ctx.fillStyle = '#1ED760';
                        ctx.beginPath();
                        ctx.roundRect(eqMiniX + bIdx * 3.5, eqMiniY - barH, 2.5, barH, 1);
                        ctx.fill();
                    }
                    contentStartX = 68;
                }

                // Mini Klip Kapağı (Varsa)
                const thumbSize = 46;
                if (trackImg) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect(contentStartX, rowY + 3, thumbSize, thumbSize, 8);
                    ctx.clip();
                    ctx.drawImage(trackImg, contentStartX, rowY + 3, thumbSize, thumbSize);
                    ctx.restore();

                    ctx.beginPath();
                    ctx.roundRect(contentStartX, rowY + 3, thumbSize, thumbSize, 8);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
                    ctx.lineWidth = 1;
                    ctx.stroke();

                    contentStartX += thumbSize + 14;
                }

                // Şarkı Başlığı
                ctx.save();
                ctx.font = 'bold 15px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = '#FFFFFF';
                let trackTitle = s.title || 'Bilinmeyen Şarkı';
                const maxTrackTitleW = WIDTH - contentStartX - 90;
                while (ctx.measureText(trackTitle).width > maxTrackTitleW && trackTitle.length > 5) {
                    trackTitle = trackTitle.substring(0, trackTitle.length - 4) + '...';
                }
                ctx.fillText(trackTitle, contentStartX, rowY + 23);
                ctx.restore();

                // Sanatçı
                ctx.save();
                ctx.font = '500 12.5px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
                let trackAuthor = s.author || 'Bilinmiyor';
                const maxAuthorW = WIDTH - contentStartX - 90;
                while (ctx.measureText(trackAuthor).width > maxAuthorW && trackAuthor.length > 5) {
                    trackAuthor = trackAuthor.substring(0, trackAuthor.length - 4) + '...';
                }
                ctx.fillText(trackAuthor, contentStartX, rowY + 43);
                ctx.restore();

                // Şarkı Süresi (Sağa Hizalı)
                ctx.save();
                ctx.font = 'bold 14px "Segoe UI", "SF Pro Display", Arial, sans-serif';
                ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
                ctx.textAlign = 'right';
                ctx.fillText(s.duration || 'Canlı', WIDTH - 34, rowY + 34);
                ctx.textAlign = 'left';
                ctx.restore();
            }
        }

        // ═══ 6. ALT AKSAN ÇİZGİSİ ═══
        const accentGrad = ctx.createLinearGradient(0, HEIGHT - 3, WIDTH, HEIGHT - 3);
        accentGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        accentGrad.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, ${0.30 + phase * 0.15})`);
        accentGrad.addColorStop(0.5, `rgba(30, 215, 96, ${0.60 + phase2 * 0.15})`);
        accentGrad.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, ${0.30 + phase * 0.15})`);
        accentGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = accentGrad;
        ctx.fillRect(0, HEIGHT - 3, WIDTH, 3);

        encoder.addFrame(ctx);
    }

    encoder.finish();
    return encoder.out.getData();
}

/**
 * Playlist Banner GIF'ini Discord Attachment olarak döndürür
 */
async function createPlaylistBannerAttachment(playlistName: any, songCountOrTracks: any, thumbnailUrl: any = null, extraInfo : any = {}) {
    const isTrackList = Array.isArray(songCountOrTracks);
    const tracksLen = isTrackList ? songCountOrTracks.length : songCountOrTracks;
    const isOv = extraInfo?.isOverview ? '1' : '0';

    // İçerik parmak izi: şarkı sayısı aynı kalsa bile liste değişince GIF yenilenir.
    let contentSignature = '';
    if (isTrackList) {
        contentSignature = songCountOrTracks
            .slice(0, 12)
            .map(t => `${t?.id ?? ''}:${t?.title ?? ''}:${t?.thumbnail ?? ''}`)
            .join('|');
    } else if (Array.isArray(extraInfo?.playlists)) {
        contentSignature = extraInfo.playlists
            .map((p: any) => `${p.playlist_name}:${p.song_count}:${p.sample_thumb || ''}`)
            .join('|');
    }

    const cacheKey = `pl_${playlistName}_${tracksLen}_${thumbnailUrl || ''}_${extraInfo?.createdAt || ''}_${extraInfo?.totalDurationText || ''}_${extraInfo?.totalListenText || ''}_${extraInfo?.isLikedSongs ? '1' : '0'}_${isOv}_${hashBannerKey(contentSignature)}`;

    const buffer = await cacheOrGenerateBanner(cacheKey, () =>
        generatePlaylistBannerGif(playlistName, songCountOrTracks, thumbnailUrl, extraInfo)
    );
    return new AttachmentBuilder(buffer, { name: 'playlist_banner.gif' });
}

/**
 * Premium Sinematik Şimdi Çalıyor (Now Playing) Banner GIF — NexusMusic Studio
 * Sanatçı, süre, isteyen kullanıcı ve playlist bilgileri GIF içinde gösterilir
 */
async function generateNowPlayingBannerGif(title: any, artist: any, duration = 'Canlı', fromPlaylist: any = null, thumbnailUrl: any = null, requestedBy: any = null) {
    const WIDTH = 720;
    const HEIGHT = 200;
    const NUM_FRAMES = 8;

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const encoder = new GIFEncoder(WIDTH, HEIGHT, 'octree', true);
    encoder.setDelay(95); // 8 karede akıcı döngü
    encoder.setRepeat(0);
    encoder.start();

    let coverImg = null;
    if (thumbnailUrl && typeof thumbnailUrl === 'string' && thumbnailUrl.startsWith('http')) {
        try {
            coverImg = await safeLoadImage(thumbnailUrl);
        } catch (e) { }
    }

    const theme = await extractThemeFromCover(thumbnailUrl);
    const r = theme.r || 30;
    const g = theme.g || 215;
    const b = theme.b || 96;

    // Stereo VU meter verileri (8 çubuk)
    const NUM_VU_BARS = 8;
    const vuSeeds = [];
    for (let i = 0; i < NUM_VU_BARS; i++) {
        vuSeeds.push({
            speed: 0.6 + Math.random() * 0.8,
            phase: Math.random() * Math.PI * 2,
            peak: 0.35 + Math.random() * 0.65
        });
    }

    // Parçacıklar
    const particles = [];
    for (let i = 0; i < 12; i++) {
        particles.push({
            x: Math.random() * WIDTH,
            y: Math.random() * HEIGHT,
            size: 1 + Math.random() * 2.2,
            speed: 0.3 + Math.random() * 0.7,
            opacity: 0.12 + Math.random() * 0.28
        });
    }

    // Süre metni (sabit, ilerlemesiz)
    const durationText = duration || 'Canlı';

    for (let f = 0; f < NUM_FRAMES; f++) {
        if (f > 0 && f % 2 === 0) {
            await new Promise(resolve => setImmediate(resolve));
        }

        const t = f / NUM_FRAMES;
        const phase = Math.sin(t * Math.PI * 2);
        const phase2 = Math.cos(t * Math.PI * 2);

        // ═══ 1. YUMUŞATILMIŞ SİNEMATİK AMBİYANS ARKA PLANI ═══
        const bgGrad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
        bgGrad.addColorStop(0.0, `rgb(${Math.min(255, Math.round(r * 0.46 + 22))}, ${Math.min(255, Math.round(g * 0.38 + 18))}, ${Math.min(255, Math.round(b * 0.42 + 20))})`);
        bgGrad.addColorStop(0.45, `rgb(${Math.round(r * 0.26 + 18)}, ${Math.round(g * 0.20 + 15)}, ${Math.round(b * 0.24 + 16)})`);
        bgGrad.addColorStop(1.0, `rgb(${Math.round(r * 0.16 + 16)}, ${Math.round(g * 0.13 + 14)}, ${Math.round(b * 0.15 + 15)})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Ambiyans halkası ışığı
        const radGlow = ctx.createRadialGradient(100, 100, 10, 100, 100, 200);
        radGlow.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${0.28 + phase * 0.08})`);
        radGlow.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${0.08 + phase * 0.03})`);
        radGlow.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = radGlow;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // ═══ 2. YÜZEN PARÇACIKLAR ═══
        for (const p of particles) {
            const px = (p.x + f * p.speed * 8) % WIDTH;
            const py = p.y + Math.sin(t * Math.PI * 2 + p.x) * 3;
            ctx.beginPath();
            ctx.arc(px, py, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity * (0.6 + phase2 * 0.4)})`;
            ctx.fill();
        }

        // ═══ 3. DÖNEN AUDIO RING / RADAR ETKİSİ ═══
        const coverX = 24;
        const coverY = 24;
        const coverSize = 152;
        const centerX = coverX + coverSize / 2;
        const centerY = coverY + coverSize / 2;

        ctx.save();
        ctx.beginPath();
        const startAngle = t * Math.PI * 2;
        ctx.arc(centerX, centerY, coverSize / 2 + 10, startAngle, startAngle + Math.PI * 1.4);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.45 + phase * 0.20})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(centerX, centerY, coverSize / 2 + 10, startAngle + Math.PI, startAngle + Math.PI * 1.8);
        ctx.strokeStyle = `rgba(30, 215, 96, ${0.35 + phase2 * 0.15})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // ═══ 4. ŞARKI KAPAĞI — Yuvarlatılmış Kare + Neon Glow ═══
        if (coverImg) {
            ctx.save();
            ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${0.50 + phase * 0.15})`;
            ctx.shadowBlur = 24;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 4;
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 20);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.25)`;
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 20);
            ctx.clip();
            ctx.drawImage(coverImg, coverX, coverY, coverSize, coverSize);
            ctx.restore();

            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 20);
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 + phase * 0.10})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
        } else {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, 20);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.20)`;
            ctx.fill();
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.35)`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();
        }

        // ═══ 5. GLASSMORPHIC METADATA PANELİ ═══
        const panelX = 196;
        const panelY = 20;
        const panelW = WIDTH - panelX - 20;
        const panelH = 160;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(panelX, panelY, panelW, panelH, 16);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        const textX = panelX + 18;

        // ═══ 6. ÜST ROZETLER (ŞİMDİ ÇALIYOR, PLAYLIST, İSTEYEN KULLANICI) ═══
        let currentBadgeX = textX;

        // Rozet 1: Şimdi Çalıyor Rozeti
        const npBadgeText = 'ŞİMDİ ÇALIYOR';
        ctx.font = 'bold 10px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        const npBadgeW = ctx.measureText(npBadgeText).width + 24;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(currentBadgeX, panelY + 12, npBadgeW, 20, 10);
        ctx.fillStyle = `rgba(30, 215, 96, ${0.16 + Math.abs(phase) * 0.06})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 215, 96, 0.40)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(currentBadgeX + 9, panelY + 22, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#1ED760';
        ctx.fill();

        ctx.fillStyle = '#1ED760';
        ctx.fillText(npBadgeText, currentBadgeX + 16, panelY + 26);
        ctx.restore();

        currentBadgeX += npBadgeW + 8;

        // Rozet 2: Playlist Rozeti (Varsa)
        if (fromPlaylist) {
            const plBadgeText = fromPlaylist.length > 20 ? fromPlaylist.substring(0, 18) + '...' : fromPlaylist;
            ctx.font = 'bold 10px "Segoe UI", "SF Pro Display", Arial, sans-serif';
            const plBadgeW = ctx.measureText(plBadgeText).width + 18;

            if (currentBadgeX + plBadgeW < panelX + panelW - 10) {
                ctx.save();
                ctx.beginPath();
                ctx.roundRect(currentBadgeX, panelY + 12, plBadgeW, 20, 10);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
                ctx.lineWidth = 1;
                ctx.stroke();

                ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
                ctx.fillText(plBadgeText, currentBadgeX + 9, panelY + 26);
                ctx.restore();

                currentBadgeX += plBadgeW + 8;
            }
        }

        // Rozet 3: İsteyen Kullanıcı Rozeti (Varsa)
        if (requestedBy) {
            const reqBadgeText = `@${requestedBy.length > 18 ? requestedBy.substring(0, 16) + '...' : requestedBy}`;
            ctx.font = '500 10.5px "Segoe UI", "SF Pro Display", Arial, sans-serif';
            const reqBadgeW = ctx.measureText(reqBadgeText).width + 18;

            if (currentBadgeX + reqBadgeW < panelX + panelW - 10) {
                ctx.save();
                ctx.beginPath();
                ctx.roundRect(currentBadgeX, panelY + 12, reqBadgeW, 20, 10);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
                ctx.lineWidth = 1;
                ctx.stroke();

                ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
                ctx.fillText(reqBadgeText, currentBadgeX + 9, panelY + 26);
                ctx.restore();
            }
        }

        // ═══ 7. ŞARKI ADI ═══
        ctx.save();
        ctx.font = 'bold 21px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 6;

        let renderTitle = title;
        const maxTitleW = panelW - 36;
        while (ctx.measureText(renderTitle).width > maxTitleW && renderTitle.length > 5) {
            renderTitle = renderTitle.substring(0, renderTitle.length - 4) + '...';
        }
        ctx.fillText(renderTitle, textX, panelY + 62);
        ctx.restore();

        // ═══ 8. SANATÇI ADI ═══
        ctx.save();
        ctx.font = '600 14.5px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        const renderArtist = artist || 'Bilinmiyor';
        let artistText = renderArtist;
        while (ctx.measureText(artistText).width > maxTitleW && artistText.length > 5) {
            artistText = artistText.substring(0, artistText.length - 4) + '...';
        }
        ctx.fillText(artistText, textX, panelY + 88);
        ctx.restore();

        // ═══ 9. STEREO VU METER & SÜRE BİLGİSİ (ALT SATIR) ═══
        const eqStartX = textX;
        const eqY = panelY + 114;

        for (let i = 0; i < NUM_VU_BARS; i++) {
            const seed = vuSeeds[i];
            const barH = (0.25 + seed.peak * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * seed.speed + seed.phase))) * 22;
            const bx = eqStartX + i * 8;
            const by = eqY + 22 - barH;

            const barGrad = ctx.createLinearGradient(bx, by, bx, eqY + 22);
            barGrad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${0.90 + phase * 0.10})`);
            barGrad.addColorStop(1.0, `rgba(30, 215, 96, 0.6)`);
            ctx.fillStyle = barGrad;

            ctx.beginPath();
            ctx.roundRect(bx, by, 5, barH, 2);
            ctx.fill();
        }

        // Süre bilgisi ve Stüdyo Rozeti
        ctx.save();
        ctx.font = 'bold 13px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
        const durationX = eqStartX + NUM_VU_BARS * 8 + 14;
        ctx.fillText(durationText, durationX, eqY + 16);

        ctx.font = '500 11.5px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        const durationW = ctx.measureText(durationText).width;
        ctx.fillText('•  NexusMusic Studio', durationX + durationW + 12, eqY + 16);
        ctx.restore();

        // ═══ 10. ALT AKSAN ÇİZGİSİ ═══
        const accentGrad = ctx.createLinearGradient(0, HEIGHT - 3, WIDTH, HEIGHT - 3);
        accentGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        accentGrad.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, ${0.30 + phase * 0.15})`);
        accentGrad.addColorStop(0.5, `rgba(30, 215, 96, ${0.60 + phase2 * 0.15})`);
        accentGrad.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, ${0.30 + phase * 0.15})`);
        accentGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = accentGrad;
        ctx.fillRect(0, HEIGHT - 3, WIDTH, 3);

        encoder.addFrame(ctx);
    }

    encoder.finish();
    return encoder.out.getData();
}

/**
 * Şimdi Çalıyor Banner GIF'ini Discord Attachment olarak döndürür
 */
async function createNowPlayingBannerAttachment(title: any, artist: any, duration = 'Canlı', fromPlaylist: any = null, thumbnailUrl: any = null, requestedBy: any = null) {
    const cacheKey = `np_${title}_${artist}_${duration}_${fromPlaylist || ''}_${thumbnailUrl || ''}_${requestedBy || ''}`;
    const buffer = await cacheOrGenerateBanner(cacheKey, () =>
        generateNowPlayingBannerGif(title, artist, duration, fromPlaylist, thumbnailUrl, requestedBy)
    );
    return new AttachmentBuilder(buffer, { name: 'nowplaying_banner.gif' });
}

export = {
    parseLrc,
    createEstimatedLrc,
    formatLiveLyricsEmbed,
    calculateAutoSyncOffset,
    generateLyricsBannerGif,
    createLyricsBannerAttachment,
    generatePlaylistBannerGif,
    createPlaylistBannerAttachment,
    generateNowPlayingBannerGif,
    createNowPlayingBannerAttachment,
    parseDurationMs,
    formatMsToTime,
    extractThemeFromCover,
    createSeekButtons
};

