import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, type Guild, type User } from 'discord.js';
import EMOJIS = require('../emojis');
import db = require('../../handlers/databaseHandler');

interface LogTypeEntry {
    name: string;
    emoji: string;
    cat: 'mod' | 'genel';
    get: (g: string) => string | null | undefined;
    set: (g: string, c: string) => unknown;
    del: (g: string) => unknown;
}

// Mevcut log-ayarla.js'deki logsMap yapısını yeniden kullanıyoruz
const LOG_TYPES: Record<string, LogTypeEntry> = {
    ban:    { name: 'Ban Log',        emoji: `${EMOJIS.HAMMER}`, cat: 'mod',   get: (g) => db.getBanLogChannel(g)?.log_channel_id,           set: (g, c) => db.setBanLogChannel(g, c),   del: (g) => db.deleteBanLogChannel(g) },
    mute:   { name: 'Mute Log',       emoji: `${EMOJIS.MUTE}`, cat: 'mod',   get: (g) => db.getMuteSettings(g)?.log_channel_id,            set: (g, c) => db.setMuteLogChannel(g, c),  del: (g) => db.setMuteLogChannel(g, null) },
    jail:   { name: 'Jail Log',       emoji: '⛓️', cat: 'mod',   get: (g) => db.getJailLogChannel(g)?.log_channel_id,          set: (g, c) => db.setJailLogChannel(g, c),  del: (g) => db.deleteJailLogChannel(g) },
    kick:   { name: 'Kick Log',       emoji: '👢', cat: 'mod',   get: (g) => db.getKickLogChannel(g)?.log_channel_id,          set: (g, c) => db.setKickLogChannel(g, c),  del: (g) => db.deleteKickLogChannel(g) },
    mod:    { name: 'Mod Log',        emoji: `${EMOJIS.SHIELD}`, cat: 'mod',   get: (g) => db.getModLogChannel(g)?.log_channel_id,           set: (g, c) => db.setModLogChannel(g, c),   del: (g) => db.deleteModLogChannel(g) },
    koruma: { name: 'Koruma Log',     emoji: `${EMOJIS.LOCK}`, cat: 'genel', get: (g) => db.getKorumaSettings(g)?.log_channel_id,          set: (g, c) => { db.setKorumaLogChannel(g, c); db.setKorumaEnabled(g, true); }, del: (g) => db.resetKorumaLogChannel(g) },
    ticket: { name: 'Ticket Log',     emoji: `${EMOJIS.TICKET}`, cat: 'genel', get: (g) => db.getTicketLogChannel(g)?.log_channel_id,        set: (g, c) => db.setTicketLogChannel(g, c), del: (g) => db.deleteTicketLogChannel(g) },
    komut:  { name: 'Komut Log',      emoji: '⌨️', cat: 'genel', get: (g) => db.getKomutLogChannel(g)?.log_channel_id,         set: (g, c) => db.setKomutLogChannel(g, c), del: (g) => db.deleteKomutLogChannel(g) },
    rol:    { name: 'Rol Log',        emoji: `${EMOJIS.MASK}`, cat: 'genel', get: (g) => db.getRolLogChannel(g)?.log_channel_id,           set: (g, c) => db.setRolLogChannel(g, c),   del: (g) => db.deleteRolLogChannel(g) },
    uyari:  { name: 'Uyarı Log',      emoji: `${EMOJIS.WARN}`, cat: 'genel', get: (g) => db.getUyariLogChannel(g)?.log_channel_id,         set: (g, c) => { db.setUyariLogChannel(g, c); db.setUyariLogEnabled(g, true); }, del: (g) => db.deleteUyariLogChannel(g) },
    mesaj:  { name: 'Mesaj Log',      emoji: `${EMOJIS.CHAT}`, cat: 'genel', get: (g) => db.getMesajLogChannel(g)?.log_channel_id,         set: (g, c) => db.setMesajLogChannel(g, c), del: (g) => db.deleteMesajLogChannel(g) },
    profil: { name: 'Profil Log',     emoji: `${EMOJIS.USER}`, cat: 'genel', get: (g) => db.getProfilLogChannel(g)?.log_channel_id,        set: (g, c) => db.setProfilLogChannel(g, c), del: (g) => db.deleteProfilLogChannel(g) },
    ses:    { name: 'Ses Log',        emoji: '<:nc_mic:1586395797212233808>', cat: 'genel', get: (g) => db.getSesLogChannel(g)?.log_channel_id,           set: (g, c) => db.setSesLogChannel(g, c),   del: (g) => db.deleteSesLogChannel(g) },
    kanal:  { name: 'Kanal Log',      emoji: `${EMOJIS.FOLDER}`, cat: 'genel', get: (g) => db.getKanalLogChannel(g)?.log_channel_id,         set: (g, c) => db.setKanalLogChannel(g, c), del: (g) => db.deleteKanalLogChannel(g) },
    uye:    { name: 'Üye Log',        emoji: '<:nc_download:1586817940295127092>', cat: 'genel', get: (g) => db.getUyeLogChannel(g)?.log_channel_id,           set: (g, c) => db.setUyeLogChannel(g, c),   del: (g) => db.deleteUyeLogChannel(g) },
    otorol: { name: 'Otorol Log',     emoji: `${EMOJIS.BOT}`, cat: 'genel', get: (g) => db.getOtorolLogChannel(g)?.log_channel_id,        set: (g, c) => db.setOtorolLogChannel(g, c), del: (g) => db.deleteOtorolLogChannel(g) },
    durum:  { name: 'Durum Log',      emoji: `${EMOJIS.DOT_GREEN}`, cat: 'genel', get: (g) => db.getDurumLogChannel(g)?.log_channel_id,         set: (g, c) => db.setDurumLogChannel(g, c), del: (g) => db.deleteDurumLogChannel(g) },
    tepki:  { name: 'Tepki Log',      emoji: '👍', cat: 'genel', get: (g) => db.getTepkiLogChannel(g)?.log_channel_id,         set: (g, c) => db.setTepkiLogChannel(g, c), del: (g) => db.deleteTepkiLogChannel(g) }
};

