/**
 * Canvas Leaderboard & Individual User Stats Card Renderer
 * 
 * 1.ss (Leaderboard: Mesaj Top / Ses Top) ve 2.ss (Bireysel: Mesaj / Ses)
 * görsellerine %100 birebir uygun piksel hassasiyetinde renderer.
 */

import { createCanvas, loadImage, GlobalFonts, type SKRSContext2D, type Image } from '@napi-rs/canvas';
import path = require('path');

const AVATAR_CACHE_TTL_MS = 5 * 60 * 1000;
const AVATAR_CACHE_MAX = 100;
const _avatarCache = new Map<string, { img: Image; ts: number }>();

async function loadImageCached(url: string): Promise<Image> {
    const now = Date.now();
    const hit = _avatarCache.get(url);
    if (hit && now - hit.ts < AVATAR_CACHE_TTL_MS) {
        return hit.img;
    }
    if (hit) _avatarCache.delete(url);
    const img = await loadImage(url);
    if (_avatarCache.size >= AVATAR_CACHE_MAX) {
        const oldest = _avatarCache.keys().next().value;
        if (oldest !== undefined) _avatarCache.delete(oldest);
    }
    _avatarCache.set(url, { img, ts: now });
    return img;
}

interface LeaderboardTheme {
    border: string;
    glow: string;
    bgGradient: [string, string];
    text: string;
    rankNumberColor?: string;
    badgeIcon: string;
    isCrown: boolean;
}

interface LeaderboardEntry {
    rank: number;
    displayName?: string;
    avatarURL?: string | null;
    formattedValue: string;
}

interface UserStatsPeriod {
    value: number;
    formatted: string;
}

interface UserStatsData {
    total: UserStatsPeriod;
    day30: UserStatsPeriod;
    day7: UserStatsPeriod;
}

// Font yüklemeleri
try {
    GlobalFonts.registerFromPath('C:/Windows/Fonts/arialbd.ttf', 'Arial Bold');
    GlobalFonts.registerFromPath('C:/Windows/Fonts/arial.ttf', 'Arial');
    GlobalFonts.registerFromPath('C:/Windows/Fonts/seguiemj.ttf', 'Segoe UI Emoji');
} catch {}

// ═══════════════════════════════════════
// SIRA TEMA KONFİGÜRASYONLARI
// ═══════════════════════════════════════
const LEADERBOARD_THEMES: Record<number | string, LeaderboardTheme> = {
    1: {
        border: '#E2A336',
        glow: 'rgba(226, 163, 54, 0.45)',
        bgGradient: ['#241D10', '#141009'],
        text: '#F5C045',
        badgeIcon: '<:nc_crown:1586519860618207252>',
        isCrown: true
    },
    2: {
        border: '#D93B3B',
        glow: 'rgba(217, 59, 59, 0.45)',
        bgGradient: ['#261315', '#140A0B'],
        text: '#E54D4D',
        badgeIcon: '🎖️',
        isCrown: false
    },
    3: {
        border: '#27AE60',
        glow: 'rgba(39, 174, 96, 0.45)',
        bgGradient: ['#0F2517', '#08140C'],
        text: '#2ECC71',
        badgeIcon: '🎖️',
        isCrown: false
    },
    default: {
        border: '#3B424E',
        glow: 'rgba(59, 66, 78, 0.25)',
        bgGradient: ['#1A1D23', '#101216'],
        text: '#FFFFFF',
        rankNumberColor: '#A0A6B2',
        badgeIcon: '🎖️',
        isCrown: false
    }
};

/**
 * Sayıyı Türkçe formatlama
 */
function formatNumberTR(num: number | string | null | undefined): string {
    if (num == null) return '0';
    return Number(num).toLocaleString('tr-TR');
}

/**
 * Metin Kırpma Helper
 */
function truncateText(ctx: SKRSContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let truncated = text;
    while (truncated.length > 0 && ctx.measureText(truncated + '..').width > maxWidth) {
        truncated = truncated.slice(0, -1);
    }
    return truncated + '..';
}

/**
 * Yuvarlatılmış Kutu (roundRect polyfill)
 */
function drawRoundRect(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, radii: number | number[]): void {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radii);
}

/**
 * Daire Avatar Çizimi
 */
