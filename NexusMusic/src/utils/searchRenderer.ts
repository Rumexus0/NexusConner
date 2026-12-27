/**
 * NexusMusic — Multi-Platform Search Card Renderer (Canvas)
 * 
 * Spotify, YouTube ve SoundCloud arama sonuçlarını albüm kapaklarıyla birlikte
 * sinematik, cam-morfik (glassmorphism) ve modern bir görsel kart olarak çizer.
 */

import { createCanvas, loadImage } from '@napi-rs/canvas';
import { AttachmentBuilder } from 'discord.js';

/**
 * Metni belirli genişliği aşmayacak şekilde kırpar ve sonuna ... ekler
 */
function truncateText(ctx: any, text: any, maxWidth: any) {
    if (!text) return 'Bilinmiyor';
    let str = String(text).trim();
    if (ctx.measureText(str).width <= maxWidth) return str;
    while (ctx.measureText(str + '...').width > maxWidth && str.length > 3) {
        str = str.slice(0, -1);
    }
    return str + '...';
}

/**
 * Güvenli görsel yükleyici (hata verirse null döner)
 */
async function safeLoadImage(url: any) {
    if (!url || typeof url !== 'string' || !url.startsWith('http')) return null;
    try {
        return await loadImage(url);
    } catch (e) {
        return null;
    }
}

/**
 * Çoklu platform arama sonuçları görsel kartını (PNG) oluşturur
 * @param {string} query - Kullanıcının arama sorgusu
 * @param {Object} results - { spotify: Track|null, youtube: Track|null, soundcloud: Track|null }
 * @returns {Promise<Buffer>} PNG Buffer
 */
