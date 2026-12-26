const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'tepki-log',
    description: 'Tepki log kanalını ayarlar.',
    usage: `.tepki-log #kanal`,
    category: 'moderasyon',
    aliases: ['tepkilog', 'reactionlog'],
    permissions: ['ManageGuild'],

    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            return message.reply({ content: `${EMOJIS.ERROR} Bu komutu kullanmak için **Sunucuyu Yönet** yetkisine sahip olmalısınız.` });
        }

        const channel = message.mentions.channels.first();

        if (!channel) {
            return message.reply({ content: `${EMOJIS.ERROR} Lütfen bir log kanalı etiketleyin. Kullanım: \`.tepki-log #kanal\`` });
        }

        try {
            db.setTepkiLogChannel(message.guild.id, channel.id);
            
            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle('✅ Tepki Log Kanalı Ayarlandı')
                .setDescription(`Tepki log kanalı başarıyla ${channel} olarak ayarlandı. Artık mesajlara atılan tepkiler bu kanala loglanacak.`)
                .setTimestamp();

            await message.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Tepki log ayarlama hatası:', error);
            message.reply({ content: `${EMOJIS.ERROR} Log kanalı ayarlanırken bir hata oluştu.` });
        }
    }
};
