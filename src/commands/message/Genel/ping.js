module.exports = {
    name: 'ping',
    description: 'Botun gecikme süresini gösterir',
    category: 'Kullanıcı',
    async execute(message, args) {
        const sent = await message.reply('Ping hesaplanıyor...');
        const ping = sent.createdTimestamp - message.createdTimestamp;
        
        await sent.edit(`🏓 Pong! \n📡 Bot Gecikmesi: ${ping}ms \n💓 API Gecikmesi: ${message.client.ws.ping}ms`);
    },
};
