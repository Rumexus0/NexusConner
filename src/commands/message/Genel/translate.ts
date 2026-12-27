import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { translate } from '@vitalets/google-translate-api';

// Bayrak emojileri
const FLAG_EMOJIS: Record<string, string> = {
    'tr': '🇹🇷', 'en': '🇬🇧', 'de': '🇩🇪', 'fr': '🇫🇷', 'es': '🇪🇸',
    'it': '🇮🇹', 'ja': '🇯🇵', 'ko': '🇰🇷', 'ru': '🇷🇺', 'ar': '🇸🇦',
    'zh-CN': '🇨🇳', 'zh-TW': '🇹🇼', 'pt': '🇧🇷', 'nl': '🇳🇱', 'pl': '🇵🇱',
    'uk': '🇺🇦', 'hi': '🇮🇳', 'el': '🇬🇷', 'bg': '🇧🇬', 'ro': '🇷🇴',
    'hu': '🇭🇺', 'cs': '🇨🇿', 'fi': '🇫🇮', 'da': '🇩🇰', 'no': '🇳🇴',
    'sv': '🇸🇪', 'fa': '🇮🇷', 'ku': '🇮🇶', 'az': '🇦🇿', 'ka': '🇬🇪',
    'hy': '🇦🇲', 'bn': '🇧🇩', 'th': '🇹🇭', 'vi': '🇻🇳', 'id': '🇮🇩',
    'ms': '🇲🇾', 'sw': '🇰🇪', 'af': '🇿🇦', 'sq': '🇦🇱', 'am': '🇪🇹',
    'be': '🇧🇾', 'bs': '🇧🇦', 'hr': '🇭🇷', 'et': '🇪🇪', 'he': '🇮🇱',
    'is': '🇮🇸', 'kk': '🇰🇿', 'lv': '🇱🇻', 'lt': '🇱🇹', 'mk': '🇲🇰',
    'mn': '🇲🇳', 'ne': '🇳🇵', 'sr': '🇷🇸', 'sk': '🇸🇰', 'sl': '🇸🇮',
    'so': '🇸🇴', 'tk': '🇹🇲', 'ur': '🇵🇰', 'uz': '🇺🇿',
};

// Dil isimleri
const LANG_NAMES: Record<string, string> = {
    'af': 'Afrikaanca', 'sq': 'Arnavutça', 'am': 'Amharca', 'ar': 'Arapça',
    'hy': 'Ermenice', 'az': 'Azerbaycanca', 'eu': 'Baskça', 'be': 'Belarusça',
    'bn': 'Bengalce', 'bs': 'Boşnakça', 'bg': 'Bulgarca', 'ca': 'Katalanca',
    'zh-CN': 'Çince (Basit)', 'zh-TW': 'Çince (Geleneksel)',
    'hr': 'Hırvatça', 'cs': 'Çekçe', 'da': 'Danca',
    'nl': 'Hollandaca', 'en': 'İngilizce', 'et': 'Estonca',
    'fi': 'Fince', 'fr': 'Fransızca', 'ka': 'Gürcüce', 'de': 'Almanca',
    'el': 'Yunanca', 'he': 'İbranice', 'hi': 'Hintçe', 'hu': 'Macarca',
    'is': 'İzlandaca', 'id': 'Endonezce', 'ga': 'İrlandaca', 'it': 'İtalyanca',
    'ja': 'Japonca', 'kk': 'Kazakça', 'ko': 'Korece', 'ku': 'Kürtçe',
    'ky': 'Kırgızca', 'la': 'Latince', 'lv': 'Letonca', 'lt': 'Litvanca',
    'mk': 'Makedonca', 'ms': 'Malayca', 'mn': 'Moğolca', 'ne': 'Nepalce',
    'no': 'Norveççe', 'fa': 'Farsça', 'pl': 'Lehçe', 'pt': 'Portekizce',
    'pa': 'Pencapça', 'ro': 'Rumence', 'ru': 'Rusça', 'sr': 'Sırpça',
    'sk': 'Slovakça', 'sl': 'Slovence', 'so': 'Somalice', 'es': 'İspanyolca',
    'sw': 'Svahili', 'sv': 'İsveççe', 'ta': 'Tamilce', 'te': 'Teluguca',
    'th': 'Tayca', 'tr': 'Türkçe', 'tk': 'Türkmence', 'uk': 'Ukraynaca',
    'ur': 'Urduca', 'uz': 'Özbekçe', 'vi': 'Vietnamca',
};

function getFlag(code: any) {
    return FLAG_EMOJIS[code] || '<:nc_globe:1586389459601981472>';
}

function getLangName(code: any) {
    return LANG_NAMES[code] || code;
}

