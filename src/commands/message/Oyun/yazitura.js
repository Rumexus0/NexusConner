const { EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    name: 'yazıtura',
    description: 'Yazı tura atar',
    category: 'Oyun',
    
    async execute(message, args) {
        const result = Math.random() < 0.5 ? 'YAZI' : 'TURA';
        const emoji = result === 'YAZI' ? '🪙' : '🪙';
        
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
                    ? 'https://cdn.discordapp.com/emojis/🪙.png' 
                    : 'https://cdn.discordapp.com/emojis/🪙.png')
                .setFooter({ text: 'Yazı tura atıldı!', iconURL: message.author.displayAvatarURL() })
                .setTimestamp();
            
            await msg.edit({ content: '', embeds: [embed] });
        }, 1500);
    }
};