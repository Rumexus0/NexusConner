import { Events, ActivityType } from 'discord.js';

export = {
    name: Events.GuildDelete,
    async execute(guild: any) {
        const client = guild.client;
        
        // Botun durumunu günceller
        client.user.setPresence({
            activities: [{ name: `${client.guilds.cache.size} Sunucu`, type: ActivityType.Watching }],
            status: 'online',
        });
        
        console.log(`[BİLGİ] Bir sunucudan ayrıldım: ${guild.name}. Güncel sunucu sayısı: ${client.guilds.cache.size}`);
    },
};
