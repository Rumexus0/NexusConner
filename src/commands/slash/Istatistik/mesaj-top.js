const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, PermissionFlagsBits } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');
const { TIME_RANGES, formatNumber } = require('../../../utils/timeRangeHelper');
const { renderLeaderboard, formatNumberTR } = require('../../../utils/canvasRenderer');
const { getEmoji } = require('../../../utils/statEmojis');

const PER_PAGE = 10;

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('mesaj-top')
        .setDescription('Mesaj liderlik tablosunu gösterir'),

    async execute(interaction) {
        await interaction.deferReply();
        const guildId = interaction.guild.id;
        const defaultRange = '7d';
        const days = TIME_RANGES[defaultRange].days;

        const result = await buildLeaderboard(interaction, guildId, days, 0, defaultRange);
        return interaction.editReply(result);
    }
};

/**
 * Leaderboard embed + canvas image + butonları oluşturur
 * @returns {Promise<Object>} - { embeds, files, components }
 */
async function buildLeaderboard(interaction, guildId, days, page, rangeKey) {
    const offset = page * PER_PAGE;
    const data = db.getMessageLeaderboard(guildId, days, PER_PAGE, offset);
    const totalUsers = db.getMessageLeaderboardCount(guildId, days);
    const totalPages = Math.max(1, Math.ceil(totalUsers / PER_PAGE));
    const range = TIME_RANGES[rangeKey];

    // Komutu kullanan kişinin istatistikleri
    const userActivity = db.getMessageActivity(guildId, interaction.user.id, days);
    const userRank = db.getMessageRank(guildId, interaction.user.id, days);
    const serverTotal = db.getMessageTotal(guildId, days);

    // ── Header Embed ──
    const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({
            name: `En çok mesajı olan ${PER_PAGE} kişi`,
            iconURL: interaction.guild.iconURL({ dynamic: true })
        })
        .setThumbnail(interaction.guild.iconURL({ dynamic: true, size: 256 }))
        .setTimestamp();

    // ── Canvas Image ──
    let files = [];
    if (data.length > 0) {
        // Kullanıcı bilgilerini çek
        const entries = await Promise.all(data.map(async (entry, i) => {
            const rank = offset + i + 1;
            let displayName = `Bilinmeyen Kullanıcı`;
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
                formattedValue: formatNumberTR(entry.total_count)
            };
        }));

        const imageBuffer = await renderLeaderboard({
            title: `MESAJ TOP`,
            entries,
            botName: interaction.client.user?.username || 'NexusBot',
            botVersion: 'v1.0.0'
        });

        const attachment = new AttachmentBuilder(imageBuffer, { name: 'mesaj-top.png' });
        files = [attachment];
        embed.setImage('attachment://mesaj-top.png');
    } else {
        embed.addFields({ name: '📭 Boş', value: 'Bu zaman aralığında veri bulunamadı.' });
    }

    // ── Components ──
    const components = buildComponents(interaction, page, totalPages, rangeKey, range);

    return { embeds: [embed], files, components };
}

/**
 * Select menü ve butonları oluşturur
 */
function buildComponents(interaction, page, totalPages, rangeKey, range) {
    const userId = interaction.user.id;
    const components = [];

    // Row 1: Zaman filtresi
    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`msg_top_range_${userId}`)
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

    // Row 2: Sayfalama butonları (⏪ ◀ Sayfa ▶ ⏩)
    components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`msg_top_first_${page}_${rangeKey}_${userId}`)
            .setEmoji('⏪')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page === 0),
        new ButtonBuilder()
            .setCustomId(`msg_top_prev_${page}_${rangeKey}_${userId}`)
            .setEmoji('◀️')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page === 0),
        new ButtonBuilder()
            .setCustomId(`msg_top_page_${page}_${rangeKey}_${userId}`)
            .setLabel(`Sayfa ${page + 1}/${totalPages}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId(`msg_top_next_${page}_${rangeKey}_${userId}`)
            .setEmoji('▶️')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page >= totalPages - 1),
        new ButtonBuilder()
            .setCustomId(`msg_top_last_${page}_${rangeKey}_${userId}`)
            .setEmoji('⏩')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page >= totalPages - 1)
    ));

    // Row 3: Aksiyon butonları
    components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`msg_top_self_${page}_${rangeKey}_${userId}`)
            .setLabel('Kendi Bilgilerini Gör')
            .setEmoji(`${EMOJIS.USER}`)
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`msg_top_reset_${page}_${rangeKey}_${userId}`)
            .setLabel('Verileri Sıfırla')
            .setEmoji(`${EMOJIS.TRASH}`)
            .setStyle(ButtonStyle.Danger)
    ));

    return components;
}

module.exports.buildLeaderboard = buildLeaderboard;
