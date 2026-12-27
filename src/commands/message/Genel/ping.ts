export = {
    name: 'ping',
    description: 'Botun gecikme süresini gösterir',
    category: 'Kullanıcı',
    async execute(message: any, args: any) {
        const sent = await message.reply('Ping hesaplanıyor...');
        const ping = sent.createdTimestamp - message.createdTimestamp;
        
        await sent.edit(`<:nc_ping:1586817877871431770> Pong! \n<:nc_signal:1586817881113632798> Bot Gecikmesi: ${ping}ms \n💓 API Gecikmesi: ${message.client.ws.ping}ms`);
    },
};
