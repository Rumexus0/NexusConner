import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import * as pgDb from '../../../handlers/pgClient';
// const owoData = require('../../../data/owoData'); // DOSYA EKSİK - HATA OLMAMASI İÇİN KAPATILDI

const blank = '<:blank:1507509619814039632>';

export = {
    name: 'daily',
    description: 'Günlük para ödülünüzü alırsınız.',
    aliases: ['gunluk', 'maaş'],
    category: 'Ekonomi',
    
    async execute(message: any, args: any) {
        const getEmoji = (name: any, fallback: any) => {
            const emoji = message.client.emojis.cache.find((e: any) => e.name === name);
            if (emoji) return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
            return fallback;
        };

        const nexuscoin = '<:nexuscoin:1523468238217019432>';
        const boxEmoji = '<:lootbox:1510522637435011173>';
        
        const userId = message.author.id;
        const displayName = message.member?.displayName || message.author.username;
        const now = new Date();
        const lastReset = new Date(now);
        if (now.getHours() < 10) {
            lastReset.setDate(lastReset.getDate() - 1);
        }
        lastReset.setHours(10, 0, 0, 0);
        
        const nextReset = new Date(lastReset);
        nextReset.setDate(nextReset.getDate() + 1);
        
        const lastDaily = await pgDb.getLastDaily(userId);
        
        // Cooldown Kontrolü (Zaman dolmadıysa bekleme mesajı at)
        if (lastDaily !== 0 && lastDaily >= lastReset.getTime()) {
            const timeLeft = nextReset.getTime() - now.getTime();
            
            const hours = Math.floor(timeLeft / (1000 * 60 * 60));
            const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
            
            return message.channel.send(`**${EMOJIS.CLOCK} |** Hayır **${displayName}**! Bir sonraki günlük ödülüne kalan süre: ${hours}S ${minutes}D ${seconds}S`);
        }
        
        // Ödüller
        const totalReward = 100000; 
        
        await pgDb.addBalance(userId, totalReward);
        await pgDb.setLastDaily(userId, now.getTime(), 0);
        
        let text = `${EMOJIS.COIN} **| ${displayName}**, işte günlük **${totalReward.toLocaleString()}** ${nexuscoin} ödülün!\n`;
        
        // Sonraki günlük süresi (24 saat değil, saat 10'a kadar)
        const nextTimeLeft = nextReset.getTime() - now.getTime();
        const nHours = Math.floor(nextTimeLeft / (1000 * 60 * 60));
        const nMinutes = Math.floor((nextTimeLeft % (1000 * 60 * 60)) / (1000 * 60));
        const nSeconds = Math.floor((nextTimeLeft % (1000 * 60)) / 1000);
        
        text += `**${EMOJIS.CLOCK} |** Bir sonraki günlük ödülüne kalan süre: ${nHours}S ${nMinutes}D ${nSeconds}S`;
        
        message.channel.send(text);
    }
};
