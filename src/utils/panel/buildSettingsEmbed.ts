import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, type Guild, type User } from 'discord.js';
import EMOJIS = require('../emojis');
import db = require('../../handlers/databaseHandler');

/**
 * Ayarlar Paneli (Katman 2) — Embed + Toggle Butonları + Dropdown'lar
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').User} user
 * @returns {{embeds: EmbedBuilder[], components: ActionRowBuilder[]}}
 */
function buildSettingsEmbed(guild: Guild, user: User) {
    const settings = db.getGuildSettings(guild.id);
    const guildId = guild.id;

    // Ayar satırı oluşturucu
    const line = (enabled: unknown, label: string, value?: string | null) => {
        const icon = enabled ? '<:nc_success:1586389522743164950>' : '<:nc_error:1586389445400076321>';
        return value !== undefined && value !== null
            ? `${icon} **${label}:** ${value}`
            : `${icon} **${label}**`;
    };

    // Galeri kanallarını parse et
    let galleryIds = [];
    try { galleryIds = JSON.parse(settings.gallery_channel_ids || '[]'); } catch (e) {}
    
    // Yasaklı kanalları parse et
    let bannedChIds = [];
    try { bannedChIds = JSON.parse(settings.banned_channel_ids || '[]'); } catch (e) {}

    // Yasaklı komutları parse et
    let bannedCmds = [];
    try { bannedCmds = JSON.parse(settings.banned_command_names || '[]'); } catch (e) {}

    const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({
            name: `${user.username} kullanıcısının sunucusu Ayarları`,
            iconURL: user.displayAvatarURL({ forceStatic: false })
        })
        .setThumbnail(guild.iconURL({ forceStatic: false, size: 128 }))
        .addFields(
            {
                name: `${EMOJIS.SETTINGS} Genel Ayarlar`,
                value: [
                    line(settings.prefix_enabled, 'Prefix', `\`${settings.prefix_value || '.'}\``),
                    line(settings.member_goal_enabled, 'Üye Hedef', `\`${settings.member_goal_value}\``),
                    line(settings.nickname_fix_enabled, 'İsim Düzeltme'),
                    line(settings.auto_role_enabled, 'Oto Rol', settings.auto_role_id ? `<@&${settings.auto_role_id}>` : '`Atanmamış`'),
                    line(settings.suggestion_channel_enabled, 'Öneri Kanalı', settings.suggestion_channel_id ? `<#${settings.suggestion_channel_id}>` : '`Atanmamış`'),
                    line(settings.gallery_channels_enabled, 'Galeri Kanalları', `\`${galleryIds.length} kanal\``)
                ].join('\n'),
                inline: false
            },
            {
                name: `${EMOJIS.SETTINGS} Komut Ayarları`,
                value: [
                    line(settings.banned_channels_enabled, 'Yasaklı Kanallar', `\`${bannedChIds.length} kanal\``),
                    line(settings.banned_commands_enabled, 'Yasaklı Komutlar', `\`${bannedCmds.length} komut\``)
                ].join('\n'),
                inline: false
            }
        )
        .setFooter({ text: `${guild.name} • Ayarlar Paneli`, iconURL: guild.iconURL({ size: 32 }) ?? undefined })
        .setTimestamp();

    // --- ROW 1: Toggle Butonları (Genel Ayarlar - ilk 5) ---
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_prefix_enabled`)
            .setLabel('Prefix')
            .setStyle(settings.prefix_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.EDIT}`),
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_member_goal_enabled`)
            .setLabel('Üye Hedef')
            .setStyle(settings.member_goal_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.TARGET}`),
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_nickname_fix_enabled`)
            .setLabel('İsim Düzeltme')
            .setStyle(settings.nickname_fix_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.EDIT}`),
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_auto_role_enabled`)
            .setLabel('Oto Rol')
            .setStyle(settings.auto_role_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.BOT}`),
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_suggestion_channel_enabled`)
            .setLabel('Öneri')
            .setStyle(settings.suggestion_channel_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.IDEA}`)
    );

    // --- ROW 2: Toggle Butonları (Galeri + Komut Ayarları) ---
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_gallery_channels_enabled`)
            .setLabel('Galeri')
            .setStyle(settings.gallery_channels_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji('🖼️'),
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_banned_channels_enabled`)
            .setLabel('Y. Kanallar')
            .setStyle(settings.banned_channels_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.BAN}`),
        new ButtonBuilder()
            .setCustomId(`settings_toggle_${guildId}_banned_commands_enabled`)
            .setLabel('Y. Komutlar')
            .setStyle(settings.banned_commands_enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.BAN}`)
    );

    // --- ROW 3: Sistem Ayarları ve Ayarlar Dropdown ---
    const categorySelect = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`sys_menu_${guildId}`)
            .setPlaceholder('📂 Sistem Ayarları — Kategori seçin...')
            .addOptions([
                { label: 'Genel', value: 'genel', emoji: `${EMOJIS.SETTINGS}`, description: 'Genel sunucu ayarları' },
                { label: 'Moderasyon', value: 'mod', emoji: `${EMOJIS.SHIELD}`, description: 'Moderasyon sistemi ayarları' },
                { label: 'Ekonomi', value: 'ekonomi', emoji: `${EMOJIS.COIN}`, description: 'Ekonomi sistemi ayarları' },
                { label: 'Koruma', value: 'koruma', emoji: `${EMOJIS.LOCK}`, description: 'Koruma sistemi ayarları' },
                { label: 'Level', value: 'level', emoji: `${EMOJIS.TREND}`, description: 'Level sistemi ayarları' },
                { label: 'Ticket', value: 'ticket', emoji: `${EMOJIS.TICKET}`, description: 'Ticket sistemi ayarları' },
                { label: 'Tepki Rol', value: 'tepki_rol', emoji: `${EMOJIS.MASK}`, description: 'Tepki rol sistemi ayarları' },
                { label: 'Otorol', value: 'otorol', emoji: `${EMOJIS.BOT}`, description: 'Otorol sistemi ayarları' },
                { label: 'İstatistik', value: 'istatistik', emoji: `${EMOJIS.CHART}`, description: 'İstatistik sistemi ayarları' }
            ])
    );

    // --- ROW 4: Alt butonlar ---
    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`settings_refresh_${guildId}`)
            .setLabel('Menüyü Güncelle')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.REFRESH}`),
        new ButtonBuilder()
            .setCustomId(`settings_delete_${guildId}`)
            .setLabel('Sil')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(`${EMOJIS.TRASH}`),
        new ButtonBuilder()
            .setCustomId(`settings_logs_${guildId}`)
            .setLabel('Logları Ayarla')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(`${EMOJIS.LIST}`)
    );

    return { embeds: [embed], components: [row1, row2, categorySelect, actionRow] };
}

export = buildSettingsEmbed;
