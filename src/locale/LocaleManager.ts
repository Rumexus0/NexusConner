import fs from 'fs';
import path from 'path';
import type { Interaction } from 'discord.js';

type LocaleDict = Record<string, unknown>;

class LocaleManager {
    static instance: LocaleManager | null = null;

    locales: Map<string, LocaleDict> = new Map();
    defaultLocale = 'tr';
    supportedLocales: string[] = ['tr', 'en'];

    constructor() {
        if (LocaleManager.instance) {
            return LocaleManager.instance;
        }

        this.loadLocales();
        LocaleManager.instance = this;
    }

    loadLocales(): void {
        const localDir = __dirname;
        const fallbackDir = path.join(process.cwd(), 'src', 'locale');
        for (const lang of this.supportedLocales) {
            const candidate = path.join(localDir, `${lang}.json`);
            const filePath = fs.existsSync(candidate) ? candidate : path.join(fallbackDir, `${lang}.json`);
            if (fs.existsSync(filePath)) {
                try {
                    const data = JSON.parse(fs.readFileSync(filePath, 'utf8')) as LocaleDict;
                    this.locales.set(lang, data);
                } catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    console.error(`[LocaleManager] Dil dosyası okunamadı (${lang}.json):`, msg);
                }
            }
        }
    }

    t(key: string, locale = 'tr', params: Record<string, unknown> = {}): string {
        const targetLocale = this.locales.has(locale) ? locale : this.defaultLocale;
        const dict = this.locales.get(targetLocale) || this.locales.get(this.defaultLocale) || {};

        const keys = key.split('.');
        let current: unknown = dict;
        for (const k of keys) {
            if (current && typeof current === 'object' && k in (current as Record<string, unknown>)) {
                current = (current as Record<string, unknown>)[k];
            } else {
                current = null;
                break;
            }
        }

        let text = typeof current === 'string' ? current : key;

        if (params && typeof params === 'object') {
            for (const [pKey, pVal] of Object.entries(params)) {
                text = text.replaceAll(`{${pKey}}`, String(pVal !== undefined && pVal !== null ? pVal : ''));
            }
        }

        return text;
    }

    resolveLocale(_interaction?: Interaction): string {
        return 'tr';
    }
}

export = new LocaleManager();
