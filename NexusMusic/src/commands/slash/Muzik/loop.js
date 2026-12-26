const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('loop')
        .setDescription('Tekrar modunu değiştirir.')
        .addStringOption(option =>
            option.setName('mod')
                .setDescription('Tekrar modu')
                .setRequired(true)
                .addChoices(
                    { name: 'Kapalı', value: 'off' },
                    { name: 'Şarkı Tekrar', value: 'track' },
                    { name: 'Sıra Tekrar', value: 'queue' }
                )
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

        const mode = interaction.options.getString('mod');
        let text = '';

        if (mode === 'track') {
            // Eğer zaten şarkı tekrar açıksa kapat
            if (queue.loop) {
                queue.loop = false;
                text = `${EMOJIS.ERROR} Şarkı tekrar modu kapatıldı.`;
            } else {
                queue.loop = true;
                queue.loopQueue = false;
                text = `${EMOJIS.LOOP} Şarkı tekrar modu açıldı.`;
            }
        } else if (mode === 'queue') {
            if (queue.loopQueue) {
                queue.loopQueue = false;
                text = `${EMOJIS.ERROR} Sıra tekrar modu kapatıldı.`;
            } else {
                queue.loopQueue = true;
                queue.loop = false;
                text = `${EMOJIS.LOOP} Sıra tekrar modu açıldı.`;
            }
        } else {
            queue.loop = false;
            queue.loopQueue = false;
            text = `${EMOJIS.ERROR} Tekrar modu kapatıldı.`;
        }

        const embed = new EmbedBuilder().setColor(0x1DB954).setDescription(text);
        await interaction.editReply({ embeds: [embed] });
    }
};