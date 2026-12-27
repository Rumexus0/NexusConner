import { SlashCommandBuilder } from 'discord.js';

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('ping')
        .setDescription('Botun gecikme süresini gösterir'),
    async execute(interaction: any) {
        // Önce cevap ver
        await interaction.reply({ content: 'Ping hesaplanıyor...' });
        
        // Mesajı al ve gecikmeyi hesapla
        const message = await interaction.fetchReply();
        const ping = message.createdTimestamp - interaction.createdTimestamp;
        
        // Mesajı güncelle
        await interaction.editReply(`🏓 Pong! \n📡 Bot Gecikmesi: ${ping}ms \n💓 API Gecikmesi: ${interaction.client.ws.ping}ms`);
    },
};
