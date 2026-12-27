import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'komutlar',
    description: 'Özel komut eklemek için öğretici rehber gösterir.',
    category: 'Bilgi',
    aliases: ['komut', 'özelkomutlar', 'ozelkomutlar'],
    usage: `.komutlar`,
    cooldown: 5,

    async execute(message: any, args: any) {
        const prefix = message.client.config?.bot?.prefix || '.';

        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setAuthor({
                name: '<:nc_book:1586395825846624327> Özel Komut Sistemi Rehberi',
                iconURL: message.client.user.displayAvatarURL()
            })
            .setDescription(`Sunucunuza özel rol veren komutlar oluşturabilirsiniz. Bu sayede belirlediğiniz komutla kullanıcılara kolayca rol verip alabilirsiniz.\n\nİşte özel komut eklemek ve yönetmek için kullanabileceğiniz adımlar:`)
            .addFields(
                {
                    name: `${EMOJIS.SPARKLE} 1. Özel Komut Oluşturma`,
                    value: `\`${prefix}komut-ekle <komut_ismi> @VerilecekRol\`\n**Örnek:** \`${prefix}komut-ekle vip @VIP Rolü\`\nBu işlemden sonra \`${prefix}vip @kullanıcı\` yazarak o kişiye VIP rolü verip geri alabilirsiniz.`,
                    inline: false
                },
                {
                    name: '🔐 2. Özel Komuta İzin Ekleme',
                    value: `Oluşturduğunuz komutu herkes kullanamaz. Sadece belirlediğiniz kişilerin kullanması için izin vermeniz gerekir.\n\`${prefix}komut-izin-ekle <komut_ismi> @kullanıcı\`\n**Örnek:** \`${prefix}komut-izin-ekle vip @Ahmet\`\nBu işlemle Ahmet kullanıcısı \`${prefix}vip\` komutunu kullanma yetkisine sahip olur.`,
                    inline: false
                },
                {
                    name: `${EMOJIS.LIST} 3. Mevcut Özel Komutları Görme`,
                    value: `\`${prefix}komutlar-genel\`\nSunucuda oluşturulan tüm özel komutları ve bu komutların kime hangi rolü verdiğini liste halinde görebilirsiniz.`,
                    inline: false
                },
                {
                    name: `${EMOJIS.TRASH} 4. Özel Komut Silme`,
                    value: `\`${prefix}komut-sil <komut_ismi>\`\n**Örnek:** \`${prefix}komut-sil vip\`\nOluşturduğunuz özel komutu tamamen siler ve kullanımını kapatır.`,
                    inline: false
                }
            )
            .setFooter({
                text: 'Not: Komutları oluşturmak ve yönetmek için "Rolleri Yönet" yetkisine sahip olmalısınız.',
                iconURL: message.author.displayAvatarURL({ dynamic: true })
            })
            .setTimestamp();

        return message.reply({ embeds: [embed] });
    }
};
