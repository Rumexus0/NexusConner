const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const db = require('../../../handlers/databaseHandler');
const { formatDuration } = require('../../../utils/timeRangeHelper');
const { renderUserStatsCard } = require('../../../utils/canvasRenderer');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('ses')
        .setDescription('Kullanıcının ses istatistiklerini gösterir')
        .addUserOption(opt => opt.setName('kullanici').setDescription('İstatistiklerini görmek istediğiniz kullanıcı')),

    async execute(interaction) {
        await interaction.deferReply();
        const target = interaction.options.getUser('kullanici') || interaction.user;
        const guildId = interaction.guild.id;

        const total = db.getVoiceActivity(guildId, target.id, null);
        const day30 = db.getVoiceActivity(guildId, target.id, 30);
        const day7  = db.getVoiceActivity(guildId, target.id, 7);
        const rankData = db.getVoiceRank(guildId, target.id, null);

        let displayName = target.displayName || target.username;
        let avatarURL = target.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true });
        
        try {
            const member = interaction.guild.members.cache.get(target.id);
            if (member) {
                displayName = member.displayName;
                avatarURL = member.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true });
            }
        } catch {}

        const stats = {
            total: { value: total.total_seconds || 0, formatted: formatDuration(total.total_seconds) },
            day30: { value: day30.total_seconds || 0, formatted: formatDuration(day30.total_seconds) },
            day7:  { value: day7.total_seconds || 0,  formatted: formatDuration(day7.total_seconds) }
        };

        const imageBuffer = await renderUserStatsCard({
            displayName,
            avatarURL,
            rank: rankData.rank || '?',
            typeStr: 'SES',
            accentColor: '#9B59B6',
            stats
        });

        const attachment = new AttachmentBuilder(imageBuffer, { name: 'ses-stats.png' });
        return interaction.editReply({ files: [attachment] });
    }
};
