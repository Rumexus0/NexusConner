import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import axios = require('axios');

const cooldowns = new Map();
const userSpamCount = new Map(); // Spam mesajı için sayaç
const activeCooldownWarnings = new Set(); // Cooldown mesajı bir kez atılsın diye
const activeSpamWarnings = new Set(); // Spam mesajı bir kez atılsın diye

// API'ye ulaşılamazsa kullanılacak, SADECE RAW (SAF) RESİM GARANTİLİ ANİME gif listesi
const fallbackGifs = [
    'https://cdn.nekos.life/hug/hug_001.gif',
    'https://cdn.nekos.life/hug/hug_002.gif',
    'https://cdn.nekos.life/hug/hug_003.gif',
    'https://cdn.nekos.life/hug/hug_004.gif',
    'https://cdn.nekos.life/hug/hug_005.gif',
    'https://cdn.nekos.life/hug/hug_006.gif',
    'https://cdn.nekos.life/hug/hug_007.gif',
    'https://cdn.nekos.life/hug/hug_008.gif',
    'https://cdn.nekos.life/hug/hug_009.gif',
    'https://cdn.nekos.life/hug/hug_010.gif',
    'https://cdn.nekos.life/hug/hug_011.gif',
    'https://cdn.nekos.life/hug/hug_012.gif',
    'https://cdn.nekos.life/hug/hug_013.gif',
    'https://cdn.nekos.life/hug/hug_014.gif',
    'https://cdn.nekos.life/hug/hug_015.gif',
    'https://cdn.nekos.life/hug/hug_016.gif',
    'https://cdn.nekos.life/hug/hug_017.gif'
];

export = {
    name: 'sarıl',
    description: 'Birine sarıl',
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
            return message.reply(`${EMOJIS.ERROR} Kime sarılacağını belirtmelisin! Örnek: \`.sarıl @kullanıcı\``);
        }

        if (target.id === message.author.id) {
            return message.reply('Kendine sarılamazsın! Üzgün görünüyorsun... 🤗');
        }

        // Önce bot "bekleyin" manasında ufak bir mesaj atsın (hızlı yanıt)
        const sentMessage = await message.channel.send('🤗 Sarılma hazırlanıyor...');

        let gifUrl = '';

        try {
            // Animasyonlu, binlerce çalışan SFW anime sarılma gif'i barındıran güvenilir API
            const response = await axios.get('https://nekos.best/api/v2/hug', { timeout: 5000 });
            gifUrl = response.data.results[0].url;
        } catch (error) {
            // Eğer internette/API'de sorun olursa yedeklerden birini kullan
            gifUrl = fallbackGifs[Math.floor(Math.random() * fallbackGifs.length)];
        }

        const embed = new EmbedBuilder()
            .setColor('#FFB6C1')
            .setTitle('🤗 Sarılma Zamanı!')
            .setDescription(`**${message.author.username}**, **${target.username}**'a sıcacık bir sarılma gönderdi!`)
            .setImage(gifUrl)
            .setFooter({ text: 'Sevgi dolu bir an ❤️', iconURL: message.author.displayAvatarURL() })
            .setTimestamp();

        // Mesajı güncelle
        await sentMessage.edit({ content: `${target}`, embeds: [embed] });
    }
};