export = {
    name: 'tl',
    aliases: ['translate', 'çevir', 'cevir', 'çev', 'çeviri'],
    description: 'Türkçe metni İngilizceye, yabancı dil metni Türkçeye çevirir',
    category: 'Kullanıcı',

    async execute(message: any, args: any) {
        try {
            let textToTranslate = '';

            // === 1. REPLY İLE ÇEVİRİ (mesaja yanıt vererek ${message.prefix || '.'}tl) ===
            if (message.reference && message.reference.messageId) {
                const repliedMsg = await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
                if (repliedMsg && repliedMsg.content) {
                    textToTranslate = repliedMsg.content;
                }
            }

            // === 2. NORMAL ÇEVİRİ (.tl <metin>) ===
            if (!textToTranslate) {
                textToTranslate = args.join(' ');
            }

            // Metin yoksa kullanım bilgisi göster
            if (!textToTranslate || textToTranslate.trim().length === 0) {
                const prefix = message.prefix || '.';
                const helpEmbed = new EmbedBuilder()
                    .setColor(0x4285F4)
                    .setTitle('🌍 Çeviri Sistemi')
                    .setDescription('Metinleri otomatik olarak çevirir!\n\n**Türkçe** metin → **İngilizce**\'ye çevirir\n**Yabancı dil** metin → **Türkçe**\'ye çevirir')
                    .addFields(
                        {
                            name: `${EMOJIS.EDIT} **Kullanım**`,
                            value: [
                                `\`${prefix}translate <metin>\` — Metni otomatik çevirir`,
                                `\`${prefix}translate\` — Yanıt verilen mesajı çevirir (reply)`,
                            ].join('\n'),
                            inline: false
                        },
                        {
                            name: `${EMOJIS.IDEA} **Örnekler**`,
                            value: [
                                `\`${prefix}translate Merhaba dünya!\` → Hello world!`,
                                `\`${prefix}translate Hello world!\` → Merhaba dünya!`,
                                `\`${prefix}translate Bonjour le monde!\` → Merhaba dünya!`,
                            ].join('\n'),
                            inline: false
                        }
                    )
                    .setFooter({ text: 'Google Translate • Otomatik dil algılama' })
                    .setTimestamp();

                return message.reply({ embeds: [helpEmbed] });
            }

            // Metin uzunluk kontrolü
            if (textToTranslate.length > 2000) {
                return message.reply(`${EMOJIS.ERROR} Çevrilecek metin çok uzun! (Maksimum 2000 karakter)`);
            }

            // === İLK ADIM: Dili algıla ===
            // Önce Türkçe'ye çevirmeyi dene, kaynak dili algılayalım
            const detectResult = await translate(textToTranslate, { to: 'en' });
            const detectedLang = (detectResult.raw as any)?.src || 'auto';

            // === HEDEF DİL BELİRLE ===
            let targetLang;
            if (detectedLang === 'tr') {
                // Türkçe metin → İngilizce'ye çevir
                targetLang = 'en';
            } else {
                // Yabancı dil metin → Türkçe'ye çevir
                targetLang = 'tr';
            }

            // === ÇEVİRİ YAP ===
            const result = await translate(textToTranslate, { to: targetLang });

            const sourceName = getLangName(detectedLang);
            const targetName = getLangName(targetLang);
            const sourceFlag = getFlag(detectedLang);
            const targetFlag = getFlag(targetLang);

            // Çeviri embed
            const translateEmbed = new EmbedBuilder()
                .setColor(0x4285F4)
                .setTitle('🌍 Çeviri Sonucu')
                .addFields(
                    {
                        name: `${sourceFlag} **Kaynak — ${sourceName}**`,
                        value: `\`\`\`\n${textToTranslate.substring(0, 1000)}\n\`\`\``,
                        inline: false
                    },
                    {
                        name: `${targetFlag} **Çeviri — ${targetName}**`,
                        value: `\`\`\`\n${result.text.substring(0, 1000)}\n\`\`\``,
                        inline: false
                    }
                )
                .setFooter({
                    text: `${message.author.username} tarafından çevrildi • Google Translate`,
                    iconURL: message.author.displayAvatarURL()
                })
                .setTimestamp();

            await message.reply({ embeds: [translateEmbed] });

        } catch (error: any) {
            console.error('❌ Çeviri hatası:', error);

            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Çeviri Başarısız')
                .setDescription('Çeviri yapılırken bir hata oluştu.')
                .addFields({
                    name: `${EMOJIS.SETTINGS} Detay`,
                    value: `\`\`\`${error.message?.substring(0, 200) || 'Bilinmeyen hata'}\`\`\``,
                    inline: false
                })
                .setFooter({ text: 'Lütfen tekrar deneyin' });

            await message.reply({ embeds: [errorEmbed] });
        }
    }
};
