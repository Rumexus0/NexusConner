import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { AudioPlayerStatus } from '@discordjs/voice';
import EMOJIS = require('../../../utils/emojis');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('pause')
        .setDescription('Çalan şarkıyı duraklatır.'),
    async execute(interaction: any) {
        if (!interaction.guild) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu komut yalnızca bir sunucuda kullanılabilir!`, flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const musicHandler = interaction.client.musicHandler;
        const queue = musicHandler?.getQueue(interaction.guild.id);

        if (!queue || !queue.isPlaying) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda çalan bir şarkı yok!` });
        }

        if (queue.audioPlayer?.state?.status === AudioPlayerStatus.Paused) {
            return interaction.editReply({ content: `${EMOJIS.PAUSE} Müzik zaten duraklatılmış! Devam ettirmek için /resume kullanın.` });
        }

        const requesterId = queue.current?.requestedBy?.id;
        if (requesterId && interaction.user.id !== requesterId) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca şarkıyı açan kişi (<@${requesterId}>) duraklatabilir!` });
        }

        musicHandler.pause(interaction.guild.id);

        const embed = new EmbedBuilder()
            .setColor(0xFFA500)
            .setDescription(`${EMOJIS.PAUSE} **${queue.current?.title}** duraklatıldı.`);

        await interaction.editReply({ embeds: [embed] });
    }
};