async function generateMultiPlatformSearchCard(query: any, results: any = {}) {
    const WIDTH = 920;
    const HEIGHT = 370;

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // ═══ 1. DERİN SİNEMATİK ARKA PLAN ═══
    const bgGrad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    bgGrad.addColorStop(0.0, '#090D14');
    bgGrad.addColorStop(0.5, '#0E131F');
    bgGrad.addColorStop(1.0, '#070A10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Platformlara özel renk ambiyans parlamaları
    // Sol: Spotify Yeşili (Glow)
    const glowSpotify = ctx.createRadialGradient(160, 200, 10, 160, 200, 180);
    glowSpotify.addColorStop(0.0, 'rgba(29, 185, 84, 0.18)');
    glowSpotify.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowSpotify;
    ctx.fillRect(0, 0, 320, HEIGHT);

    // Orta: YouTube Kırmızısı (Glow)
    const glowYoutube = ctx.createRadialGradient(460, 200, 10, 460, 200, 180);
    glowYoutube.addColorStop(0.0, 'rgba(255, 0, 0, 0.15)');
    glowYoutube.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowYoutube;
    ctx.fillRect(300, 0, 320, HEIGHT);

    // Sağ: SoundCloud Turuncusu (Glow)
    const glowSoundCloud = ctx.createRadialGradient(760, 200, 10, 760, 200, 180);
    glowSoundCloud.addColorStop(0.0, 'rgba(255, 85, 0, 0.18)');
    glowSoundCloud.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowSoundCloud;
    ctx.fillRect(600, 0, 320, HEIGHT);

    // ═══ 2. ÜST BAŞLIK & REHBER PANELİ ═══
    ctx.save();
    // Üst bar çizgi
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(24, 60, WIDTH - 48, 1);

    // Logo & Başlık
    ctx.font = 'bold 15px "Segoe UI", "SF Pro Display", Arial, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('NEXUSMUSIC  •  ÇOKLU PLATFORM SEÇİM MERKEZİ', 28, 36);

    // Arama Rozeti
    const searchPillText = `🔍 "${truncateText(ctx, query, 320)}"`;
    ctx.font = '500 13px "Segoe UI", "SF Pro Display", Arial, sans-serif';
    const pillW = ctx.measureText(searchPillText).width + 24;
    const pillX = WIDTH - 28 - pillW;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(pillX, 18, pillW, 28, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#A0AEC0';
    ctx.fillText(searchPillText, pillX + 12, 36);
    ctx.restore();

    // ═══ 3. PLATFORM KARTLARI (3 SÜTUN) ═══
    const platforms = [
        {
            key: 'spotify',
            name: 'SPOTIFY',
            subName: 'Stüdyo Kaydı & Albüm',
            accent: '#1DB954',
            accentRgb: '29, 185, 84',
            icon: '🟢',
            track: results.spotify || results.spotifyResults?.[0] || null
        },
        {
            key: 'youtube',
            name: 'YOUTUBE',
            subName: 'Resmi Klip & Video',
            accent: '#FF0000',
            accentRgb: '255, 0, 0',
            icon: '🔴',
            track: results.youtube || results.youtubeResults?.[0] || null
        },
        {
            key: 'soundcloud',
            name: 'SOUNDCLOUD',
            subName: 'Canlı / Remix / Bağımsız',
            accent: '#FF5500',
            accentRgb: '255, 85, 0',
            icon: '🟠',
            track: results.soundcloud || results.soundcloudResults?.[0] || null
        }
    ];

    const cardY = 78;
    const cardW = 272;
    const cardH = 268;
    const cardGap = 20;
    const startX = 24;

    for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        const cardX = startX + i * (cardW + cardGap);
        const tr = p.track;

        // Kart Arka Planı (Glassmorphic Panel)
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 16);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();

        // Kart Çerçevesi (Platform Rengi Vurgulu İnce Border)
        ctx.strokeStyle = tr ? `rgba(${p.accentRgb}, 0.35)` : 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        // Platform Başlık Rozeti
        ctx.save();
        ctx.fillStyle = `rgba(${p.accentRgb}, 0.15)`;
        ctx.beginPath();
        ctx.roundRect(cardX + 16, cardY + 14, 110, 24, 6);
        ctx.fill();

        ctx.font = 'bold 11px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = p.accent;
        ctx.fillText(`${p.icon}  ${p.name}`, cardX + 24, cardY + 30);

        // Platform Alt Türü
        ctx.font = '500 11px "Segoe UI", "SF Pro Display", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.40)';
        ctx.fillText(p.subName, cardX + 16, cardY + 54);
        ctx.restore();

        if (tr) {
            // ─── Albüm Kapağı (Yuvarlak Köşeli + Gölge) ───
            const coverX = cardX + 16;
            const coverY = cardY + 66;
            const coverSize = 104;
            const coverRadius = 12;

            const img = await safeLoadImage(tr.thumbnail);

            ctx.save();
            if (img) {
                // Neon parlama gölgesi
                ctx.shadowColor = `rgba(${p.accentRgb}, 0.40)`;
                ctx.shadowBlur = 14;
                ctx.shadowOffsetY = 4;
                ctx.beginPath();
                ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
                ctx.fillStyle = `rgba(${p.accentRgb}, 0.2)`;
                ctx.fill();

                // Kapağı çiz
                ctx.beginPath();
                ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
                ctx.clip();
                ctx.drawImage(img, coverX, coverY, coverSize, coverSize);
            } else {
                // Yedek Kapak Kutusu
                ctx.beginPath();
                ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
                ctx.fillStyle = `rgba(${p.accentRgb}, 0.15)`;
                ctx.fill();
                ctx.font = '28px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(p.icon, coverX + coverSize / 2, coverY + coverSize / 2);
            }
            ctx.restore();

            // Kapak İnce Kenarlık
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
            ctx.strokeStyle = `rgba(255, 255, 255, 0.20)`;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();

            // ─── Süre Rozeti (Kapağın Sağ Üstünde veya Yanında) ───
            const durText = tr.duration || 'Canlı';
            ctx.save();
            ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
            const durW = ctx.measureText(durText).width + 16;
            const durX = cardX + cardW - 16 - durW;
            const durY = coverY + 4;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.beginPath();
            ctx.roundRect(durX, durY, durW, 22, 6);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.stroke();

            ctx.fillStyle = '#E2E8F0';
            ctx.fillText(durText, durX + 8, durY + 15);
            ctx.restore();

            // ─── Şarkı Adı & Sanatçı (Kapağın Altında) ───
            ctx.save();
            const textX = cardX + 16;
            const textMaxW = cardW - 32;

            // Şarkı Başlığı (Kalın, Beyaz)
            ctx.font = 'bold 14px "Segoe UI", "SF Pro Display", Arial, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            const safeTitle = truncateText(ctx, tr.title, textMaxW);
            ctx.fillText(safeTitle, textX, coverY + coverSize + 24);

            // Sanatçı Adı (Renkli Vurgulu / Gri)
            ctx.font = '500 12px "Segoe UI", "SF Pro Display", Arial, sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
            const safeAuthor = truncateText(ctx, tr.author || 'Bilinmiyor', textMaxW);
            ctx.fillText(safeAuthor, textX, coverY + coverSize + 42);

            // Alt Durum Bilgisi (Seçilebilir)
            ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
            ctx.fillStyle = p.accent;
            ctx.fillText('Aşağıdaki butondan seç', textX, coverY + coverSize + 64);
            ctx.restore();

        } else {
            // Sonuç Bulunamadı Durumu
            ctx.save();
            ctx.font = '500 13px "Segoe UI", Arial, sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.textAlign = 'center';
            ctx.fillText('Bu platformda', cardX + cardW / 2, cardY + 120);
            ctx.fillText('eşleşme bulunamadı', cardX + cardW / 2, cardY + 140);
            ctx.restore();
        }
    }

    return canvas.toBuffer('image/png');
}

/**
 * Discord AttachmentBuilder olarak çoklu platform kartını döndürür
 */
async function createSearchCardAttachment(query: any, results: any) {
    const buffer = await generateMultiPlatformSearchCard(query, results);
    return new AttachmentBuilder(buffer, { name: 'search_platforms.png' });
}

export = {
    generateMultiPlatformSearchCard,
    createSearchCardAttachment
};
