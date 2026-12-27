import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'yazıtura',
    description: 'Yazı tura atar',
    category: 'Oyun',
    
    async execute(message: any, args: any) {
        const result = Math.random() < 0.5 ? 'YAZI' : 'TURA';
        const emoji = result === 'YAZI' ? '<:nc_coin:1586389432070701179>' : '<:nc_coin:1586389432070701179>';
        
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
                    ? 'https://cdn.discordapp.com/emojis/<:nc_coin:1586389432070701179>.png' 
                    : 'https://cdn.discordapp.com/emojis/<:nc_coin:1586389432070701179>.png')
                .setFooter({ text: 'Yazı tura atıldı!', iconURL: message.author.displayAvatarURL() })
                .setTimestamp();
            
            await msg.edit({ content: '', embeds: [embed] });
        }, 1500);
    }
};