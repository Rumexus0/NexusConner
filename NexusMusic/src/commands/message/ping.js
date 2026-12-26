module.exports = {
    name: 'ping',
    description: 'NexusMusic gecikme süresini gösterir',
    usage: 'ping',
    aliases: ['p', 'gecikme'],
    async execute(message, args) {
        const sent = await message.reply('🏓 Ping hesaplanıyor...');
        const ping = sent.createdTimestamp - message.createdTimestamp;
        
        await sent.edit(`🏓 Pong! \n📡 NexusMusic Gecikmesi: ${ping}ms \n💓 API Gecikmesi: ${message.client.ws.ping}ms`);
    },
};
