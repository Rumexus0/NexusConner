const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('shuffle')
        .setDescription('Sıradaki şarkıları rastgele karıştırır.'),
    async execute(interaction) {
        if (!interaction.guild) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu komut yalnızca bir sunucuda kullanılabilir!`, flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const musicHandler = interaction.client.musicHandler;
        const queue = musicHandler?.getQueue(interaction.guild.id);

        if (!queue || !queue.isPlaying) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda çalan bir şarkı yok!` });
        }

        if (queue.tracks.length < 2) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Karıştırmak için sırada en az 2 şarkı olmalı!` });
        }

        musicHandler.shuffle(interaction.guild.id);

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setDescription(`${EMOJIS.SHUFFLE} **${queue.tracks.length} şarkı** karıştırıldı!`);

        await interaction.editReply({ embeds: [embed] });
    }
};