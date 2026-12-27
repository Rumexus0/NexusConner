import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import axios = require('axios');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'feet',
    description: 'Gerçek insan ayak fotoğrafı/gif i atar.',
    category: 'NSFW',
    usage: `.feet [aç/kapat/kanal aç/kanal kapat]`,
    aliases: ['ayak'],
    cooldown: 3,

    async execute(message: any, args: any) {
        // Discord NSFW kanal kontrolü (Discord ToS & Güvenlik zorunluluğu)
        if (!message.channel.nsfw) {
            return message.reply('🔞 Bu komut yalnızca **NSFW (Yaş Kısıtlamalı)** olarak işaretlenmiş kanallarda kullanılabilir!');
        }

        // nsfw_settings kontrolü
        try {
            const setting = db.db.prepare('SELECT * FROM nsfw_settings WHERE guild_id = ? AND command_name = ?').get(message.guild.id, 'feet');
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
            console.error('NSFW settings check error (feet.js):', e);
        }

        try {
            message.channel.sendTyping().catch(() => {});
            const nsfwFetcher = require('../../../utils/nsfwFetcher');
            const imageUrl = await nsfwFetcher.getFastGif('feet');

            const titles = [
                'İşte Ayak 🦶',
                'Senin için özel seçildi 👣',
                'Gözünü alamayacaksın 👀',
                'İşte beklediğin an geldi! 🤤',
                'Günün yorgunluğunu alacak bir kare <:nc_camera:1586817904349806772>',
                'O parmaklara ne dersin? 🦶',
                'Bir sanat tablosu gibi... <:nc_image:1586395793990881430>',
                'Buna bayılacaksın! 🤩',
                `İşte aradığın zarafet ${EMOJIS.SPARKLE}`,
                'Daha iyisi zor bulunur 💯',
                `Tabanlara dikkat... ${EMOJIS.FIRE}`,
                'Yere sağlam basan güzellik 👠',
                'Bunlar tam sana göre! 😏',
                'Pedikürü de fena değil 💅',
                `Ayak fetişistleri için bayram! ${EMOJIS.PARTY}`
            ];
            const randomTitle = titles[Math.floor(Math.random() * titles.length)];

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle(randomTitle)
                .setImage(imageUrl)
                .setFooter({ text: `${message.author.username} tarafından istendi.`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Feet komutu hatası:', error);
            message.reply(`${EMOJIS.ERROR} Görsel çekilirken bir hata oluştu, lütfen daha sonra tekrar dene!`);
        }
    }
};
