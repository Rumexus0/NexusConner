const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const db = require('../../../handlers/databaseHandler');
const { formatNumberTR, renderUserStatsCard } = require('../../../utils/canvasRenderer');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('mesaj')
        .setDescription('Kullanıcının mesaj istatistiklerini gösterir')
        .addUserOption(opt => opt.setName('kullanici').setDescription('İstatistiklerini görmek istediğiniz kullanıcı')),

    async execute(interaction) {
        await interaction.deferReply();
        const target = interaction.options.getUser('kullanici') || interaction.user;
        const guildId = interaction.guild.id;

        const total = db.getMessageActivity(guildId, target.id, null);
        const day30 = db.getMessageActivity(guildId, target.id, 30);
        const day7  = db.getMessageActivity(guildId, target.id, 7);
        const rankData = db.getMessageRank(guildId, target.id, null);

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
            total: { value: total.total_count || 0, formatted: formatNumberTR(total.total_count) },
            day30: { value: day30.total_count || 0, formatted: formatNumberTR(day30.total_count) },
            day7:  { value: day7.total_count || 0,  formatted: formatNumberTR(day7.total_count) }
        };

        const imageBuffer = await renderUserStatsCard({
            displayName,
            avatarURL,
            rank: rankData.rank || '?',
            typeStr: 'MESAJ',
            accentColor: '#5865F2',
            stats
        });

        const attachment = new AttachmentBuilder(imageBuffer, { name: 'mesaj-stats.png' });
        return interaction.editReply({ files: [attachment] });
    }
};
