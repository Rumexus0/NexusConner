const fs = require('fs');
const path = require('path');

class LocaleManager {
    constructor() {
        if (LocaleManager.instance) {
            return LocaleManager.instance;
        }

        this.locales = new Map();
        this.defaultLocale = 'tr';
        this.supportedLocales = ['tr', 'en'];
        this.loadLocales();

        LocaleManager.instance = this;
    }

    loadLocales() {
        const localeDir = __dirname;
        for (const lang of this.supportedLocales) {
            const filePath = path.join(localeDir, `${lang}.json`);
            if (fs.existsSync(filePath)) {
                try {
                    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                    this.locales.set(lang, data);
                } catch (err) {
                    console.error(`[LocaleManager] Dil dosyası okunamadı (${lang}.json):`, err.message);
                }
            }
        }
    }

    /**
     * Dil anahtarına göre çeviriyi getirir ve parametreleri yerleştirir.
     * @param {string} key Örn: "music.create.title"
     * @param {string} [locale='tr']
     * @param {Record<string, any>} [params={}]
     * @returns {string}
     */
    t(key, locale = 'tr', params = {}) {
        const targetLocale = this.locales.has(locale) ? locale : this.defaultLocale;
        const dict = this.locales.get(targetLocale) || this.locales.get(this.defaultLocale) || {};

        const keys = key.split('.');
        let current = dict;
        for (const k of keys) {
            if (current && typeof current === 'object' && k in current) {
                current = current[k];
            } else {
                current = null;
                break;
            }
        }

        let text = typeof current === 'string' ? current : key;

        // Parametre değişimi {paramName}
        if (params && typeof params === 'object') {
            for (const [pKey, pVal] of Object.entries(params)) {
                text = text.replaceAll(`{${pKey}}`, String(pVal !== undefined && pVal !== null ? pVal : ''));
            }
        }

        return text;
    }

    /**
     * Kullanıcı veya sunucu dil tercihini belirler (NexusConner için varsayılan: 'tr')
     * @param {import('discord.js').Interaction} [interaction]
     * @returns {string}
     */
    resolveLocale(interaction) {
        // NexusConner Türkçe odaklı bir Discord botudur.
        // Müzik stüdyosu arayüzü varsayılan olarak her zaman Türkçe ('tr') dilinde çalışır.
        return 'tr';
    }
}

module.exports = new LocaleManager();
