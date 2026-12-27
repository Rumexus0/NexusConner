import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('queue')
        .setDescription('Şarkı sırasını gösterir.')
        .addIntegerOption(option => 
            option.setName('sayfa')
                .setDescription('Görüntülemek istediğiniz sayfa numarası')
                .setMinValue(1)
        ),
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

        const currentTrack = queue.current;
        const tracks = queue.tracks;

        const pageSize = 10;
        const page = interaction.options.getInteger('sayfa') || 1;
        const totalPages = Math.max(1, Math.ceil(tracks.length / pageSize));
        const currentPage = Math.min(page, totalPages);

        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize;
        const pageTracks = tracks.slice(start, end);

        let description = `**${EMOJIS.PLAYING} Şimdi Çalıyor:**\n[${currentTrack.title}](${currentTrack.url}) — \`${currentTrack.duration}\`\n\n`;

        if (tracks.length === 0) {
            description += `${EMOJIS.INFO} Sırada başka şarkı yok.`;
        } else {
            description += `**${EMOJIS.QUEUE} Sıradaki Şarkılar:**\n`;
            pageTracks.forEach((track: any, i: any) => {
                description += `\`${start + i + 1}.\` [${track.title}](${track.url}) — \`${track.duration}\`\n`;
            });
        }

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setAuthor({ name: `${interaction.guild.name} — Şarkı Sırası`, iconURL: interaction.guild.iconURL() })
            .setDescription(description)
            .setFooter({ text: `Sayfa ${currentPage}/${totalPages} | Toplam ${tracks.length} şarkı sırada` })
            .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
    }
};