const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('clear')
        .setDescription('Sıradaki tüm şarkıları temizler.'),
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

        if (queue.tracks.length === 0) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Sıra zaten boş!` });
        }

        const count = queue.tracks.length;
        musicHandler.clearQueue(interaction.guild.id);

        const embed = new EmbedBuilder()
            .setColor(0xFF6B6B)
            .setDescription(`${EMOJIS.TRASH} Sıradaki **${count}** şarkı temizlendi!`);

        await interaction.editReply({ embeds: [embed] });
    }
};