/**
 * Log Ayarları Paneli (Katman 4) — Embed + Log Türleri Dropdown + Butonlar
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').User} user
 * @returns {{embeds: EmbedBuilder[], components: ActionRowBuilder[]}}
 */
function buildLogSettingsEmbed(guild: Guild, user: User) {
    const guildId = guild.id;

    // Mod Logları
    let modText = '';
    for (const key in LOG_TYPES) {
        if (LOG_TYPES[key].cat === 'mod') {
            const log = LOG_TYPES[key];
            const chId = log.get(guildId);
            const status = chId ? `<:nc_dot_green:1586389435451445310> <#${chId}>` : '🔘 `Deaktif`';
            modText += `● ${log.emoji} **${log.name}:** ${status}\n`;
        }
    }

    const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
            name: `${guild.name} — Log Ayarları`,
            iconURL: guild.iconURL({ forceStatic: false }) ?? undefined
        })
        .setDescription(`${EMOJIS.SHIELD} **Moderasyon Logları:**\n\n${modText}\n${EMOJIS.LIST} **Genel Loglar:**`)
        .setFooter({
            text: `Ayarlayan: ${user.tag} | Son güncelleme: ${new Date().toLocaleString('tr-TR')}`,
            iconURL: user.displayAvatarURL({ forceStatic: false })
        })
        .setTimestamp();

    // Genel logları field olarak ekle
    for (const key in LOG_TYPES) {
        if (LOG_TYPES[key].cat === 'genel') {
            const log = LOG_TYPES[key];
            const chId = log.get(guildId);
            const status = chId ? `<:nc_dot_green:1586389435451445310> <#${chId}>` : '🔘 `Deaktif`';
            embed.addFields({
                name: `${log.emoji} ${log.name}`,
                value: status,
                inline: true
            });
        }
    }

    // Log türü seçme dropdown'u
    const options = Object.keys(LOG_TYPES).map(key => ({
        label: LOG_TYPES[key].name,
        value: key,
        emoji: LOG_TYPES[key].emoji,
        description: `${LOG_TYPES[key].name} kanalını ayarla veya sıfırla`
    }));

    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`log_panel_type_${guildId}`)
            .setPlaceholder('📋 Ayarlamak istediğiniz log türünü seçin...')
            .addOptions(options)
    );

    // Butonlar
    const buttonRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`log_panel_refresh_${guildId}`)
            .setLabel('Menüyü Güncelle')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.REFRESH}`),
        new ButtonBuilder()
            .setCustomId(`log_panel_auto_${guildId}`)
            .setLabel('Log Kanallarını Kur')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('#️⃣'),
        new ButtonBuilder()
            .setCustomId(`log_panel_remove_${guildId}`)
            .setLabel('Logları Kaldır')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(`${EMOJIS.TRASH}`),
        new ButtonBuilder()
            .setCustomId(`log_panel_back_${guildId}`)
            .setLabel('Geri')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('↩️')
    );

    return { embeds: [embed], components: [selectMenu, buttonRow] };
}

export = { buildLogSettingsEmbed, LOG_TYPES };
