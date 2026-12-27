import db = require('../handlers/databaseHandler');
import EMOJIS = require('./emojis');

/**
 * Komut izin kontrolü middleware'i
 * Hem slash hem prefix komutlar için çalışır
 * @param {Object} interaction - Discord interaction veya message objesi
 * @param {string} commandName - Komut adı
 * @param {boolean} isSlash - Slash komut mu?
 * @returns {Promise<boolean>} - true: komut çalışabilir, false: engellendi
 */
async function checkCommandPermission(interaction: any, commandName: string, isSlash = true): Promise<boolean> {
    try {
        const guildId = interaction.guild?.id;
        if (!guildId) return true; // DM'de çalışırsa kontrol yok

        const userId = isSlash ? interaction.user.id : interaction.author.id;
        const member = interaction.member;
        const channelId = interaction.channel?.id || interaction.channelId;
        const memberRoles: string[] = member?.roles?.cache?.map((r: { id: string }) => r.id) || [];
        
        // Yönetici izni kontrolü
        const isAdmin = member.permissions && member.permissions.has('Administrator');

        // ─── 1. KOMUT ÖZEL AYARLARINI GETİR ───
        let setting = null;
        try {
            setting = db.getCommandSetting(guildId, commandName);
        } catch (e) {
            setting = null;
        }

        // ─── 2. KOMUT DEVRE DIŞI MI? (Yasaklı Komutlar) ───
        if (setting && setting.enabled === 0) {
            // Yöneticiler test edebilmek için devre dışı komutlardan da muaftır.
            if (!isAdmin) {
                const msg = { content: `${EMOJIS.ERROR} Bu komut sunucuda devre dışı bırakılmış veya yasaklanmıştır.`, flags: 64 };
                if (isSlash) await interaction.reply(msg).catch(() => {});
                else await interaction.reply(`${EMOJIS.ERROR} Bu komut sunucuda devre dışı bırakılmış veya yasaklanmıştır.`).catch(() => {});
                return false;
            }
        }

        // Yöneticiler bundan sonraki tüm kanal ve rol kısıtlamalarından muaftır.
        if (isAdmin) return true;

        // ─── 3. İZİNLİ KANAL (Whitelist) KONTROLÜ ───
        let isSpecificallyAllowedInChannel = false;
        if (setting && setting.allowed_channels && setting.allowed_channels.length > 0) {
            if (setting.allowed_channels.includes(channelId)) {
                isSpecificallyAllowedInChannel = true;
            } else {
                const allowedMentions = setting.allowed_channels.map((id: string) => `<#${id}>`).join(', ');
                const msg = { content: `${EMOJIS.ERROR} Bu komut sadece şu kanallarda kullanılabilir: ${allowedMentions}`, flags: 64 };
                if (isSlash) await interaction.reply(msg).catch(() => {});
                else await interaction.reply(`${EMOJIS.ERROR} Bu komut sadece şu kanallarda kullanılabilir: ${allowedMentions}`).catch(() => {});
                return false;
            }
        }

        // ─── 4. YASAKLI KANAL (Blacklist) KONTROLÜ ───
        if (setting && setting.denied_channels && setting.denied_channels.length > 0) {
            if (setting.denied_channels.includes(channelId)) {
                const msg = { content: `${EMOJIS.ERROR} Bu komut bu kanalda kullanılamaz.`, flags: 64 };
                if (isSlash) await interaction.reply(msg).catch(() => {});
                else await interaction.reply(`${EMOJIS.ERROR} Bu komut bu kanalda kullanılamaz.`).catch(() => {});
                return false;
            }
        }

        // ─── 5. GLOBAL YASAKLI KANAL KONTROLÜ (Panel üzerinden ayarlanan) ───
        // Eğer komut bu kanal için özel olarak izinliyse, global kanal yasağını geçer!
        if (!isSpecificallyAllowedInChannel) {
            const guildSettings = db.getGuildSettings(guildId);
            if (guildSettings.banned_channels_enabled) {
                let bannedChannels = [];
                try { bannedChannels = JSON.parse(guildSettings.banned_channel_ids || '[]'); } catch (e) {}
                
                if (bannedChannels.includes(channelId)) {
                    let exemptRoles: string[] = [];
                    try { exemptRoles = JSON.parse(guildSettings.banned_channel_exempt_roles || '[]'); } catch (e) {}
                    
                    const hasExemptRole = exemptRoles.some((roleId: string) => memberRoles.includes(roleId));
                    if (!hasExemptRole) {
                        const msg = { content: `${EMOJIS.ERROR} Bu kanalda komut kullanımı kapatılmıştır.`, flags: 64 };
                        if (isSlash) await interaction.reply(msg).catch(() => {});
                        else await interaction.reply(`${EMOJIS.ERROR} Bu kanalda komut kullanımı kapatılmıştır.`).catch(() => {});
                        return false;
                    }
                }
            }
        }

        // ─── 6. YASAKLI ROLLER (Blacklist) KONTROLÜ ───
        if (setting && setting.denied_roles && setting.denied_roles.length > 0) {
            const hasDeniedRole = setting.denied_roles.some((roleId: string) => memberRoles.includes(roleId));
            if (hasDeniedRole) {
                const msg = { content: `${EMOJIS.ERROR} Rolünüz bu komutu kullanmanıza izin vermiyor.`, flags: 64 };
                if (isSlash) await interaction.reply(msg).catch(() => {});
                else await interaction.reply(`${EMOJIS.ERROR} Rolünüz bu komutu kullanmanıza izin vermiyor.`).catch(() => {});
                return false;
            }
        }

        // ─── 7. İZİNLİ ROLLER (Whitelist) KONTROLÜ ───
        if (setting && setting.allowed_roles && setting.allowed_roles.length > 0) {
            const hasAllowedRole = setting.allowed_roles.some((roleId: string) => memberRoles.includes(roleId));
            if (!hasAllowedRole) {
                const msg = { content: `${EMOJIS.ERROR} Bu komutu kullanmak için gerekli role sahip değilsiniz.`, flags: 64 };
                if (isSlash) await interaction.reply(msg).catch(() => {});
                else await interaction.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için gerekli role sahip değilsiniz.`).catch(() => {});
                return false;
            }
        }

        // Tüm kontroller geçildi
        return true;
    } catch (error) {
        console.error('Komut izin kontrolü hatası:', error);
        return true; // Hata durumunda komutun çalışmasına izin ver
    }
}

export = checkCommandPermission;
