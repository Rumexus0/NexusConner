/**
 * NexusCore — Rust (napi-rs) Native Addon Köprüsü + Otomatik JS Fallback
 *
 * - Railway/Docker ortamında derlenen `native/nexus-core/nexus-core.node` varsa
 *   GIF kodlama ve mesaj/spam tarama işlemleri doğrudan Rust ile çalışır.
 * - Yerelde Rust derlenmemişse otomatik olarak aynı davranıştaki JS yedek
 *   uygulaması devreye girer; hiçbir komut bozulmaz.
 */

const path = require('path');
const fs = require('fs');

let nativeAddon = null;
const addonPath = path.join(__dirname, '..', '..', 'native', 'nexus-core', 'nexus-core.node');

if (fs.existsSync(addonPath)) {
    try {
        nativeAddon = require(addonPath);
        console.log(`[NexusCore] Rust native addon yuklendi (v${nativeAddon.coreVersion?.() || '0.1.0'})`);
    } catch (err) {
        console.warn('[NexusCore] Native addon yuklenemedi, JS fallback kullaniliyor:', err.message);
        nativeAddon = null;
    }
}

const isNative = Boolean(nativeAddon);

/**
 * Ham RGBA kare dizisini animasyonlu GIF89a Buffer'ına dönüştürür.
 * @param {number} width
 * @param {number} height
 * @param {number[]} delaysCs - Her kare için bekleme süresi (centisecond, 1 cs = 10 ms)
 * @param {Buffer[]} framesRgba - Her kare için width * height * 4 byte RGBA Buffer
 * @returns {Buffer}
 */
function encodeGifFromRGBA(width, height, delaysCs, framesRgba) {
    if (nativeAddon && typeof nativeAddon.encodeGif === 'function') {
        return nativeAddon.encodeGif(width, height, delaysCs, framesRgba);
    }

    // JS fallback (gif-encoder-2)
    const GIFEncoder = require('gif-encoder-2');
    const encoder = new GIFEncoder(width, height, 'neuquant', true);
    encoder.setRepeat(0);
    encoder.setQuality(12);
    encoder.start();

    for (let i = 0; i < framesRgba.length; i++) {
        encoder.setDelay((delaysCs[i] ?? 10) * 10);
        encoder.addFrame(framesRgba[i]);
    }
    encoder.finish();
    return encoder.out.getData();
}

/**
 * Yüksek hızlı mesaj/spam/küfür/link tarayıcısı.
 * @param {string} text
 * @param {string[]} blockedWords
 * @param {{ checkLinks?: boolean, checkCaps?: boolean }} [options]
 */
function scanMessage(text, blockedWords = [], options = {}) {
    const checkLinks = options.checkLinks ?? true;
    const checkCaps = options.checkCaps ?? true;

    if (nativeAddon && typeof nativeAddon.scanMessage === 'function') {
        return nativeAddon.scanMessage(String(text || ''), blockedWords, checkLinks, checkCaps);
    }

    // JS fallback (Rust ile birebir aynı çıktı şeması)
    const str = String(text || '');
    const lower = str.toLowerCase();
    const matchedSet = new Set();

    for (const raw of blockedWords) {
        const w = String(raw || '').trim().toLowerCase();
        if (w && lower.includes(w)) matchedSet.add(w);
    }
    const matchedWords = [...matchedSet];
    const matched = matchedWords.length > 0;

    const hasInvite = checkLinks && (
        lower.includes('discord.gg/') ||
        lower.includes('discord.com/invite/') ||
        lower.includes('discordapp.com/invite/') ||
        lower.includes('dsc.gg/')
    );
    const hasLink = checkLinks && (
        hasInvite ||
        lower.includes('http://') ||
        lower.includes('https://') ||
        lower.includes('www.')
    );

    let alphaCount = 0;
    let upperCount = 0;
    for (const ch of str) {
        if (/\p{L}/u.test(ch)) {
            alphaCount++;
            if (ch !== ch.toLowerCase() && ch === ch.toUpperCase()) upperCount++;
        }
    }
    const capsRatio = alphaCount > 0 ? upperCount / alphaCount : 0;
    const isSpamCaps = checkCaps && alphaCount >= 10 && capsRatio >= 0.75;

    let repeatedChars = false;
    let prev = null;
    let run = 0;
    for (const ch of lower) {
        if (ch === prev && !/\s/.test(ch)) {
            run++;
            if (run >= 5) {
                repeatedChars = true;
                break;
            }
        } else {
            prev = ch;
            run = 1;
        }
    }

    let score = 0;
    if (matched) score += 40 + (matchedWords.length - 1) * 15;
    if (hasInvite) score += 50;
    else if (hasLink) score += 20;
    if (isSpamCaps) score += 20;
    if (repeatedChars) score += 15;

    return {
        matched,
        matchedWords,
        hasLink,
        hasInvite,
        capsRatio,
        isSpamCaps,
        repeatedChars,
        score: Math.min(score, 100),
    };
}

module.exports = {
    isNative,
    encodeGifFromRGBA,
    scanMessage,
    version: () => (nativeAddon?.coreVersion ? nativeAddon.coreVersion() : 'js-fallback'),
};
