import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import * as pgDb from '../../../handlers/pgClient';

const cooldowns = new Map();
const userSpamCount = new Map();
const activeCooldownWarnings = new Set();
const activeSpamWarnings = new Set();

export = {
    name: 'cf',
    description: 'Yazı tura atarak bahis oynarsınız.',
    aliases: ['coinflip'],
    category: 'Oyun',

    async execute(message: any, args: any) {
        const nexuscoin = '<:nexuscoin:1523468238217019432>';
        const coinflipAnim = '<a:nexuscoinflip:1523482286064926780>';

        const cooldownTime = 10000;
        const now = Date.now();
        const userId = message.author.id;

        // --- SPAM VE COOLDOWN ---
        let count = userSpamCount.get(userId) || 0;
        count++;
        userSpamCount.set(userId, count);

        setTimeout(() => {
            if (userSpamCount.has(userId)) {
                let currentCount = userSpamCount.get(userId);
                if (currentCount > 0) userSpamCount.set(userId, currentCount - 1);
            }
        }, 3000);

        if (count >= 3) {
            if (!activeSpamWarnings.has(userId)) {
                activeSpamWarnings.add(userId);
                message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**, Lütfen yavaşla~ Benim için biraz fazla hızlısın :c`).then((msg: any) => {
                    setTimeout(() => { msg.delete().catch(() => {}); activeSpamWarnings.delete(userId); }, 4000);
                });
            }
            return;
        }

        if (cooldowns.has(userId)) {
            const expirationTime = cooldowns.get(userId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(userId)) {
                    activeCooldownWarnings.add(userId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs);
                    });
                }
                return;
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => { cooldowns.delete(userId); activeCooldownWarnings.delete(userId); }, cooldownTime);

        // --- BAHİS SİSTEMİ ---
        let betAmount = 0;
        const currentBalance = await pgDb.getBalance(userId);

        if (!args[0]) {
            betAmount = 1;
        } else if (args[0].toLowerCase() === 'all') {
            if (currentBalance <= 0) {
                return message.reply(`${EMOJIS.ERROR} Yetersiz bakiye! Mevcut bakiyen: **${currentBalance.toLocaleString()}** ${nexuscoin}`);
            }
            betAmount = Math.min(currentBalance, 250000);
        } else {
            betAmount = parseInt(args[0]);
            if (betAmount > 250000) {
                return message.reply(`${EMOJIS.ERROR} Maksimum bahis miktarı **250.000** ${nexuscoin} olabilir!`);
            }
        }
        
        if (isNaN(betAmount) || betAmount <= 0) {
            return message.reply(`${EMOJIS.ERROR} Geçerli bir bahis miktarı girmelisin!`);
        }
        
        if (currentBalance < betAmount) {
            return message.reply(`${EMOJIS.ERROR} Yetersiz bakiye! Mevcut bakiyen: **${currentBalance.toLocaleString()}** ${nexuscoin}`);
        }

        if (!(await pgDb.removeBalance(userId, betAmount))) {
            return message.reply(`${EMOJIS.ERROR} İşlem sırasında bir hata oluştu, lütfen tekrar dene.`);
        }

        const isWin = Math.random() < 0.5; // Kesinlikle %50 ihtimal
        const resultEmoji = nexuscoin;
        const winAmount = isWin ? betAmount * 2 : 0;

        // Animasyon mesajı gönder
        const initialMsgContent = `**${message.author.username}** **${betAmount.toLocaleString()}** ${nexuscoin} yatırdı ve **yazı** seçti\nPara dönüyor... ${coinflipAnim}`;
        
        const gameMsg = await message.channel.send({ content: initialMsgContent });

        // 2 saniye sonra sonucu açıkla
        setTimeout(async () => {
            if (isWin) {
                await pgDb.addBalance(userId, winAmount);
                const winMsg = `**${message.author.username}** **${betAmount.toLocaleString()}** ${nexuscoin} yatırdı ve **yazı** seçti\nPara dönüyor... ${resultEmoji} ve **${winAmount.toLocaleString()}** ${nexuscoin} kazandın!`;
                await gameMsg.edit({ content: winMsg }).catch(() => {});
            } else {
                const loseMsg = `**${message.author.username}** **${betAmount.toLocaleString()}** ${nexuscoin} yatırdı ve **yazı** seçti\nPara dönüyor... ${resultEmoji} ve hepsini kaybettin... :c`;
                await gameMsg.edit({ content: loseMsg }).catch(() => {});
            }
        }, 2000);
    }
};
