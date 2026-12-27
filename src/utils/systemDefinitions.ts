import EMOJIS = require('./emojis');
/**
 * Sistem Bazlı Bakım Modu - Sistem Tanımları ve Yardımcı Fonksiyonlar
 * 
 * Her sistemin benzersiz bir key'i var ve hangi komut kategorilerini kapsadığını tanımlar.
 * Bu dosya hem bot tarafında hem dashboard tarafında kullanılır.
 */

// Tanımlı sistemler ve kapsamları
interface SystemDefinition {
    name: string;
    description: string;
    icon: string;
    categories?: string[];
    commands?: string[];
    features?: string[];
}

const SYSTEMS: Record<string, SystemDefinition> = {
    level: {
        name: 'Level Sistemi',
        description: 'XP kazanma, level atlama, sıralama ve level komutları',
        icon: `${EMOJIS.getEmoji('CHART')}`,
        categories: ['Level'],
        commands: ['level', 'lvl', 'rank', 'xp', 'serverlevel', 'leaderboard', 'sıralama', 'top'],
        features: ['levelHandler'] // Özel handler kontrolü
    },
    ekonomi: {
        name: 'Ekonomi Sistemi',
        description: 'Para kazanma, bahis, market ve ekonomi komutları',
        icon: `${EMOJIS.getEmoji('COIN')}`,
        categories: ['Ekonomi'],
        commands: ['cash', 'bakiye', 'para', 'daily', 'günlük', 'work', 'çalış', 'bj', 'blackjack', 'cf', 'coinflip', 'slot', 'rob', 'soy', 'market', 'shop', 'dükkan', 'pay', 'gönder', 'transfer', 'rulet', 'roulette', 'fish', 'balık', 'envanter', 'inventory']
    },
    moderasyon: {
        name: 'Moderasyon Sistemi',
        description: 'Ban, kick, mute, warn ve moderasyon komutları',
        icon: `${EMOJIS.getEmoji('SHIELD')}`,
        categories: ['Moderasyon', 'UyariCeza'],
        commands: ['ban', 'kick', 'mute', 'unmute', 'warn', 'uyarı', 'timeout', 'clear', 'purge', 'temizle', 'sil', 'jail', 'unjail', 'slowmode']
    },
    kayit: {
        name: 'Kayıt Sistemi',
        description: 'Üye kayıt, isim güncelleme ve kayıt komutları',
        icon: `${EMOJIS.getEmoji('EDIT')}`,
        categories: ['Kayit'],
        commands: ['kayıt', 'kayit', 'register', 'isim', 'name']
    },
    ticket: {
        name: 'Ticket Sistemi',
        description: 'Destek talebi açma, kapatma ve ticket yönetimi',
        icon: `${EMOJIS.getEmoji('TICKET')}`,
        categories: ['Ticket'],
        commands: ['ticket', 'talep', 'destek']
    },
    oyun: {
        name: 'Oyun Sistemi',
        description: 'Kelime türetmece, İngilizce kelime oyunu ve mini oyunlar',
        icon: `${EMOJIS.getEmoji('GAME')}`,
        categories: ['Oyun'],
        commands: ['kelime-turetmece', 'english-word-game'],
        features: ['kelimeOyun', 'englishWordGame']
    },
    log: {
        name: 'Log Sistemi',
        description: 'Sunucu log ayarları ve log komutları',
        icon: `${EMOJIS.getEmoji('LIST')}`,
        categories: ['Log'],
        commands: ['log-ayarla', 'log', 'logayarla']
    },
    rol: {
        name: 'Rol Sistemi',
        description: 'Rol yönetimi, otorol ve rol komutları',
        icon: `${EMOJIS.getEmoji('TAG')}`,
        categories: ['Rol'],
        commands: ['rol', 'role', 'otorol', 'autorole']
    },
    sosyal: {
        name: 'Sosyal Komutlar',
        description: 'Profil, sosyal etkileşim komutları',
        icon: `${EMOJIS.getEmoji('USERS')}`,
        categories: ['Sosyal'],
        commands: ['serverprofile', 'profile']
    },
    ai_sohbet: {
        name: 'AI Sohbet Sistemi',
        description: 'Yapay zeka sohbet ve etiket yanıtlama sistemi',
        icon: `${EMOJIS.getEmoji('BOT')}`,
        features: ['aiChat']
    },
    istatistik: {
        name: 'İstatistik Sistemi',
        description: 'Sunucu istatistikleri ve analiz komutları',
        icon: `${EMOJIS.getEmoji('TREND')}`,
        categories: ['Istatistik'],
        commands: ['stats', 'istatistik']
    },
    davet: {
        name: 'Davet Takip Sistemi',
        description: 'Davet takibi, davet log kanalı ve davet sıralaması',
        icon: `${EMOJIS.getEmoji('INBOX')}`,
        categories: ['Davet'],
        commands: ['davet', 'invites', 'davet-top', 'davet-kanal', 'davet-sıfırla', 'davetsıfırla'],
        features: ['inviteHandler']
    }
};

/**
 * Bir komut adına göre hangi sisteme ait olduğunu bulur
 * @param {string} commandName - Komut adı
 * @param {string} [category] - Komutun kategorisi (klasör adı)
 * @returns {string|null} - Sistem key'i veya null
 */
function getSystemForCommand(commandName: string, category: string | null = null): string | null {
    // Önce kategori ile eşleştir
    if (category) {
        for (const [key, system] of Object.entries(SYSTEMS)) {
            if (system.categories && system.categories.some(c => c.toLowerCase() === category.toLowerCase())) {
                return key;
            }
        }
    }

    // Sonra komut adıyla eşleştir
    const cmdLower = commandName.toLowerCase();
    for (const [key, system] of Object.entries(SYSTEMS)) {
        if (system.commands && system.commands.includes(cmdLower)) {
            return key;
        }
    }

    return null;
}

/**
 * Bir özelliğin (feature) hangi sisteme ait olduğunu bulur
 * @param {string} featureName - Özellik adı
 * @returns {string|null} - Sistem key'i veya null
 */
function getSystemForFeature(featureName: string): string | null {
    for (const [key, system] of Object.entries(SYSTEMS)) {
        if (system.features && system.features.includes(featureName)) {
            return key;
        }
    }
    return null;
}

export = { SYSTEMS, getSystemForCommand, getSystemForFeature };
