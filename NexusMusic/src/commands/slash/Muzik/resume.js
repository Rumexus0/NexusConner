const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { AudioPlayerStatus } = require('@discordjs/voice');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('resume')
        .setDescription('Duraklatılmış müziği devam ettirir.'),
    async execute(interaction) {
        if (!interaction.guild) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu komut yalnızca bir sunucuda kullanılabilir!`, flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const musicHandler = interaction.client.musicHandler;
        const queue = musicHandler?.getQueue(interaction.guild.id);

        if (!queue) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda aktif bir müzik oturumu yok!` });
        }

        if (queue.audioPlayer?.state?.status !== AudioPlayerStatus.Paused) {
            return interaction.editReply({ content: `${EMOJIS.PLAY} Müzik zaten çalıyor!` });
        }

        const requesterId = queue.current?.requestedBy?.id;
        if (requesterId && interaction.user.id !== requesterId) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca şarkıyı açan kişi (<@${requesterId}>) devam ettirebilir!` });
        }

        musicHandler.resume(interaction.guild.id);

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setDescription(`${EMOJIS.PLAY} **${queue.current?.title}** devam ediyor!`);

        await interaction.editReply({ embeds: [embed] });
    }
};