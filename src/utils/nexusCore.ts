import type { NexusCoreNativeAddon, ScanOptions, ScanResult } from '../types/nexusCore';
import path from 'path';
import fs from 'fs';

let nativeAddon: NexusCoreNativeAddon | null = null;
const addonPath = path.join(process.cwd(), 'native', 'nexus-core', 'nexus-core.node');

if (fs.existsSync(addonPath)) {
    try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        nativeAddon = require(addonPath) as NexusCoreNativeAddon;
        console.log(`[NexusCore] Rust native addon yuklendi (v${nativeAddon.coreVersion?.() || '0.1.0'})`);
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[NexusCore] Native addon yuklenemedi, JS fallback kullaniliyor:', msg);
        nativeAddon = null;
    }
}

const isNative: boolean = Boolean(nativeAddon);

function encodeGifFromRGBA(width: number, height: number, delaysCs: number[], framesRgba: Buffer[]): Buffer {
    if (nativeAddon && typeof nativeAddon.encodeGif === 'function') {
        return nativeAddon.encodeGif(width, height, delaysCs, framesRgba);
    }

    // JS fallback (gif-encoder-2)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const GIFEncoder = require('gif-encoder-2') as typeof import('gif-encoder-2');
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

function scanMessage(text: string, blockedWords: string[] = [], options: ScanOptions = {}): ScanResult {
    const checkLinks = options.checkLinks ?? true;
    const checkCaps = options.checkCaps ?? true;

    if (nativeAddon && typeof nativeAddon.scanMessage === 'function') {
        return nativeAddon.scanMessage(String(text || ''), blockedWords, checkLinks, checkCaps);
    }

    const str = String(text || '');
    const lower = str.toLowerCase();
    const matchedSet = new Set<string>();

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
    let prev: string | null = null;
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

const version = (): string => (nativeAddon?.coreVersion ? nativeAddon.coreVersion() : 'js-fallback');

export = {
    isNative,
    encodeGifFromRGBA,
    scanMessage,
    version,
};
