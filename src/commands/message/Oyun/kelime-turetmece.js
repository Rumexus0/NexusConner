const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'kelime-turetmece',
    description: 'Kelime türetmece oyun kanalını ayarlar veya kapatır.',
    usage: '<#kanal/kapat>',
    aliases: ['kelimetüretmece', 'kt', 'kelime'],
    category: 'Ayarlar',
    async execute(message, args) {
        // Sadece yöneticiler kullanabilir
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Yönetici** yetkisine sahip olmalısınız.`);
        }

        const param = args[0]?.toLowerCase();

        if (param === 'kapat' || param === 'sıfırla' || param === 'kaldır') {
            db.deleteKelimeOyun(message.guild.id);
            return message.reply(`${EMOJIS.SUCCESS} Kelime türetmece oyunu bu sunucuda başarıyla kapatıldı ve veriler temizlendi.`);
        }

        const channel = message.mentions.channels.first();

        if (!channel) {
            return message.reply(`${EMOJIS.ERROR} Kullanım: \`.kelime-turetmece #kanal\` veya \`.kelime-turetmece kapat\``);
        }

        if (!channel.isTextBased()) {
            return message.reply(`${EMOJIS.ERROR} Lütfen geçerli bir metin kanalı etiketleyin.`);
        }

        db.setKelimeOyunKanal(message.guild.id, channel.id);
        db.resetKelimeOyunVeri(message.guild.id); // Yeni kanal ayarlandığında önceki oyun verilerini sıfırla

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('🎮 Kelime Türetmece Ayarlandı')
            .setDescription(`Kelime türetmece kanalı başarıyla ${channel} olarak ayarlandı!\n\n**Kurallar:**\n1. Kelime, bir önceki kelimenin son harfi ile başlamalıdır.\n2. Daha önce yazılmış kelimeler kullanılamaz.\n3. Aynı kişi art arda kelime yazamaz.\n4. Kelimeler tek kelimelik olmalıdır (boşluk içeremez).\n\nOyunu başlatmak için kanala rastgele bir kelime yazabilirsiniz!`)
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }
};
