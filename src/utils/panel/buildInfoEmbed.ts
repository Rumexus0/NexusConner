import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ChannelType, ButtonBuilder, ButtonStyle, type Guild, type User } from 'discord.js';
import EMOJIS = require('../emojis');
import db = require('../../handlers/databaseHandler');

/**
 * Ana Ekran (Katman 1) — Sunucu Bilgileri Embed + "Genel" Dropdown
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').User} user - Komutu çalıştıran kullanıcı
 * @returns {Promise<{embeds: EmbedBuilder[], components: ActionRowBuilder[]}>}
 */
async function buildInfoEmbed(guild: Guild, user: User) {
    // Sunucu sahibini al
    const owner = await guild.fetchOwner().catch(() => null);

    // Kanal sayıları
    const channels = guild.channels.cache;
    const textChannels = channels.filter(c => c.type === ChannelType.GuildText).size;
    const voiceChannels = channels.filter(c => c.type === ChannelType.GuildVoice).size;
    const forumChannels = channels.filter(c => c.type === ChannelType.GuildForum).size;
    const announcementChannels = channels.filter(c => c.type === ChannelType.GuildAnnouncement).size;
    const categoryChannels = channels.filter(c => c.type === ChannelType.GuildCategory).size;
    const totalChannels = channels.size;

    // Üye istatistikleri
    const members = guild.members.cache;
    const botCount = members.filter(m => m.user.bot).size;
    const humanCount = members.filter(m => !m.user.bot).size;
    const onlineCount = members.filter(m => m.presence && m.presence.status !== 'offline').size;
    const offlineCount = members.size - onlineCount;
    const nicknameCount = members.filter(m => m.nickname !== null).size;

    // Sesteki üye sayısı
    let voiceMemberCount = 0;
    channels.filter(c => c.isVoiceBased()).forEach(c => {
        voiceMemberCount += c.members.filter(m => !m.user.bot).size;
    });

    // Ban sayısı
    let banCount: number | string = 0;
    try {
        const bans = await guild.bans.fetch();
        banCount = bans.size;
    } catch (e) {
        banCount = '?';
    }

    // Mute sayısı (aktif mute'lar)
    let muteCount = 0;
    try {
        muteCount = guild.members.cache.filter(m => m.isCommunicationDisabled()).size;
        if (muteCount === 0) {
            const activeMutes = db.db.prepare(`SELECT COUNT(*) as count FROM mute_infractions WHERE guild_id = ? AND active = 1`).get(guild.id);
            muteCount = activeMutes?.count || 0;
        }
    } catch (e) { muteCount = 0; }

    // Tutuklu sayısı (aktif jail'ler)
    let jailCount = 0;
    try {
        const jailRoleData = db.getJailRole(guild.id);
        if (jailRoleData && guild.roles.cache.has(jailRoleData.role_id)) {
            jailCount = guild.roles.cache.get(jailRoleData.role_id)?.members.size ?? 0;
        } else {
            const activeJails = db.db.prepare(`SELECT COUNT(*) as count FROM jail WHERE guild_id = ? AND active = 1`).get(guild.id);
            jailCount = activeJails?.count || 0;
        }
    } catch (e) { jailCount = 0; }

    // Emoji sayıları
    const emojis = guild.emojis.cache;
    const normalEmoji = emojis.filter(e => !e.animated).size;
    const animatedEmoji = emojis.filter(e => e.animated).size;

    // Shard bilgisi
    const shardId = guild.shard?.id ?? 0;
    const shardPing = guild.shard?.ping ?? guild.client.ws.ping;

    // Üye giriş istatistikleri
    let joinStats = { d1: 0, d7: 0, d14: 0, d30: 0, d90: 0, d150: 0 };
    try {
        joinStats = (db.getMemberJoinStats(guild.id) || joinStats) as typeof joinStats;
    } catch (e) {}

    const embed = new EmbedBuilder()
        .setColor(0x2ECC71)
        .setAuthor({ 
            name: `${guild.name} Sunucu bilgileri`, 
            iconURL: guild.iconURL({ forceStatic: false, size: 128 }) ?? undefined
        })
        .setThumbnail(guild.iconURL({ forceStatic: false, size: 256 }))
        .addFields(
            {
                name: `Kanallar [${totalChannels}]`,
                value: `<:metin_kanallari:1522213242338934916> ${textChannels} <:ses_kanallari:1522213285913428039> ${voiceChannels} <:kategoriler:1522213364552564856> ${categoryChannels} <:duyuru_kanallari:1522213410987704360> ${announcementChannels}`,
                inline: true
            },
            {
                name: 'Sunucu Sâhibi:',
                value: `<:kral:1522213023266246666> ${owner ? owner.user : 'Bilinmiyor'}`,
                inline: true
            },
            {
                name: 'Takma Adlı Üye Sayısı:',
                value: `<:nc_tag:1586395800223613181> ${nicknameCount}`,
                inline: true
            },
            {
                name: 'Sunucu Kuruluş:',
                value: `<:nc_calendar:1586389420800745574> <t:${Math.floor(guild.createdTimestamp / 1000)}:f>`,
                inline: true
            },
            {
                name: 'Yasaklı & Muteli & Tutuklu:',
                value: `<:ban:1522219130625982584> ${banCount} <:timeout:1521968717368397894> ${muteCount} <:jail:1521975973325574214> ${jailCount}`,
                inline: true
            },
            {
                name: 'Sunucu Shardı:',
                value: `<:online:1522213448765935766> ${shardId} (${shardPing}ms)`,
                inline: true
            },
            {
                name: 'Boost Sayısı:',
                value: `<:booster:1522213477370826772> ${guild.premiumSubscriptionCount || 0} <:member:1521966645734543570> ${guild.members.cache.filter(m => m.premiumSince).size}`,
                inline: true
            },
            {
                name: 'Sesteki Üye Sayısı:',
                value: `<:ses:1522213507314225152> ${voiceMemberCount}`,
                inline: true
            },
            {
                name: 'Rol Sayısı:',
                value: `<:toplam_rol:1522214370862694453> ${guild.roles.cache.size - 1}`,
                inline: true
            },
            {
                name: `Emoji Sayısı (${guild.emojis.cache.size})`,
                value: `<:emojiler:1522214856478953602> ${normalEmoji} <a:plusemojiler:1522214898145296485> ${animatedEmoji}`,
                inline: true
            },
            {
                name: `Tüm Kullanıcılar [${guild.memberCount}]`,
                value: `<:online:1522213448765935766> ${members.filter(m => m.presence?.status === 'online').size} <:idle:1522216093119283261> ${members.filter(m => m.presence?.status === 'idle').size} <:busy:1522216204792758505> ${members.filter(m => m.presence?.status === 'dnd').size} <:totalonline:1522216312481386546> ${onlineCount} <:offline:1522216383033774130> ${offlineCount} <:bots:1522216455725387837> ${botCount}`,
                inline: false
            },
            {
                name: `${EMOJIS.CHART} İstatistikler:`,
                value: [
                    `• <:nc_calendar:1586389420800745574> 150 Gün: **${joinStats.d150}** ${EMOJIS.USER}`,
                    `• <:nc_calendar:1586389420800745574> 90 Gün: **${joinStats.d90}** ${EMOJIS.USER}`,
                    `• <:nc_calendar:1586389420800745574> 30 Gün: **${joinStats.d30}** ${EMOJIS.USER}`,
                    `• <:nc_calendar:1586389420800745574> 14 Gün: **${joinStats.d14}** ${EMOJIS.USER}`,
                    `• <:nc_calendar:1586389420800745574> 7 Gün: **${joinStats.d7}** ${EMOJIS.USER}`,
                    `• <:nc_calendar:1586389420800745574> 1 Gün: **${joinStats.d1}** ${EMOJIS.USER}`
                ].join('\n'),
                inline: false
            }
        )
        .setFooter({ 
            text: `Sorgulayan: ${user.displayName}`, 
            iconURL: user.displayAvatarURL({ forceStatic: false }) 
        });

    if (guild.banner) {
        embed.setImage(guild.bannerURL({ size: 512 }));
    }

    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`panel_genel_${guild.id}`)
            .setPlaceholder('🏠 Genel')
            .addOptions([
                { label: 'Ayarlar', value: 'ayarlar', emoji: `${EMOJIS.SETTINGS}`, description: 'Sunucu ayarları panelini aç' }
            ])
    );

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`panel_banaffi_${guild.id}`)
            .setLabel('Ban Affı')
            .setEmoji(`${EMOJIS.USER}`)
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`panel_takmaad_${guild.id}`)
            .setLabel('Takma Adlarını Sıfırla')
            .setEmoji('🏷️')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`panel_uyegiris_${guild.id}`)
            .setLabel('Üye Girişleri')
            .setEmoji('🏠')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`panel_sil_${guild.id}`)
            .setLabel('Sil')
            .setEmoji(`${EMOJIS.TRASH}`)
            .setStyle(ButtonStyle.Danger)
    );

    return { embeds: [embed], components: [selectMenu, buttons] };
}

export = buildInfoEmbed;
