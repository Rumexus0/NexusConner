import { Events, REST, Routes } from 'discord.js';
require('dotenv').config();

export = {
    name: Events.ClientReady,
    once: true,
    async execute(client: any) {
        console.log(`✅ ${client.user.tag} olarak giriş yapıldı!`);
        
        // Config'den prefix'i al - GÜVENLİ ERİŞİM
        const prefix = client.config?.bot?.prefix || '!';
        console.log(`📊 ${client.guilds.cache.size} sunucuda aktif!`);
        console.log(`⚙️  Prefix: "${prefix}"`);

        // Config'den ayarı kontrol et - GÜVENLİ ERİŞİM
        const autoDeploy = client.config?.settings?.autoDeploySlash;
        if (!autoDeploy) {
            console.log('ℹ️  Auto slash komut deploy kapalı.');
            return;
        }

        // Token kontrolü
        if (!process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN === 'your_bot_token_here') {
            console.log('❌ HATA: DISCORD_TOKEN ayarlanmamış!');
            return;
        }

        try {
            const rest = new REST().setToken(process.env.DISCORD_TOKEN);
            
            console.log('🔄 Slash komutları kaydediliyor...');
            
            const commands = Array.from(client.slashCommands.values()).map((command: any) => command.data.toJSON());
            
            if (commands.length === 0) {
                console.log('⚠️  Kaydedilecek slash komutu bulunamadı.');
                return;
            }
            
            const clientId = process.env.CLIENT_ID || client.user.id;
            const route = Routes.applicationCommands(clientId);

            await rest.put(route, { body: commands });
            
            console.log(`✅ ${commands.length} slash komutu (Global) olarak kaydedildi!`);
        } catch (error: any) {
            console.error('❌ Komut kaydedilirken hata:', error.message);
        }
    },
};
