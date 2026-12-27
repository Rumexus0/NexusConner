import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
const cooldowns = new Map();
const userSpamCount = new Map(); // Spam mesajı için sayaç
const activeCooldownWarnings = new Set(); // Cooldown mesajı bir kez atılsın diye
const activeSpamWarnings = new Set(); // Spam mesajı bir kez atılsın diye

export = {
    name: 'roll',
    description: 'Rastgele sayı seçer',
    category: 'Eğlence',
    aliases: ['random', 'sayı'],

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
                        msg.delete().catch(() => { });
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
                        setTimeout(() => msg.delete().catch(() => { }), timeLeftMs); // Geri sayım bittiği an uyarı mesajını sil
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

        // Varsayılan değerler
        let min = 1;
        let max = 100;

        // Kullanıcı girdisi yoksa (Varsayılan 1-6)
        if (!args[0]) {
            const result = Math.floor(Math.random() * 6) + 1;
            return sendEmbedResult(message, result, 1, 6);
        }

        // 1. Kullanım: .roll 50 (sadece üst sınır)
        if (!args[0].includes('-') && !isNaN(args[0])) {
            max = parseInt(args[0]);
            min = 1;

            if (max < 1) {
                return message.reply(`${EMOJIS.ERROR} Sayı 1'den küçük olamaz!`);
            }
            if (max > 10000000000000000) {
                max = 6;
            }

            const result = Math.floor(Math.random() * max) + 1;
            return sendEmbedResult(message, result, 1, max);
        }

        // 2. Kullanım: .roll 10-20 (aralık)
        if (args[0].includes('-')) {
            const parts = args[0].split('-');

            if (parts.length !== 2) {
                return message.reply(`${EMOJIS.ERROR} Geçersiz format! Doğru kullanım: \`${message.prefix || '.'}roll 10-20\``);
            }

            min = parseInt(parts[0]);
            max = parseInt(parts[1]);

            if (isNaN(min) || isNaN(max)) {
                return message.reply(`${EMOJIS.ERROR} Geçerli sayılar girin!`);
            }

            // Sıralamayı düzelt
            if (min > max) [min, max] = [max, min];

            if (max > 10000000000000000) {
                max = 6;
                min = 1;
            }
            if (min < 1) {
                return message.reply(`${EMOJIS.ERROR} Sayı 1'den küçük olamaz!`);
            }

            const result = Math.floor(Math.random() * (max - min + 1)) + min;
            return sendEmbedResult(message, result, min, max);
        }

        // Geçersiz argüman
        message.reply(`${EMOJIS.ERROR} Geçersiz kullanım! Örnekler:\n\`${message.prefix || '.'}roll\`\n\`${message.prefix || '.'}roll 50\`\n\`${message.prefix || '.'}roll 10-20\``);
    }
};

// Metin olarak sonuç gönderme fonksiyonu
function sendEmbedResult(message: any, result: any, min: any, max: any) {
    let rollText = `${max} yüzlü zar attı`;
    let prefix = "Sonuç:";
    if (max > min) {
        const percentage = (result - min) / (max - min);
        if (percentage <= 0.45) {
            prefix = "Oh hayır... Sonuç:";
        } else if (percentage >= 0.55) {
            prefix = "Vay canına! Sonuç:";
        } else {
            prefix = "Sonuç:";
        }
    }

    // Kullanıcının sunucudaki takma adı (yoksa normal adı)
    const displayName = message.member ? message.member.displayName : message.author.username;

    const text = `**<:nc_dice:1586817933689229494> | ${displayName}** ${rollText}.\n**<:blank:1507509619814039632> |**  ${prefix} **${result}**!`;
    return message.channel.send(text);
}