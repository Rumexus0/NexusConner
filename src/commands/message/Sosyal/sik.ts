import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import axios = require('axios');

const cooldowns = new Map();
const userSpamCount = new Map(); // Spam mesajı için sayaç
const activeCooldownWarnings = new Set(); // Cooldown mesajı bir kez atılsın diye
const activeSpamWarnings = new Set(); // Spam mesajı bir kez atılsın diye

// Kesin çalışan Anime Romantizm / El Ele Tutuşma Giphy Linkleri
const fallbackGifs = [
    'https://media.giphy.com/media/l4pTdcifPGuRoGnLO/giphy.gif',
    'https://media.giphy.com/media/QGc8RgRvMonFm/giphy.gif',
    'https://media.giphy.com/media/Fq2S2V6WtvBbq/giphy.gif', 
    'https://media.giphy.com/media/G3va31oGfiIGs/giphy.gif', 
    'https://media.giphy.com/media/11k3oaUjSlz46A/giphy.gif', 
    'https://media.giphy.com/media/ZQN9jsRWp1M76/giphy.gif',
    'https://media.giphy.com/media/nyGFcsP0kAobm/giphy.gif',
    'https://media.giphy.com/media/bm2O3nXTcKJeU/giphy.gif'
];

export = {
    name: 'sik',
    description: 'Biriyle romantik/sıcak bir an yaşa',
    category: 'Eğlence',
    
    async execute(message: any, args: any) {
        const cooldownTime = 10000; // 10 saniye (milisaniye cinsinden)
        const now = Date.now();
        const userId = message.author.id;

        // --- SPAM (RATE LIMIT) KONTROLÜ ---
        let count = userSpamCount.get(userId) || 0;
        count++;
        userSpamCount.set(userId, count);

        // 3 saniye sonra spam sayacını bir azalt
        setTimeout(() => {
            if (userSpamCount.has(userId)) {
                let currentCount = userSpamCount.get(userId);
                if (currentCount > 0) userSpamCount.set(userId, currentCount - 1);
            }
        }, 3000);

        // Eğer çok fazla (3 veya daha fazla) ardışık komut girerse spam uyarısı ver
        if (count >= 3) {
            if (!activeSpamWarnings.has(userId)) {
                activeSpamWarnings.add(userId);
                message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**, Lütfen yavaşla~ Benim için biraz fazla hızlısın :c`).then((msg: any) => {
                    setTimeout(() => {
                        msg.delete().catch(() => {});
                        activeSpamWarnings.delete(userId); // Mesaj silinince kilidi aç
                    }, 4000); // 4 saniye sonra sil
                });
            }
            return; // Komutu tamamen sessizce yok say
        }

        // --- NORMAL COOLDOWN KONTROLÜ (10 Saniye) ---
        if (cooldowns.has(userId)) {
            const expirationTime = cooldowns.get(userId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(userId)) {
                    activeCooldownWarnings.add(userId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs); // Geri sayım bittiği an uyarı mesajını sil
                    });
                }
                return; // Zaten uyarı atıldıysa sessizce yok say
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => {
            cooldowns.delete(userId);
            activeCooldownWarnings.delete(userId); // Cooldown bitince kilidi aç
        }, cooldownTime);

        const target = message.mentions.users.first();
        
        if (!target) {
            return message.reply(`${EMOJIS.ERROR} Kimi seçtiğini belirtmelisin! Örnek: \`.sik @kullanıcı\``);
        }
        
        if (target.id === message.author.id) {
            return message.reply('Kendinle yapamazsın! Birini etiketlemelisin... 😳');
        }
        
        const sentMessage = await message.channel.send(`❤️‍${EMOJIS.FIRE} İçerik yükleniyor...`);
        
        let gifUrl = '';
        
        try {
            // SFW Anime el ele tutuşma / tutkulu anlar API'si
            const response = await axios.get('https://nekos.best/api/v2/handhold', { timeout: 5000 });
            gifUrl = response.data.results[0].url;
        } catch (error) {
            gifUrl = fallbackGifs[Math.floor(Math.random() * fallbackGifs.length)];
        }
        
        const embed = new EmbedBuilder()
            .setColor('#FF0000') // Romantik/Ateşli
            .setTitle('😳 Çok Sıcak Bir An! ❤️‍🔥')
            .setDescription(`**${message.author.username}**, **${target.username}** ile birlikte! 🙈`)
            .setImage(gifUrl)
            .setFooter({ text: 'Tutkulu anlar...', iconURL: message.author.displayAvatarURL() })
            .setTimestamp();
        
        await sentMessage.edit({ content: `${target}`, embeds: [embed] });
    }
};
