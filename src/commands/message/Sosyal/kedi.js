const { EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const axios = require('axios');

module.exports = {
    name: 'kedi',
    description: 'Rastgele kedi fotoğrafı gönderir',
    category: 'Eğlence',
    
    async execute(message, args) {
        const loadingMsg = await message.channel.send('🐱 Kedi aranıyor...');
        
        try {
            const response = await axios.get('https://api.thecatapi.com/v1/images/search?mime_types=gif', {
                headers: { 'x-api-key': 'DEMO-API-KEY' }
            });
            
            const catData = response.data[0];
            
            const embed = new EmbedBuilder()
                .setColor('#FFA500')
                .setTitle('🐱 Rastgele Kedi!')
                .setDescription(`İşte ${message.author.username} için sevimli bir kedi!`)
                .setImage(catData.url)
                .setFooter({ 
                    text: 'Kaynak: TheCatAPI', 
                    iconURL: 'https://cdn.discordapp.com/emojis/🐱.png' 
                })
                .setTimestamp();
            
            await loadingMsg.edit({ content: '', embeds: [embed] });
            
        } catch (error) {
            await loadingMsg.edit(`${EMOJIS.ERROR} Kedi bulunamadı! Daha sonra tekrar deneyin.`);
            console.error('Kedi API hatası:', error);
        }
    }
};