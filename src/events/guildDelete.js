const { Events, ActivityType } = require('discord.js');

module.exports = {
    name: Events.GuildDelete,
    async execute(guild) {
        const client = guild.client;
        
        // Botun durumunu günceller
        client.user.setPresence({
            activities: [{ name: `${client.guilds.cache.size} Sunucu`, type: ActivityType.Watching }],
            status: 'online',
        });
        
        console.log(`[BİLGİ] Bir sunucudan ayrıldım: ${guild.name}. Güncel sunucu sayısı: ${client.guilds.cache.size}`);
    },
};
