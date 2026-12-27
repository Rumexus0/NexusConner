import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'yazıtura',
    description: 'Yazı tura atar',
    category: 'Oyun',
    
    async execute(message: any, args: any) {
        const result = Math.random() < 0.5 ? 'YAZI' : 'TURA';
        const emoji = result === 'YAZI' ? `${EMOJIS.getEmoji('COIN')}` : `${EMOJIS.getEmoji('COIN')}`;
        
        // Animasyon efekti için
        const msg = await message.channel.send(`${EMOJIS.REFRESH} Para havada...`);
        
        setTimeout(async () => {
            const embed = new EmbedBuilder()
                .setColor('#FFD700')
                .setTitle('🪙 Yazı Tura')
                .setDescription(`${message.author.username} para attı!`)
                .addFields(
                    { name: 'Sonuç', value: `**${result}**`, inline: true },
                    { name: 'Para', value: emoji, inline: true }
                )
                .setThumbnail(result === 'YAZI' 
                    ? `https://cdn.discordapp.com/emojis/${EMOJIS.getEmoji('COIN')}.png` 
                    : `https://cdn.discordapp.com/emojis/${EMOJIS.getEmoji('COIN')}.png`)
                .setFooter({ text: 'Yazı tura atıldı!', iconURL: message.author.displayAvatarURL() })
                .setTimestamp();
            
            await msg.edit({ content: '', embeds: [embed] });
        }, 1500);
    }
};