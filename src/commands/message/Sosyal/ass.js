const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const axios = require('axios');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'ass',
    description: 'Gerçek insan kalça fotoğrafı/gif i atar.',
    category: 'NSFW',
    usage: `.ass [aç/kapat/kanal aç/kanal kapat]`,
    aliases: ['kalça', 'popo', 'göt'],
    cooldown: 3,

    async execute(message, args) {
        // Discord NSFW kanal kontrolü (Discord ToS & Güvenlik zorunluluğu)
        if (!message.channel.nsfw) {
            return message.reply('🔞 Bu komut yalnızca **NSFW (Yaş Kısıtlamalı)** olarak işaretlenmiş kanallarda kullanılabilir!');
        }

        // nsfw_settings kontrolü
        try {
            const setting = db.db.prepare('SELECT * FROM nsfw_settings WHERE guild_id = ? AND command_name = ?').get(message.guild.id, 'ass');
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
            console.error('NSFW settings check error (ass.js):', e);
        }

        try {
            message.channel.sendTyping().catch(() => {});
            const nsfwFetcher = require('../../../utils/nsfwFetcher');
            const imageUrl = await nsfwFetcher.getFastImage('ass');

            const titles = [
                'İşte Kalça 🍑',
                'Göz kamaştırıcı kıvrımlar 🤤',
                'Bu manzaraya doyulmaz 🍑',
                'Mükemmel bir açıdan... 👀',
                `Senin için en iyisini bulduk ${EMOJIS.FIRE}`,
                'Heykel gibi kusursuz 🗿',
                'Arka planda harika bir detay... 🍑',
                'Yuvarlak hatlara merhaba de 👋',
                'İnsanın aklını başından alır! 🤯',
                'Şeftali sever misin? 🍑',
                'Squat\'ın hakkını vermiş! 🏋️‍♀️',
                'Darısı diğerlerine diyelim 😉',
                'Nasıl ama? Fazla iyi değil mi? 🥵',
                'Tablo niyetine asılır 🖼️',
                'Böyle bir kıvrım yok! 📉'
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
            console.error('Ass komutu hatası:', error);
            message.reply(`${EMOJIS.ERROR} Görsel çekilirken bir hata oluştu, lütfen daha sonra tekrar dene!`);
        }
    }
};
