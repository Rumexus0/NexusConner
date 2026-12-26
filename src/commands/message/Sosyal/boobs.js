const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const axios = require('axios');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'boobs',
    description: 'Estetik kadın göğüs fotoğrafı/gif i atar.',
    category: 'NSFW',
    usage: `.boobs [aç/kapat]`,
    aliases: ['tits', 'meme', 'memeler'],
    cooldown: 3,

    async execute(message, args) {
        // Discord NSFW kanal kontrolü (Discord ToS & Güvenlik zorunluluğu)
        if (!message.channel.nsfw) {
            return message.reply('🔞 Bu komut yalnızca **NSFW (Yaş Kısıtlamalı)** olarak işaretlenmiş kanallarda kullanılabilir!');
        }

        // nsfw_settings kontrolü
        try {
            const setting = db.db.prepare('SELECT * FROM nsfw_settings WHERE guild_id = ? AND command_name = ?').get(message.guild.id, 'boobs');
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
            console.error('NSFW settings check error (boobs.js):', e);
        }

        try {
            message.channel.sendTyping().catch(() => {});
            const nsfwFetcher = require('../../../utils/nsfwFetcher');
            const imageUrl = await nsfwFetcher.getFastImage('boobs');

            const titles = [
                'Kocamanlar Değil mi 🍒',
                'İşte aradığın o kalite! 🍒',
                `Göz kamaştırıcı güzellik ${EMOJIS.SPARKLE}`,
                'Bu sanat eserine puanın kaç? 🌸',
                'Sıcacık bir hediye geldi! 🎀',
                'Yumuşacık görünüyorlar... ☁️',
                'Bu kadarı yasadışı olmalı! 🤤',
                'Harika bir manzara 🌄',
                'Buna kalp dayanmaz ❤️',
                `İşte günün en güzel anı ${EMOJIS.SPARKLE}`,
                'Tatlı mı tatlı... 🍭',
                `Dikkat çekici! ${EMOJIS.FIRE}`,
                'Senin de favorin bu değil mi? 😉',
                'Bunu kim sevmez ki? 🤷‍♂️',
                'Göğüs dekoltesinin böylesi... 👀'
            ];
            const randomTitle = titles[Math.floor(Math.random() * titles.length)];

            const embed = new EmbedBuilder()
                .setColor('#ff69b4') // Pembe renk
                .setTitle(randomTitle)
                .setImage(imageUrl)
                .setFooter({ text: `${message.author.username} tarafından istendi.`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Boobs komutu hatası:', error);
            message.reply(`${EMOJIS.ERROR} Görsel çekilirken bir hata oluştu, lütfen daha sonra tekrar dene!`);
        }
    }
};
