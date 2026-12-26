const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('remove')
        .setDescription('Sıradan belirtilen şarkıyı siler.')
        .addIntegerOption(option => 
            option.setName('numara')
                .setDescription('Silmek istediğiniz şarkının sıradaki numarası')
                .setMinValue(1)
                .setRequired(true)
        ),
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

        const index = interaction.options.getInteger('numara') - 1;
        
        if (index < 0 || index >= queue.tracks.length) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Geçerli bir numara girin! (1-${queue.tracks.length})` });
        }

        const track = musicHandler.removeTrack(interaction.guild.id, index);

        if (!track) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Şarkı silinirken bir hata oluştu.` });
        }

        const embed = new EmbedBuilder()
            .setColor(0xFF6B6B)
            .setDescription(`${EMOJIS.TRASH} **${track.title}** sıradan kaldırıldı.`);

        await interaction.editReply({ embeds: [embed] });
    }
};