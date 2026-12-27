const { Events } = require('discord.js');
const EMOJIS = require('../utils/emojis');

// DM Rate limit kontrolleri
const dmRateLimits = new Map();
const DM_COOLDOWN = 3000; // 3 saniye

module.exports = {
    name: Events.MessageCreate,
    async execute(message, client) {
        try {
            // Sadece DM mesajlarını yakala
            if (message.guild) return;
            if (message.author.bot) return;
            if (!message.content || message.content.trim().length === 0) return;

            // AI sistemi aktif mi kontrol et
            if (!client.chatAI) return;

            const userId = message.author.id;
            const now = Date.now();

            // DM Rate limit kontrolü
            if (dmRateLimits.has(userId)) {
                const lastMsg = dmRateLimits.get(userId);
                if (now - lastMsg < DM_COOLDOWN) {
                    return; // Sessizce geç
                }
            }
            dmRateLimits.set(userId, now);

            // Kullanıcı mesajını al
            let userMessage = message.content.trim();

            // Eğer mesaj çok kısaysa
            if (userMessage.length < 1) return;

            // Yazıyor... göstergesi
            await message.channel.sendTyping();

            // AI'a gönder (DM'de member olmadığı için null gönderiyoruz)
            const response = await client.chatAI.chat(
                userId,
                message.author.displayName || message.author.username,
                userMessage,
                null // DM'de member yok
            );

            if (response) {
                if (response.error === 'ratelimit') {
                    const rateLimitResponses = [
                        'kanka az yavaş yaz biraz nefeslen 😤',
                        'dayı bi dur klavyeni yordun 😂',
                        'az yavaş la yetişemiyorum 🏃‍♂️',
                        `oğlum bekle bi saniye ${EMOJIS.CLOCK}`
                    ];
                    await message.reply({ content: rateLimitResponses[Math.floor(Math.random() * rateLimitResponses.length)], noV2: true });
                    return;
                }

                if (response.error === 'quota') {
                    const quotaResponses = [
                        'kanka şu an meşgulüm birazdan gel 🚬',
                        'beynim yandı sonra yaz 🧠',
                        'bi mola vereyim az sonra gelirim ☕'
                    ];
                    await message.reply({ content: quotaResponses[Math.floor(Math.random() * quotaResponses.length)], noV2: true });
                    return;
                }

                if (response.text) {
                    await message.reply({
                        content: response.text,
                        allowedMentions: { repliedUser: true, parse: [] },
                        noV2: true
                    });
                }
            }
        } catch (error) {
            console.error('❌ DM AI sohbet hatası:', error);
        }
    }
};
