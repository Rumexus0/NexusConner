import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');
import { TIME_RANGES, formatDuration } from '../../../utils/timeRangeHelper';
import { renderLeaderboard, formatNumberTR } from '../../../utils/canvasRenderer';
import { getEmoji } from '../../../utils/statEmojis';

const PER_PAGE = 10;

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('ses-top')
        .setDescription('Ses liderlik tablosunu gösterir'),

    async execute(interaction: any) {
        await interaction.deferReply();
        const guildId = interaction.guild.id;
        const defaultRange = '7d';
        const days = TIME_RANGES[defaultRange].days;

        const result = await buildLeaderboard(interaction, guildId, days, 0, defaultRange);
        return interaction.editReply(result);
    }
};

import { flushVoiceTimestamps } from '../../../events/voiceStateUpdate';

/**
 * Leaderboard embed + canvas image + butonları oluşturur
 */
async function buildLeaderboard(interaction: any, guildId: any, days: any, page: any, rangeKey: any) {
    try { flushVoiceTimestamps(); } catch (e) {}

    const offset = page * PER_PAGE;
    const data = db.getVoiceLeaderboard(guildId, days, PER_PAGE, offset);
    const totalUsers = db.getVoiceLeaderboardCount(guildId, days);
    const totalPages = Math.max(1, Math.ceil(totalUsers / PER_PAGE));
    const range = (TIME_RANGES as Record<string, any>)[rangeKey];

    // Komutu kullanan kişinin istatistikleri
    const userActivity = db.getVoiceActivity(guildId, interaction.user.id, days);
    const userRank = db.getVoiceRank(guildId, interaction.user.id, days);
    const serverTotal = db.getVoiceTotal(guildId, days);

    // ── Header Embed ──
    const embed = new EmbedBuilder()
        .setColor(0x9B59B6)
        .setAuthor({
            name: `En çok seste kalan ${PER_PAGE} kişi`,
            iconURL: interaction.guild.iconURL({ dynamic: true })
        })
        .setThumbnail(interaction.guild.iconURL({ dynamic: true, size: 256 }))
        .setTimestamp();

    // ── Canvas Image ──
    let files: any[] = [];
    if (data.length > 0) {
        const entries = await Promise.all(data.map(async (entry: any, i: any) => {
            const rank = offset + i + 1;
            let displayName = 'Bilinmeyen Kullanıcı';
            let avatarURL = null;

            try {
                const member = interaction.guild.members.cache.get(entry.user_id);
                if (member) {
                    displayName = member.displayName;
                    avatarURL = member.user.displayAvatarURL({ extension: 'png', size: 64, forceStatic: true });
                } else {
                    const user = await interaction.client.users.fetch(entry.user_id).catch(() => null);
                    if (user) {
                        displayName = user.displayName || user.username;
                        avatarURL = user.displayAvatarURL({ extension: 'png', size: 64, forceStatic: true });
                    }
                }
            } catch {}

            return {
                rank,
                displayName,
                avatarURL,
                formattedValue: formatDuration(entry.total_seconds)
            };
        }));

        const imageBuffer = await renderLeaderboard({
            title: `SES TOP`,
            entries,
            botName: interaction.client.user?.username || 'NexusBot',
            botVersion: 'v1.0.0'
        });

        const attachment = new AttachmentBuilder(imageBuffer, { name: 'ses-top.png' });
        files = [attachment];
        embed.setImage('attachment://ses-top.png');
    } else {
        embed.addFields({ name: '📭 Boş', value: 'Bu zaman aralığında veri bulunamadı.' });
    }

    // ── Components ──
    const components = buildComponents(interaction, page, totalPages, rangeKey, range);

    return { embeds: [embed], files, components };
}

function buildComponents(interaction: any, page: any, totalPages: any, rangeKey: any, range: any) {
    const userId = interaction.user.id;
    const components = [];

    // Row 1: Zaman filtresi
    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`voice_top_range_${userId}`)
        .setPlaceholder(`${range.emoji} ${range.label}`)
        .addOptions(Object.entries(TIME_RANGES)
            .filter(([key]) => key !== 'all')
            .map(([key, val]) => ({
                label: val.label,
                value: key,
                emoji: val.emoji,
                default: key === rangeKey
            }))
        );
    components.push(new ActionRowBuilder().addComponents(selectMenu));

    // Row 2: Sayfalama butonları
    components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`voice_top_first_${page}_${rangeKey}_${userId}`)
            .setEmoji('⏪')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page === 0),
        new ButtonBuilder()
            .setCustomId(`voice_top_prev_${page}_${rangeKey}_${userId}`)
            .setEmoji('◀️')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page === 0),
        new ButtonBuilder()
            .setCustomId(`voice_top_page_${page}_${rangeKey}_${userId}`)
            .setLabel(`Sayfa ${page + 1}/${totalPages}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId(`voice_top_next_${page}_${rangeKey}_${userId}`)
            .setEmoji('▶️')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page >= totalPages - 1),
        new ButtonBuilder()
            .setCustomId(`voice_top_last_${page}_${rangeKey}_${userId}`)
            .setEmoji('⏩')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page >= totalPages - 1)
    ));

    // Row 3: Aksiyon butonları
    components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`voice_top_self_${page}_${rangeKey}_${userId}`)
            .setLabel('Kendi Bilgilerini Gör')
            .setEmoji(`${EMOJIS.USER}`)
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`voice_top_reset_${page}_${rangeKey}_${userId}`)
            .setLabel('Verileri Sıfırla')
            .setEmoji(`${EMOJIS.TRASH}`)
            .setStyle(ButtonStyle.Danger)
    ));

    return components;
}

module.exports.buildLeaderboard = buildLeaderboard;
