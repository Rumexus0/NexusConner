import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, type Guild, type User } from 'discord.js';
import EMOJIS = require('../emojis');
import db = require('../../handlers/databaseHandler');
import { getBaseEmbed } from '../embedHelper';

/**
 * Sistem Ayarları Menüsü (Katman 3) — Kapsamlı kategori seçim ekranı
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').User} user
 * @returns {{embeds: EmbedBuilder[], components: ActionRowBuilder[]}}
 */
function buildSystemMenuEmbed(guild: Guild, user: User) {
    const guildId = guild.id;

    const embed = getBaseEmbed(guildId)
        .setAuthor({
            name: `${guild.name} — Sistem Ayarları`,
            iconURL: guild.iconURL() ?? undefined
        })
        .setDescription('Yönetmek istediğiniz sistemi aşağıdaki butonlardan seçin. Her sistem kendi ayar sayfasına sahiptir.')
        .setThumbnail(guild.iconURL({ forceStatic: false, size: 128 }))
        .setFooter({
            text: `Sorgulayan: ${user.tag}`,
            iconURL: user.displayAvatarURL({ forceStatic: false, size: 32 })
        })
        .setTimestamp();

    // Satır 1: İlk 4 kategori butonu
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_genel`)
            .setLabel('Genel')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.SETTINGS}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_mod`)
            .setLabel('Moderasyon')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.SHIELD}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_ekonomi`)
            .setLabel('Ekonomi')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.COIN}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_koruma`)
            .setLabel('Koruma')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.LOCK}`)
    );

    // Satır 2: Sonraki 5 kategori butonu
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_level`)
            .setLabel('Level')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.TREND}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_ticket`)
            .setLabel('Ticket')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.TICKET}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_kayit`)
            .setLabel('Kayıt')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.EDIT}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_tepki_rol`)
            .setLabel('Tepki Rol')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.MASK}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_otorol`)
            .setLabel('Otorol')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.BOT}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_istatistik`)
            .setLabel('İstatistik')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.CHART}`),
        new ButtonBuilder()
            .setCustomId(`sys_cat_${guildId}_log`)
            .setLabel('Log')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.LIST}`)
    );

    // Satır 3: Geri butonu
    const row3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sys_back_${guildId}`)
            .setLabel('Geri — Ayarlar Paneli')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('↩️')
    );

    return { embeds: [embed], components: [row1, row2, row3] };
}

/**
 * Kategori detay sayfası embed'i oluşturur
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').User} user
 * @param {string} category
 * @returns {{embeds: EmbedBuilder[], components: ActionRowBuilder[]}}
 */
