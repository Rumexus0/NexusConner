const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('skip')
        .setDescription('Çalan şarkıyı atlar.'),
    async execute(interaction) {
        if (!interaction.guild) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu komut yalnızca bir sunucuda kullanılabilir!`, flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply();

        const musicHandler = interaction.client.musicHandler;
        const queue = musicHandler?.getQueue(interaction.guild.id);

        if (!queue || !queue.isPlaying) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda çalan bir şarkı yok!` });
        }

        const currentTrack = queue.current;
        const requesterId = currentTrack?.requestedBy?.id;

        // Şarkıyı yalnızca onu başlatan kişi atlayabilir
        if (requesterId && interaction.user.id !== requesterId) {
            return interaction.editReply({
                content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca şarkıyı açan kişi (<@${requesterId}>) atlayabilir! Başkasının çalan şarkısını atlayamazsınız.`
            });
        }

        musicHandler.skip(interaction.guild.id);

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setDescription(`${EMOJIS.SKIP} **[${currentTrack?.title}](${currentTrack?.url})** atlandı!`);

        await interaction.editReply({ embeds: [embed] });
    }
};