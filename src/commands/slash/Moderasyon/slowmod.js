const { SlashCommandBuilder, PermissionsBitField, EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('slowmod')
        .setDescription('Kanalda slowmode (yavaş mod) ayarlar')
        .addIntegerOption(option => 
            option.setName('saniye')
                .setDescription('Yavaş mod süresi (saniye). Kapatmak için 0 yazın.')
                .setRequired(false)
                .setMinValue(0)
                .setMaxValue(21600)
        ),

    async execute(interaction) {
        try {
            // Yetki kontrolü
            if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
                const noPermEmbed = new EmbedBuilder()
                    .setColor(0xff0000)
                    .setTitle('❌ Yetkin Yok!')
                    .setDescription('Bu komutu kullanmak için **Kanalları Yönet** yetkisine sahip olmalısın!')
                    .setFooter({ text: 'Yetki hatası' });

                return interaction.reply({ embeds: [noPermEmbed], flags: 64 });
            }

            const seconds = interaction.options.getInteger('saniye');
            const channel = interaction.channel;

            // Eğer saniye belirtilmediyse mevcut slowmode durumunu göster
            if (seconds === null) {
                const currentSlowmode = channel.rateLimitPerUser;
                const embed = new EmbedBuilder()
                    .setColor(0x3498db)
                    .setTitle('⏱️ Mevcut Slowmode')
                    .setDescription(`**${channel.name}** kanalının slowmode süresi: **${currentSlowmode} saniye**`)
                    .addFields(
                        { name: `${EMOJIS.INFO} Kullanım`, value: '`/slowmod [saniye]` - Slowmode ayarla\nKapatmak için `saniye` parametresini `0` girin.', inline: false },
                        { name: `${EMOJIS.EDIT} Not`, value: '• En fazla 21600 saniye (6 saat)\n• 0 = Slowmode kapalı', inline: false }
                    )
                    .setFooter({ text: `Komut: ${interaction.user.tag}` });

                return interaction.reply({ embeds: [embed] });
            }

            // Kapatılmak isteniyorsa (saniye = 0)
            if (seconds === 0) {
                await channel.setRateLimitPerUser(0);

                const embed = new EmbedBuilder()
                    .setColor(0x00ff00)
                    .setTitle('✅ Slowmode Kapatıldı!')
                    .setDescription(`**${channel.name}** kanalında slowmode kapatıldı.`)
                    .addFields(
                        { name: `${EMOJIS.USER} Ayarlayan`, value: interaction.user.tag, inline: true },
                        { name: `${EMOJIS.CHART} Durum`, value: 'Kapalı', inline: true }
                    )
                    .setFooter({ text: 'Artık herkes normal şekilde mesaj atabilir' })
                    .setTimestamp();

                return interaction.reply({ embeds: [embed] });
            }

            // Slowmode ayarla
            await channel.setRateLimitPerUser(seconds);

            // Embed oluştur
            const embed = new EmbedBuilder()
                .setColor(0x00ff00)
                .setTitle('✅ Slowmode Ayarlandı!')
                .setDescription(`**${channel.name}** kanalında slowmode ayarlandı.`)
                .addFields(
                    { name: `${EMOJIS.CLOCK} Süre`, value: `${seconds} saniye`, inline: true },
                    { name: `${EMOJIS.USER} Ayarlayan`, value: interaction.user.tag, inline: true },
                    { name: `${EMOJIS.CHART} Durum`, value: 'Açık', inline: true }
                );

            // Ek bilgiler
            const minutes = Math.floor(seconds / 60);
            const remainingSeconds = seconds % 60;
            let timeText = `${seconds} saniye`;

            if (minutes > 0) {
                timeText = `${minutes} dakika`;
                if (remainingSeconds > 0) {
                    timeText += ` ${remainingSeconds} saniye`;
                }
            }

            embed.addFields(
                { name: `${EMOJIS.EDIT} Kullanıcı Başına`, value: `Her kullanıcı ${timeText} aralıklarla mesaj atabilir`, inline: false }
            );

            embed.setFooter({ text: 'Slowmode Sistemi' })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Slash slowmod komutu hatası:', error);

            const errorEmbed = new EmbedBuilder()
                .setColor(0xff0000)
                .setTitle('❌ Hata!')
                .setDescription('Slowmode ayarlanırken bir hata oluştu!')
                .addFields(
                    { name: `${EMOJIS.SETTINGS} Sebep`, value: '• Botun yeterli yetkisi olmayabilir\n• Kanal özel olabilir\n• Sunucu sınırlaması olabilir', inline: false }
                );

            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ embeds: [errorEmbed] });
            } else {
                await interaction.reply({ embeds: [errorEmbed], flags: 64 });
            }
        }
    }
};
