const { PermissionsBitField, EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    name: 'slowmod',
    description: 'Kanalda slowmode (yavaş mod) ayarlar',
    usage: `.slowmod <saniye> veya .slowmod kapat`,
    category: 'Moderasyon',
    permissions: ['ManageChannels'],

    async execute(message, args) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
                const noPermEmbed = new EmbedBuilder()
                    .setColor(0xff0000)
                    .setTitle('❌ Yetkin Yok!')
                    .setDescription('Bu komutu kullanmak için **Kanalları Yönet** yetkisine sahip olmalısın!')
                    .setFooter({ text: 'Yetki hatası' });

                return message.reply({ embeds: [noPermEmbed] });
            }

            // Argüman kontrolü
            if (!args[0]) {
                const currentSlowmode = message.channel.rateLimitPerUser;
                const embed = new EmbedBuilder()
                    .setColor(0x3498db)
                    .setTitle('⏱️ Mevcut Slowmode')
                    .setDescription(`**${message.channel.name}** kanalının slowmode süresi: **${currentSlowmode} saniye**`)
                    .addFields(
                        { name: `${EMOJIS.INFO} Kullanım`, value: '`.slowmod <saniye>` - Slowmode ayarla\n`.slowmod kapat` - Slowmode kapat', inline: false },
                        { name: `${EMOJIS.EDIT} Not`, value: '• En fazla 21600 saniye (6 saat)\n• 0 = Slowmode kapalı', inline: false }
                    )
                    .setFooter({ text: `Komut: ${message.author.tag}` });

                return message.reply({ embeds: [embed] });
            }

            // "kapat" argümanı
            if (args[0].toLowerCase() === 'kapat') {
                await message.channel.setRateLimitPerUser(0);

                const embed = new EmbedBuilder()
                    .setColor(0x00ff00)
                    .setTitle('✅ Slowmode Kapatıldı!')
                    .setDescription(`**${message.channel.name}** kanalında slowmode kapatıldı.`)
                    .addFields(
                        { name: `${EMOJIS.USER} Ayarlayan`, value: message.author.tag, inline: true },
                        { name: `${EMOJIS.CHART} Durum`, value: 'Kapalı', inline: true }
                    )
                    .setFooter({ text: 'Artık herkes normal şekilde mesaj atabilir' })
                    .setTimestamp();

                return message.reply({ embeds: [embed] });
            }

            // Sayı kontrolü
            const seconds = parseInt(args[0]);
            if (isNaN(seconds) || seconds < 0 || seconds > 21600) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xff0000)
                    .setTitle('❌ Geçersiz Süre!')
                    .setDescription('Lütfen 0 ile 21600 arasında bir sayı girin! (maksimum 6 saat)')
                    .addFields(
                        { name: `${EMOJIS.EDIT} Örnekler`, value: `\`${message.prefix || '.'}slowmod 10\` - 10 saniye\n\`${message.prefix || '.'}slowmod 300\` - 5 dakika\n\`${message.prefix || '.'}slowmod 0\` - Kapat`, inline: false }
                    );

                return message.reply({ embeds: [errorEmbed] });
            }

            // Slowmode ayarla
            await message.channel.setRateLimitPerUser(seconds);

            // Embed oluştur
            const embed = new EmbedBuilder()
                .setColor(0x00ff00)
                .setTitle('✅ Slowmode Ayarlandı!')
                .setDescription(`**${message.channel.name}** kanalında slowmode ayarlandı.`)
                .addFields(
                    { name: `${EMOJIS.CLOCK} Süre`, value: `${seconds} saniye`, inline: true },
                    { name: `${EMOJIS.USER} Ayarlayan`, value: message.author.tag, inline: true },
                    { name: `${EMOJIS.CHART} Durum`, value: seconds > 0 ? 'Açık' : 'Kapalı', inline: true }
                );

            // Ek bilgiler
            if (seconds > 0) {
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
            }

            embed.setFooter({ text: 'Slowmode Sistemi' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Slowmod komutu hatası:', error);

            const errorEmbed = new EmbedBuilder()
                .setColor(0xff0000)
                .setTitle('❌ Hata!')
                .setDescription('Slowmode ayarlanırken bir hata oluştu!')
                .addFields(
                    { name: `${EMOJIS.SETTINGS} Sebep`, value: '• Botun yeterli yetkisi olmayabilir\n• Kanal özel olabilir\n• Sunucu sınırlaması olabilir', inline: false }
                );

            message.reply({ embeds: [errorEmbed] });
        }
    }
};