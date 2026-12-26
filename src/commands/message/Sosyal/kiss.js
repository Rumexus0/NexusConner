const { EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const axios = require('axios');

// Kesin çalışan saf ANİME RAW fallback gifleri
const fallbackGifs = [
    'https://cdn.nekos.life/kiss/kiss_001.gif',
    'https://cdn.nekos.life/kiss/kiss_002.gif',
    'https://cdn.nekos.life/kiss/kiss_003.gif',
    'https://cdn.nekos.life/kiss/kiss_004.gif',
    'https://cdn.nekos.life/kiss/kiss_005.gif',
    'https://cdn.nekos.life/kiss/kiss_006.gif',
    'https://cdn.nekos.life/kiss/kiss_007.gif',
    'https://cdn.nekos.life/kiss/kiss_008.gif',
    'https://cdn.nekos.life/kiss/kiss_009.gif',
    'https://cdn.nekos.life/kiss/kiss_010.gif',
    'https://cdn.nekos.life/kiss/kiss_011.gif',
    'https://cdn.nekos.life/kiss/kiss_012.gif',
    'https://cdn.weeb.sh/images/BJzLMTcbf.gif',
    'https://cdn.weeb.sh/images/rJx5xa9bf.gif'
];

module.exports = {
    name: 'kiss',
    description: 'Biriyle ateşli bir an yaşa',
    category: 'Kullanıcı',

    async execute(message, args) {
        const target = message.mentions.users.first();

        if (!target) {
            return message.reply(`${EMOJIS.ERROR} Kimi seçtiğini belirtmelisin! Örnek: \`.kiss @kullanıcı\``);
        }

        if (target.id === message.author.id) {
            return message.reply('Kendinle yapamazsın! Birini etiketlemelisin... 😳');
        }

        const sentMessage = await message.channel.send(`❤️‍${EMOJIS.FIRE} Isınma turları başlıyor...`);

        let gifUrl = '';

        try {
            // Nekos.best API'sinden SFW tutkulu anime gifleri çeker, %100 Discord embed uyumludur
            const response = await axios.get('https://nekos.best/api/v2/kiss', { timeout: 5000 });
            gifUrl = response.data.results[0].url;
        } catch (error) {
            gifUrl = fallbackGifs[Math.floor(Math.random() * fallbackGifs.length)];
        }

        const embed = new EmbedBuilder()
            .setColor('#FF0000') // Ateşli Kırmızı
            .setTitle('😳 Çok Sıcak Bir An! ❤️‍🔥')
            .setDescription(`**${message.author.username}**, **${target.username}** ile ateşli bir an yaşıyor... 🙈❤️‍${EMOJIS.FIRE}`)
            .setImage(gifUrl)
            .setFooter({ text: 'Odayı sıcak bastı galiba... 😳', iconURL: message.author.displayAvatarURL() })
            .setTimestamp();

        await sentMessage.edit({ content: `${target}`, embeds: [embed] });
    }
};
