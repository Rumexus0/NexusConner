import type { Message } from 'discord.js';
import EMOJIS = require('./emojis');
const userSpamCount = new Map<string, number>();
const activeSpamWarnings = new Set<string>();
const commandCooldowns = new Map<string, Map<string, number>>();
const activeCooldownWarnings = new Set<string>();

export = {
    checkCooldown: function(message: Message, commandName: string, cooldownTime: number): boolean {
        const userId = message.author.id;
        const now = Date.now();

        // --- SPAM (RATE LIMIT) KONTROLÜ ---
        let count = userSpamCount.get(userId) || 0;
        count++;
        userSpamCount.set(userId, count);

        setTimeout(() => {
            if (userSpamCount.has(userId)) {
                let currentCount = userSpamCount.get(userId) ?? 0;
                if (currentCount > 0) userSpamCount.set(userId, currentCount - 1);
            }
        }, 3000);

        if (count >= 3) {
            if (!activeSpamWarnings.has(userId)) {
                activeSpamWarnings.add(userId);
                message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**, Lütfen yavaşla~ Benim için biraz fazla hızlısın :c`).then((msg: Message) => {
                    setTimeout(() => {
                        msg.delete().catch(() => {});
                        activeSpamWarnings.delete(userId);
                    }, 4000);
                });
            }
            return false; // Komutu engelle
        }

        // --- NORMAL COOLDOWN KONTROLÜ ---
        if (!commandCooldowns.has(commandName)) {
            commandCooldowns.set(commandName, new Map());
        }
        
        const cooldowns = commandCooldowns.get(commandName)!;

        if (cooldowns.has(userId)) {
            const expirationTime = (cooldowns.get(userId) ?? 0) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(`${commandName}_${userId}`)) {
                    activeCooldownWarnings.add(`${commandName}_${userId}`);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: Message) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs);
                    });
                }
                return false; // Komutu engelle
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => {
            cooldowns.delete(userId);
            activeCooldownWarnings.delete(`${commandName}_${userId}`);
        }, cooldownTime);

        return true; // Komutu çalıştır
    }
};
