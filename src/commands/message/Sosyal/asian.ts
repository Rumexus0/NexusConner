import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'asian',
    description: 'Asyalı kızların estetik fotoğraf ve giflerini anında atar.',
    category: 'NSFW',
    usage: `.asian [aç/kapat/kanal aç/kanal kapat]`,
    aliases: ['asya', 'asyali', 'asianirl', 'asiangirl', 'koreli', 'japon'],
    cooldown: 3,

    async execute(message: any, args: any) {
        // Discord NSFW kanal kontrolü (Discord ToS & Güvenlik zorunluluğu)
        if (!message.channel.nsfw) {
            return message.reply('🔞 Bu komut yalnızca **NSFW (Yaş Kısıtlamalı)** olarak işaretlenmiş kanallarda kullanılabilir!');
        }

        // nsfw_settings kontrolü
        try {
            const setting = db.db.prepare('SELECT * FROM nsfw_settings WHERE guild_id = ? AND command_name = ?').get(message.guild.id, 'asian');
            if (setting) {
                if (setting.enabled === 0) {
                    return message.reply(`${EMOJIS.ERROR} Bu komut sunucu yöneticileri tarafından **kapatılmıştır**.`);
                }
                
                const exemptChannels = JSON.parse(setting.exempt_channels || '[]');
                if (exemptChannels.includes(message.channel.id) || (message.channel.parentId && exemptChannels.includes(message.channel.parentId))) {
                    return message.reply(`${EMOJIS.ERROR} Bu komut bu kanal için **kapatılmıştır**.`);
                }

                const allowedChannels = JSON.parse(setting.allowed_channels || '[]');
                if (allowedChannels.length > 0 && !allowedChannels.includes(message.channel.id) && !(message.channel.parentId && allowedChannels.includes(message.channel.parentId))) {
                    return message.reply(`${EMOJIS.ERROR} Bu komut sadece belirlenen özel kanallarda kullanılabilir.`);
                }
            }
        } catch (e) {
            console.error('NSFW settings check error (asian.js):', e);
        }

        try {
            message.channel.sendTyping().catch(() => {});
            const nsfwFetcher = require('../../../utils/nsfwFetcher');
            const imageUrl = await nsfwFetcher.getFastGif('asian');

            const titles = [
                'Göz Kamaştırıcı Asya Güzeli 🌸',
                `İşte Aradığın O Asyalı Zarafet ${EMOJIS.SPARKLE}`,
                'Uzak Doğu Esintisi... 🏮',
                'Kusursuz Kıvrımlar & Asya Cazibesi 💖',
                'Senin İçin Seçilmiş Özel Bir Kare 🌸',
                'Bu Güzelliğe Şapka Çıkarılır <:nc_crown:1586519860618207252>',
                'Gözlerini Alamazsın 👀',
                'Doğu\'nun En Tatlı Sürprizi 🎀',
                `Nefes Kesen Asya Estetiği ${EMOJIS.FIRE}`,
                'Nasıl Ama? Fazla İyi Değil Mi? 🥵'
            ];
            const randomTitle = titles[Math.floor(Math.random() * titles.length)];

            const embed = new EmbedBuilder()
                .setColor('#FF7597')
                .setTitle(randomTitle)
                .setImage(imageUrl)
                .setFooter({ text: `${message.author.username} tarafından istendi.`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Asian komutu hatası:', error);
            message.reply(`${EMOJIS.ERROR} Görsel çekilirken bir hata oluştu, lütfen daha sonra tekrar dene!`);
        }
    }
};