function drawCircularAvatar(
    ctx: SKRSContext2D,
    image: Image | null,
    x: number,
    y: number,
    size: number,
    borderColor: string | null = null,
    glowColor: string | null = null,
    glowBlur = 12
): void {
    ctx.save();
    
    if (glowColor) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = glowBlur;
    }

    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();

    if (borderColor) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2 - (borderColor ? 1.5 : 0), 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (image) {
        ctx.drawImage(image, x, y, size, size);
    } else {
        ctx.fillStyle = '#5865F2';
        ctx.fill();
    }

    ctx.restore();
    ctx.restore();
}

/**
 * Koyu Uzay & Nebula Arka Plan Çizimi
 */
function drawSpaceBackground(ctx: SKRSContext2D, width: number, height: number): void {
    // Koyu Uzay Gradient
    const bgGradient = ctx.createRadialGradient(
        width / 2, height / 3, 50,
        width / 2, height / 2, width * 0.8
    );
    bgGradient.addColorStop(0, '#121124');
    bgGradient.addColorStop(0.5, '#0A0A14');
    bgGradient.addColorStop(1, '#040408');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);

    // Mor / Mavi Nebula Işımaları
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    
    // Sol Üst Mor Glow
    const purpleGlow = ctx.createRadialGradient(180, 100, 0, 180, 100, 300);
    purpleGlow.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
    purpleGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = purpleGlow;
    ctx.beginPath();
    ctx.arc(180, 100, 300, 0, Math.PI * 2);
    ctx.fill();

    // Sağ Üst Mavi/Lacivert Glow
    const blueGlow = ctx.createRadialGradient(width - 180, 120, 0, width - 180, 120, 300);
    blueGlow.addColorStop(0, 'rgba(59, 130, 246, 0.18)');
    blueGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = blueGlow;
    ctx.beginPath();
    ctx.arc(width - 180, 120, 300, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Küçük Yıldız Partikülleri
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    const stars = [
        [70, 50, 1.2], [150, 130, 0.9], [width - 100, 70, 1.4], [width - 170, 120, 1.0],
        [80, height - 90, 1.1], [width - 80, height - 80, 1.3], [width / 2 - 200, 60, 0.8],
        [width / 2 + 210, 55, 1.3], [120, height / 2, 0.8], [width - 130, height / 2 + 50, 1.0]
    ];
    for (const [sx, sy, sr] of stars) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. LEADERBOARD RENDERER ( 1.ss BİREBİR ŞABLON UYUMLU )
// ═══════════════════════════════════════════════════════════════════════════
async function renderLeaderboard({
    title = 'MESAJ TOP',
    entries = [],
    botName = 'SunucuBot',
    botVersion = 'v1.0.0',
}: {
    title?: string;
    entries?: LeaderboardEntry[];
    botName?: string;
    botVersion?: string;
}): Promise<Buffer> {
    const isVoice = title.toUpperCase().includes('SES');
    const typeLabel = isVoice ? 'SES' : 'MESAJ';
    const subTitleText = isVoice ? 'EN ÇOK SESTE KALANLAR' : 'EN ÇOK MESAJ ATANLAR';

    const count = entries.length;
    const WIDTH = 940;
    const HEADER_HEIGHT = 175;
    const ROW_HEIGHT = 96;
    const ROW_GAP = 14;
    const FOOTER_HEIGHT = 70;
    const PADDING_X = 40;

    const HEIGHT = HEADER_HEIGHT + (count * (ROW_HEIGHT + ROW_GAP)) + FOOTER_HEIGHT + 10;

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // 1. Uzay Arka Planı
    drawSpaceBackground(ctx, WIDTH, HEIGHT);

    // 2. Dış Çerçeve ve Yuvarlatılmış Konteyner
    ctx.save();
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.25)';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, 16, 16, WIDTH - 32, HEIGHT - 32, 24);
    ctx.stroke();
    ctx.restore();

    // ── HEADER ALANI ──
    // Üst Taç Simgesi
    ctx.textAlign = 'center';
    ctx.font = '30px "Segoe UI Emoji", Arial';
    ctx.fillText('<:nc_crown:1586519860618207252>', WIDTH / 2, 48);

    // Sol & Sağ İkon Butonları
    // Sol İkon (Mesaj Kabarcığı / Mik)
    ctx.save();
    ctx.shadowColor = 'rgba(139, 92, 246, 0.6)';
    ctx.shadowBlur = 15;
    ctx.fillStyle = 'rgba(30, 27, 60, 0.8)';
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, 115, 55, 54, 54, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = '24px "Segoe UI Emoji", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(isVoice ? '<:nc_voice:1586389554548576348>' : '<:nc_chat:1586389426311929938>', 142, 90);

    // Sağ İkon (Şimşek)
    ctx.save();
    ctx.shadowColor = 'rgba(139, 92, 246, 0.6)';
    ctx.shadowBlur = 15;
    ctx.fillStyle = 'rgba(30, 27, 60, 0.8)';
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, WIDTH - 169, 55, 54, 54, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = '24px "Segoe UI Emoji", Arial';
    ctx.fillText('<:nc_bolt:1586389414660018260>', WIDTH - 142, 90);

    // Başlık Metni ("MESAJ TOP")
    const titleParts = title.trim().split(' ');
    const mainTitleWord = titleParts[0] || (isVoice ? 'SES' : 'MESAJ');
    const subTitleWord = titleParts[1] || 'TOP';

    ctx.font = 'bold 46px Arial';
    const mainW = ctx.measureText(mainTitleWord + ' ').width;
    const subW = ctx.measureText(subTitleWord).width;
    const totalW = mainW + subW;

    const startX = (WIDTH - totalW) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(mainTitleWord + ' ', startX, 94);

    const titleGrad = ctx.createLinearGradient(startX + mainW, 0, startX + totalW, 0);
    titleGrad.addColorStop(0, isVoice ? '#C084FC' : '#60A5FA');
    titleGrad.addColorStop(1, isVoice ? '#818CF8' : '#A78BFA');
    ctx.fillStyle = titleGrad;
    ctx.fillText(subTitleWord, startX + mainW, 94);

    // Alt Başlık Çizgileri ("── EN ÇOK MESAJ ATANLAR ──")
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    
    // Sol çizgi
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 - 170, 122);
    ctx.lineTo(WIDTH / 2 - 100, 122);
    ctx.stroke();

    // Sol nokta
    ctx.fillStyle = '#8B5CF6';
    ctx.beginPath();
    ctx.arc(WIDTH / 2 - 96, 122, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Metin
    ctx.fillStyle = isVoice ? '#C084FC' : '#60A5FA';
    ctx.fillText(subTitleText, WIDTH / 2, 126);

    // Sağ nokta
    ctx.beginPath();
    ctx.arc(WIDTH / 2 + 96, 122, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Sağ çizgi
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 + 100, 122);
    ctx.lineTo(WIDTH / 2 + 170, 122);
    ctx.stroke();

    // ── AVATAR YÜKLEMELERİ ──
    const avatarImages = await Promise.allSettled(
        entries.map(e => e.avatarURL ? loadImageCached(e.avatarURL).catch(() => null) : Promise.resolve(null))
    );

    // ── LİDERLİK SATIRLARI (1.ss BİREBİR) ──
    let startY = HEADER_HEIGHT;

    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const theme = LEADERBOARD_THEMES[entry.rank] || LEADERBOARD_THEMES.default;
        const currentY = startY + i * (ROW_HEIGHT + ROW_GAP);
        const cardX = PADDING_X;
        const cardW = WIDTH - (PADDING_X * 2);

        ctx.save();

        // Kart Dış Parlama
        ctx.shadowColor = theme.glow;
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 2;

        // Kart Arka Plan Gradient
        const cardBg = ctx.createLinearGradient(cardX, currentY, cardX + cardW, currentY);
        cardBg.addColorStop(0, theme.bgGradient[0]);
        cardBg.addColorStop(1, theme.bgGradient[1]);

        drawRoundRect(ctx, cardX, currentY, cardW, ROW_HEIGHT, 18);
        ctx.fillStyle = cardBg;
        ctx.fill();

        // Kart Çerçevesi (Stroke)
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        // 1. Sol Sıralama (Rozet & Rakam)
        const rankX = cardX + 38;
        const centerY = currentY + (ROW_HEIGHT / 2);

        // Rozet
        ctx.font = '16px "Segoe UI Emoji", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(theme.badgeIcon, rankX, centerY - 15);

        // Sıra Rakamı
        ctx.font = 'bold 30px Arial';
        ctx.fillStyle = theme.rankNumberColor || theme.text;
        ctx.fillText(String(entry.rank), rankX, centerY + 18);

        // 2. Avatar
        const avatarSize = 60;
        const avatarX = cardX + 80;
        const avatarY = centerY - (avatarSize / 2);
        const avatarResult = avatarImages[i];
        const loadedAvatar = avatarResult.status === 'fulfilled' ? avatarResult.value : null;

        drawCircularAvatar(ctx, loadedAvatar, avatarX, avatarY, avatarSize, theme.border, theme.glow, 10);

        // 3. İsim (Ortalı)
        const infoX = avatarX + avatarSize + 22;

        ctx.textAlign = 'left';
        ctx.font = 'bold 24px Arial';
        ctx.fillStyle = theme.rankNumberColor ? '#FFFFFF' : theme.text;
        const nameText = truncateText(ctx, entry.displayName || 'Bilinmeyen Kullanıcı', 340);
        ctx.fillText(nameText, infoX, centerY + 7);

        // 4. Sağ Taraf Veri & İkon
        const rightX = cardX + cardW - 35;

        // İkon (Sağ Taraf)
        ctx.font = '24px "Segoe UI Emoji", Arial';
        ctx.textAlign = 'right';
        ctx.fillText(isVoice ? '<:nc_voice:1586389554548576348>' : '<:nc_chat:1586389426311929938>', rightX, centerY + 7);

        // Sayı (İkonun solunda)
        const valX = rightX - 40;
        ctx.font = 'bold 30px Arial';
        ctx.fillStyle = theme.text;
        ctx.fillText(entry.formattedValue, valX, centerY + 11);

        // Üst Etiket ("MESAJ" / "SES")
        ctx.font = 'bold 12px Arial';
        ctx.fillStyle = '#72767D';
        ctx.fillText(typeLabel, valX, centerY - 18);
    }

    // ── FOOTER ALANI ──
    const footerY = HEIGHT - 35;

    // Sol: Bot İsmi + Versiyon Pill
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px Arial';
    ctx.fillStyle = '#5865F2';
    ctx.fillText(botName, PADDING_X + 10, footerY);

    const nameW = ctx.measureText(botName).width;
    const versionX = PADDING_X + 22 + nameW;

    ctx.fillStyle = 'rgba(88, 101, 242, 0.25)';
    drawRoundRect(ctx, versionX, footerY - 14, 56, 20, 10);
    ctx.fill();

    ctx.font = 'bold 11px Arial';
    ctx.fillStyle = '#A78BFA';
    ctx.fillText(botVersion, versionX + 8, footerY);

    // Orta İkon
    ctx.textAlign = 'center';
    ctx.font = '20px "Segoe UI Emoji", Arial';
    ctx.fillText(isVoice ? '<:nc_voice:1586389554548576348>' : '<:nc_chat:1586389426311929938>', WIDTH / 2, footerY + 2);

    // Sağ: Tarih & Saat
    const now = new Date();
    const trMonths = ['Mayıs', 'Mayıs', 'Mayıs', 'Mayıs', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    const monthName = trMonths[now.getMonth()] || 'Mayıs';
    const dateStr = `${now.getDate()} ${monthName} ${now.getFullYear()}`;
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    ctx.textAlign = 'right';
    ctx.font = '13px Arial';
    ctx.fillStyle = '#72767D';
    ctx.fillText(`<:nc_calendar:1586389420800745574> ${dateStr}  |  <:nc_clock:1586389429524631724> ${timeStr}`, WIDTH - PADDING_X - 10, footerY);

    return canvas.encode('png');
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. BİREYSEL İSTATİSTİK KART RENDERER ( 2.ss BİREBİR ŞABLON UYUMLU )
// ═══════════════════════════════════════════════════════════════════════════
async function renderUserStatsCard({
    displayName,
    avatarURL,
    rank = '?',
    typeStr = 'MESAJ',
    accentColor = '#8B5CF6',
    stats,
}: {
    displayName: string;
    avatarURL?: string | null;
    rank?: string | number;
    typeStr?: string;
    accentColor?: string;
    stats: UserStatsData;
}): Promise<Buffer> {
    const isVoice = typeStr.toUpperCase() === 'SES';
    const typeLabel = isVoice ? 'SES' : 'MESAJ';

    const WIDTH = 920;
    const HEIGHT = 570;
    const PADDING_X = 35;

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // 1. Koyu Uzay Arka Planı
    drawSpaceBackground(ctx, WIDTH, HEIGHT);

    // 2. Dış Çerçeve ve Yuvarlatılmış Konteyner (Glow ile)
    ctx.save();
    ctx.shadowColor = 'rgba(139, 92, 246, 0.4)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.5)';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, 16, 16, WIDTH - 32, HEIGHT - 32, 24);
    ctx.stroke();
    ctx.restore();

    // ── BÖLÜM 1: ÜST KULLANICI KARTI ──
    const topY = 35;
    const topH = 145;
    const topW = WIDTH - (PADDING_X * 2);

    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 36, 0.85)';
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.3)';
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, PADDING_X, topY, topW, topH, 20);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Large Avatar (Left)
    let avatarImg = null;
    if (avatarURL) {
        try {
            avatarImg = await loadImageCached(avatarURL);
        } catch {}
    }

    const avatarSize = 104;
    const avatarX = PADDING_X + 25;
    const avatarY = topY + (topH - avatarSize) / 2;

    drawCircularAvatar(ctx, avatarImg, avatarX, avatarY, avatarSize, '#8B5CF6', 'rgba(139, 92, 246, 0.6)', 16);

    // Small Purple Status Dot at Avatar Bottom Right
    ctx.fillStyle = '#8B5CF6';
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize - 12, avatarY + avatarSize - 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#121024';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Kullanıcı Adı ve Sıralama (Orta Sol)
    const nameX = avatarX + avatarSize + 30;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px Arial';
    ctx.fillText(truncateText(ctx, displayName, 400), nameX, topY + 62);

    // Sıralama Line: "Sıralama: #2"
    ctx.font = '20px Arial';
    ctx.fillStyle = '#9CA3AF';
    ctx.fillText('Sıralama: ', nameX, topY + 98);

    const rankLabelW = ctx.measureText('Sıralama: ').width;
    ctx.font = 'bold 24px Arial';
    ctx.fillStyle = '#A78BFA';
    ctx.fillText(`#${rank}`, nameX + rankLabelW, topY + 98);

    // Sağ Üst Etiket & Büyük Sayı
    const rightX = PADDING_X + topW - 35;

    // İkon Dairesi (Sağ Üst)
    ctx.save();
    ctx.shadowColor = 'rgba(139, 92, 246, 0.5)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(40, 30, 75, 0.8)';
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 1.2;
    drawRoundRect(ctx, rightX - 165, topY + 28, 38, 38, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = '18px "Segoe UI Emoji", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(isVoice ? '<:nc_voice:1586389554548576348>' : '<:nc_chat:1586389426311929938>', rightX - 146, topY + 53);

    // Type Label ("MESAJ" / "SES")
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9CA3AF';
    ctx.fillText(typeLabel, rightX - 115, topY + 52);

    // Toplam Sayı
    ctx.font = 'bold 46px Arial';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#A78BFA';
    ctx.fillText(stats.day7.formatted || stats.total.formatted, rightX, topY + 112);


    // ── BÖLÜM 2: ORTA İSTATİSTİK BÖLÜMÜ (3 KOLON + TAÇ AYIRICI) ──
    const midY = topY + topH + 20;
    const midH = 260;
    const midW = topW;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 36, 0.85)';
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.3)';
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, PADDING_X, midY, midW, midH, 20);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Üst Taç Ayırıcı İkonu ("── 👑 ──")
    ctx.textAlign = 'center';
    ctx.font = '22px "Segoe UI Emoji", Arial';
    ctx.fillText('<:nc_crown:1586519860618207252>', WIDTH / 2, midY + 25);

    // Taç Yanındaki Çizgiler & Noktalar
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 - 80, midY + 18);
    ctx.lineTo(WIDTH / 2 - 25, midY + 18);
    ctx.moveTo(WIDTH / 2 + 25, midY + 18);
    ctx.lineTo(WIDTH / 2 + 80, midY + 18);
    ctx.stroke();

    // 3 Kolon Hesaplaması
    const colW = midW / 3;
    const cols = [
        { icon: '<:nc_clock:1586389429524631724>', title: 'TÜM ZAMANLAR', data: stats.total, ref: stats.total.value || 1 },
        { icon: '<:nc_calendar:1586389420800745574>', title: 'SON 30 GÜN',   data: stats.day30, ref: stats.total.value || 1 },
        { icon: '<:nc_calendar:1586389420800745574>', title: 'SON 7 GÜN',    data: stats.day7,  ref: stats.total.value || 1 }
    ];

    for (let i = 0; i < cols.length; i++) {
        const col = cols[i];
        const colX = PADDING_X + (i * colW);
        const colCenterX = colX + (colW / 2);

        // Dikey Ayırıcı Çizgiler
        if (i > 0) {
            ctx.strokeStyle = 'rgba(139, 92, 246, 0.2)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(colX, midY + 45);
            ctx.lineTo(colX, midY + midH - 25);
            ctx.stroke();
        }

        // Kolon İkonu (Yuvarlak Buton İçinde)
        const iconY = midY + 50;
        ctx.save();
        ctx.shadowColor = 'rgba(139, 92, 246, 0.4)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = 'rgba(35, 25, 65, 0.8)';
        ctx.strokeStyle = '#8B5CF6';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(colCenterX, iconY + 18, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.font = '18px "Segoe UI Emoji", Arial';
        ctx.textAlign = 'center';
        ctx.fillText(col.icon, colCenterX, iconY + 24);

        // Kolon Başlığı ("TÜM ZAMANLAR")
        ctx.font = 'bold 13px Arial';
        ctx.fillStyle = '#9CA3AF';
        ctx.fillText(col.title, colCenterX, iconY + 62);

        // Kolon Değeri ("164")
        ctx.font = 'bold 40px Arial';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(col.data.formatted, colCenterX, iconY + 110);

        // Progress Bar
        const barW = colW - 60;
        const barX = colCenterX - (barW / 2);
        const barY = iconY + 128;
        const barH = 14;

        // Progress Bar Arka Plan
        ctx.fillStyle = '#1A1733';
        drawRoundRect(ctx, barX, barY, barW, barH, 7);
        ctx.fill();

        // Progress Bar Dolgusu
        let pct = col.ref > 0 ? (col.data.value / col.ref) : 0;
        pct = Math.min(Math.max(pct, 0), 1);

        if (pct > 0) {
            const fillW = Math.max(barW * pct, barH);
            const barGrad = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
            barGrad.addColorStop(0, '#7C3AED');
            barGrad.addColorStop(1, '#A78BFA');

            ctx.save();
            ctx.shadowColor = 'rgba(167, 139, 250, 0.6)';
            ctx.shadowBlur = 8;
            ctx.fillStyle = barGrad;
            drawRoundRect(ctx, barX, barY, fillW, barH, 7);
            ctx.fill();
            ctx.restore();
        }

        // Yüzde Metni ("%100")
        ctx.font = 'bold 14px Arial';
        ctx.fillStyle = '#A78BFA';
        const pctText = pct === 1 ? '%100' : `%${Math.round(pct * 100)}`;
        ctx.fillText(pctText, colCenterX, barY + 34);
    }

    // ── BÖLÜM 3: ALT FOOTER ALANI (HEXAGON LOGO & SON GÜNCELLEME) ──
    const footY = midY + midH + 18;
    const footH = 65;
    const footW = midW;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 36, 0.85)';
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.3)';
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, PADDING_X, footY, footW, footH, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const footCenterY = footY + (footH / 2);

    // Orta: Hexagon Çerçeveli Parlayan İkon
    ctx.save();
    ctx.shadowColor = 'rgba(139, 92, 246, 0.7)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#221946';
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 1.5;

    const hexX = WIDTH / 2;
    const hexY = footCenterY;
    const r = 24;

    ctx.beginPath();
    for (let a = 0; a < 6; a++) {
        const angle = (a * Math.PI / 3) - Math.PI / 6;
        const hx = hexX + r * Math.cos(angle);
        const hy = hexY + r * Math.sin(angle);
        if (a === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = '18px "Segoe UI Emoji", Arial';
    ctx.textAlign = 'center';
    ctx.fillText(isVoice ? '<:nc_voice:1586389554548576348>' : '<:nc_chat:1586389426311929938>', WIDTH / 2, footCenterY + 6);

    // Sağ: Son Güncelleme Tarihi
    const now = new Date();
    const trMonths = ['Mayıs', 'Mayıs', 'Mayıs', 'Mayıs', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    const monthName = trMonths[now.getMonth()] || 'Mayıs';
    const dateStr = `${now.getDate()} ${monthName} ${now.getFullYear()}`;

    ctx.textAlign = 'right';
    ctx.font = '13px Arial';
    ctx.fillStyle = '#9CA3AF';
    ctx.fillText(`<:nc_calendar:1586389420800745574>  Son güncelleme: ${dateStr}`, PADDING_X + footW - 25, footCenterY + 4);

    return canvas.encode('png');
}

export = {
    renderLeaderboard,
    renderUserStatsCard,
    formatNumberTR,
    loadImageCached
};