function buildSystemCategoryEmbed(guild: Guild, user: User, category: string) {
    const guildId = guild.id;
    let embed;

    switch (category) {
        case 'genel': {
            const settings = db.getGuildSettings(guildId);
            embed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setTitle('🔧 Genel Sistem Ayarları')
                .addFields(
                    { name: `${EMOJIS.EDIT} Prefix`, value: settings.prefix_enabled ? `${EMOJIS.SUCCESS} Aktif — \`${settings.prefix_value || '.'}\`` : `${EMOJIS.ERROR} Deaktif`, inline: true },
                    { name: `${EMOJIS.TARGET} Üye Hedef`, value: settings.member_goal_enabled ? `${EMOJIS.SUCCESS} Aktif — \`${settings.member_goal_value}\`` : `${EMOJIS.ERROR} Deaktif`, inline: true },
                    { name: `${EMOJIS.EDIT} İsim Düzeltme`, value: settings.nickname_fix_enabled ? `${EMOJIS.SUCCESS} Aktif` : `${EMOJIS.ERROR} Deaktif`, inline: true },
                    { name: `${EMOJIS.BOT} Oto Rol`, value: settings.auto_role_enabled ? `${EMOJIS.SUCCESS} Aktif — ${settings.auto_role_id ? `<@&${settings.auto_role_id}>` : '\`Atanmamış\`'}` : `${EMOJIS.ERROR} Deaktif`, inline: true },
                    { name: `${EMOJIS.IDEA} Öneri Kanalı`, value: settings.suggestion_channel_enabled ? `${EMOJIS.SUCCESS} Aktif — ${settings.suggestion_channel_id ? `<#${settings.suggestion_channel_id}>` : '\`Atanmamış\`'}` : `${EMOJIS.ERROR} Deaktif`, inline: true }
                );
            break;
        }
        case 'mod': {
            // Mute ayarları
            let muteInfo = 'Yapılandırılmamış';
            try {
                const muteSettings = db.getMuteSettings(guildId);
                if (muteSettings) {
                    muteInfo = `Rol: <@&${muteSettings.mute_role_id}>\nLog: ${muteSettings.log_channel_id ? `<#${muteSettings.log_channel_id}>` : 'Yok'}`;
                }
            } catch (e) {}

            // Jail ayarları
            let jailInfo = 'Yapılandırılmamış';
            try {
                const jailRole = db.getJailRole(guildId);
                if (jailRole) {
                    jailInfo = `Rol: <@&${jailRole.role_id}>`;
                }
            } catch (e) {}

            // Aktif mute ve jail sayıları
            let activeMutes = 0, activeJails = 0;
            try { activeMutes = db.db.prepare(`SELECT COUNT(*) as c FROM mute_infractions WHERE guild_id = ? AND active = 1`).get(guildId)?.c || 0; } catch (e) {}
            try { activeJails = db.db.prepare(`SELECT COUNT(*) as c FROM jail WHERE guild_id = ? AND active = 1`).get(guildId)?.c || 0; } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0xE74C3C)
                .setTitle('🛡️ Moderasyon Sistemi')
                .addFields(
                    { name: `${EMOJIS.MUTE} Mute Sistemi`, value: muteInfo, inline: true },
                    { name: '⛓️ Jail Sistemi', value: jailInfo, inline: true },
                    { name: `${EMOJIS.CHART} Aktif Cezalar`, value: `${EMOJIS.MUTE} Mute: **${activeMutes}** | ⛓️ Jail: **${activeJails}**`, inline: false },
                    { name: `${EMOJIS.IDEA} Detaylı Ayar`, value: 'Mute/Jail ayarları için ilgili komutları kullanın.', inline: false }
                );
            break;
        }
        case 'ekonomi': {
            let totalUsers = 0, totalBalance = 0;
            try {
                const stats = db.db.prepare(`SELECT COUNT(*) as users, COALESCE(SUM(balance),0) as total FROM economy`).get();
                totalUsers = stats?.users || 0;
                totalBalance = stats?.total || 0;
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0xF1C40F)
                .setTitle('💰 Ekonomi Sistemi')
                .addFields(
                    { name: `${EMOJIS.USERS} Kayıtlı Kullanıcı`, value: `**${totalUsers}** kullanıcı`, inline: true },
                    { name: '💵 Toplam Bakiye', value: `**${totalBalance.toLocaleString('tr-TR')}** coin`, inline: true }
                );
            break;
        }
        case 'kayit': {
            let kayitInfo = 'Yapılandırılmamış';
            try {
                const kayitSettings = db.getGuildSettings(guildId);
                // varsayılan olarak kayit_log vs kontrol edilebilir
                kayitInfo = `Kayıt Sistemi menüsüne hoş geldiniz.`;
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('📝 Kayıt Sistemi')
                .addFields(
                    { name: 'Durum', value: kayitInfo, inline: true },
                    { name: `${EMOJIS.IDEA} Bilgi`, value: 'Kayıt sistemi yapılandırması için komutları kullanın.', inline: false }
                );
            break;
        }
        case 'koruma': {
            let korumaEnabled = false, korumaLog = null, whitelistCount = 0;
            try {
                const korumaSettings = db.getKorumaSettings(guildId);
                if (korumaSettings) {
                    korumaEnabled = korumaSettings.enabled;
                    korumaLog = korumaSettings.log_channel_id;
                }
                whitelistCount = db.db.prepare(`SELECT COUNT(*) as c FROM koruma_izinli WHERE guild_id = ?`).get(guildId)?.c || 0;
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0x9B59B6)
                .setTitle('🔒 Koruma Sistemi')
                .addFields(
                    { name: '🔐 Durum', value: korumaEnabled ? `${EMOJIS.SUCCESS} Aktif` : `${EMOJIS.ERROR} Deaktif`, inline: true },
                    { name: `${EMOJIS.LIST} Log Kanalı`, value: korumaLog ? `<#${korumaLog}>` : 'Atanmamış', inline: true },
                    { name: `${EMOJIS.EDIT} İzinli Liste`, value: `**${whitelistCount}** kayıt`, inline: true }
                );
            break;
        }
        case 'level': {
            let levelInfo = 'Yapılandırılmamış';
            try {
                const levelSettings = db.getLevelSettings(guildId);
                if (levelSettings) {
                    levelInfo = `Duyuru: ${levelSettings.announce_channel_id ? `<#${levelSettings.announce_channel_id}>` : 'Kapalı'}`;
                }
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('📈 Level Sistemi')
                .addFields(
                    { name: `${EMOJIS.CHART} Durum`, value: levelInfo, inline: false }
                );
            break;
        }
        case 'ticket': {
            let ticketLog = null, activeTickets = 0;
            try {
                const ticketLogData = db.getTicketLogChannel(guildId);
                ticketLog = ticketLogData?.log_channel_id;
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0xE67E22)
                .setTitle('🎫 Ticket Sistemi')
                .addFields(
                    { name: `${EMOJIS.LIST} Log Kanalı`, value: ticketLog ? `<#${ticketLog}>` : 'Atanmamış', inline: true },
                    { name: `${EMOJIS.IDEA} Ayar`, value: '`/ticket-setup` komutu ile yapılandırın.', inline: false }
                );
            break;
        }
        case 'tepki_rol': {
            let tepkiRolCount = 0;
            try {
                tepkiRolCount = db.db.prepare(`SELECT COUNT(*) as c FROM tepki_rol_mesajlar WHERE guild_id = ?`).get(guildId)?.c || 0;
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0x1ABC9C)
                .setTitle('🎭 Tepki Rol Sistemi')
                .addFields(
                    { name: `${EMOJIS.EDIT} Aktif Mesaj`, value: `**${tepkiRolCount}** tepki rol mesajı`, inline: true },
                    { name: `${EMOJIS.IDEA} Ayar`, value: '`/tepki-rol` komutu ile yapılandırın.', inline: false }
                );
            break;
        }
        case 'otorol': {
            let otorolInfo = 'Yapılandırılmamış';
            try {
                const otorolData = db.getOtoRol(guildId);
                if (otorolData) {
                    otorolInfo = `<:nc_success:1586389522743164950> Aktif — <@&${otorolData.role_id}>`;
                }
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setTitle('🤖 Otorol Sistemi')
                .addFields(
                    { name: `${EMOJIS.SETTINGS} Durum`, value: otorolInfo, inline: true },
                    { name: `${EMOJIS.IDEA} Ayar`, value: '`/otorol-ayarla` komutu ile yapılandırın.', inline: false }
                );
            break;
        }
        case 'istatistik': {
            let statsInfo = 'Yapılandırılmamış';
            try {
                const statsData = db.db.prepare(`SELECT * FROM server_stats WHERE guild_id = ?`).get(guildId);
                if (statsData) {
                    const parts = [];
                    if (statsData.member_channel_id) parts.push(`${EMOJIS.USERS} Üye: <#${statsData.member_channel_id}>`);
                    if (statsData.status_channel_id) parts.push(`${EMOJIS.DOT_GREEN} Durum: <#${statsData.status_channel_id}>`);
                    statsInfo = parts.length > 0 ? parts.join('\n') : 'Kanallar ayarlanmamış';
                }
            } catch (e) {}

            embed = new EmbedBuilder()
                .setColor(0x95A5A6)
                .setTitle('📊 İstatistik Sistemi')
                .addFields(
                    { name: `${EMOJIS.TREND} Kanallar`, value: statsInfo, inline: false },
                    { name: `${EMOJIS.IDEA} Ayar`, value: '`/istatistik` komutu ile yapılandırın.', inline: false }
                );
            break;
        }
        default: {
            embed = new EmbedBuilder()
                .setColor(0x95A5A6)
                .setTitle('❓ Bilinmeyen Kategori')
                .setDescription('Bu kategori henüz yapılandırılmamış.');
        }
    }

    embed
        .setAuthor({ name: guild.name, iconURL: guild.iconURL() ?? undefined })
        .setFooter({ text: `Sorgulayan: ${user.tag}`, iconURL: user.displayAvatarURL({ forceStatic: false, size: 32 }) })
        .setTimestamp();

    // Geri butonu
    const backRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sys_back_${guildId}`)
            .setLabel('Geri — Sistem Menüsü')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('↩️'),
        new ButtonBuilder()
            .setCustomId(`sys_home_${guildId}`)
            .setLabel('Ayarlar Paneli')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('🏠')
    );

    return { embeds: [embed], components: [backRow] };
}

export = { buildSystemMenuEmbed, buildSystemCategoryEmbed };
