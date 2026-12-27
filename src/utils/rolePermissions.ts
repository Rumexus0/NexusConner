import type { Role } from 'discord.js';
import EMOJIS = require('./emojis');
// ═══════════════════════════════════════════════════════
// Discord İzinlerinin Türkçe Karşılıkları
// ═══════════════════════════════════════════════════════

const PERMISSION_NAMES: Record<string, string> = {
    Administrator: 'Yönetici',
    ManageGuild: 'Sunucuyu Yönet',
    ManageRoles: 'Rolleri Yönet',
    ManageChannels: 'Kanalları Yönet',
    KickMembers: 'Üyeleri At',
    BanMembers: 'Üyeleri Yasakla',
    ManageMessages: 'Mesajları Yönet',
    ManageWebhooks: 'Webhookları Yönet',
    ManageEmojisAndStickers: 'Emoji ve Çıkartmaları Yönet',
    ManageEvents: 'Etkinlikleri Yönet',
    ManageThreads: 'Konuları Yönet',
    ManageNicknames: 'Takma Adları Yönet',
    ModerateMembers: 'Üyeleri Sustur (Timeout)',
    ViewChannel: 'Kanalları Gör',
    SendMessages: 'Mesaj Gönder',
    SendMessagesInThreads: 'Konularda Mesaj Gönder',
    CreatePublicThreads: 'Herkese Açık Konular Oluştur',
    CreatePrivateThreads: 'Özel Konular Oluştur',
    EmbedLinks: 'Bağlantıları Göm',
    AttachFiles: 'Dosya Ekle',
    AddReactions: 'Tepki Ekle',
    UseExternalEmojis: 'Harici Emojileri Kullan',
    UseExternalStickers: 'Harici Çıkartmaları Kullan',
    MentionEveryone: 'Herkesi Etiketle',
    ReadMessageHistory: 'Mesaj Geçmişini Oku',
    UseApplicationCommands: 'Uygulama Komutlarını Kullan',
    Connect: 'Bağlan (Ses)',
    Speak: 'Konuş (Ses)',
    Stream: 'Yayın Yap',
    UseVAD: 'Sesle Aktivasyon Kullan',
    PrioritySpeaker: 'Öncelikli Konuşmacı',
    MuteMembers: 'Üyeleri Sustur (Ses)',
    DeafenMembers: 'Üyeleri Sağırlaştır',
    MoveMembers: 'Üyeleri Taşı',
    RequestToSpeak: 'Konuşma İste',
    ViewAuditLog: 'Denetim Kaydını Gör',
    ViewGuildInsights: 'Sunucu İçgörülerini Gör',
    CreateInstantInvite: 'Davet Oluştur',
    ChangeNickname: 'Takma Ad Değiştir',
    SendTTSMessages: 'TTS Mesajları Gönder',
    CreateGuildExpressions: 'Sunucu İfadeleri Oluştur',
    SendVoiceMessages: 'Sesli Mesaj Gönder',
    SendPolls: 'Anket Gönder',
    UseExternalApps: 'Harici Uygulamaları Kullan',
    ViewCreatorMonetizationAnalytics: 'İçerik Üretici Analizlerini Gör',
    UseSoundboard: 'Ses Tahtası Kullan',
    UseExternalSounds: 'Harici Sesleri Kullan',
    CreateEvents: 'Etkinlik Oluştur',
    SetVoiceChannelStatus: 'Ses Kanalı Durumu Ayarla',
};

// Tehlikeli (yüksek yetkili) izinler
const DANGEROUS_PERMISSIONS = [
    'Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels',
    'KickMembers', 'BanMembers', 'ManageWebhooks', 'ManageMessages',
    'MentionEveryone', 'ModerateMembers',
];

/**
 * Bir rolün izinlerini Türkçe okunabilir listeye çevirir.
 * @param {import('discord.js').Role} role
 * @returns {{ name: string, dangerous: boolean }[]}
 */
function getPermissionList(role: Role): { name: string; key: string; dangerous: boolean }[] {
    const perms = role.permissions.toArray();
    return perms.map(p => ({
        name: PERMISSION_NAMES[p] || p,
        key: p,
        dangerous: DANGEROUS_PERMISSIONS.includes(p),
    }));
}

/**
 * İzinleri sayfalara böler.
 * @param {{ name: string, dangerous: boolean }[]} perms
 * @param {number} perPage
 * @returns {string[][]}
 */
function paginatePermissions(perms: { name: string; dangerous: boolean }[], perPage = 15): string[][] {
    const pages = [];
    for (let i = 0; i < perms.length; i += perPage) {
        const chunk = perms.slice(i, i + perPage);
        pages.push(chunk.map(p => `${p.dangerous ? EMOJIS.WARN : EMOJIS.SUCCESS} ${p.name}`));
    }
    return pages;
}

export = {
    PERMISSION_NAMES,
    DANGEROUS_PERMISSIONS,
    getPermissionList,
    paginatePermissions,
};
