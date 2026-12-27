import { Client, GatewayIntentBits, Collection, Options, Sweepers } from 'discord.js';
import path = require('path');
import fs = require('fs');
require('dotenv').config();
require('./utils/v2Components').installV2Patch();
require('./handlers/pgClient').ensureMusicPgTables().catch(() => {});

const client: Client = new Client({
    makeCache: Options.cacheWithLimits({
        MessageManager: 20,
        GuildMemberManager: 50,
        UserManager: 50,
        PresenceManager: 0,
        GuildBanManager: 0,
        GuildEmojiManager: 10,
        GuildStickerManager: 0,
        ReactionManager: 0,
        ReactionUserManager: 0,
        StageInstanceManager: 0,
        ThreadManager: 0,
        ThreadMemberManager: 0,
    }),
    sweepers: {
        ...Sweepers.filterByLifetime({
            messages: {
                lifetime: 600,
                sweepInterval: 600,
            },
        } as any),
    },
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers
    ]
});

// Config yükleme - GÜVENLİ YÖNTEM
try {
    const configPath = path.join(__dirname, '..', 'config.json');
    console.log(`📁 Config path: ${configPath}`);

    if (fs.existsSync(configPath)) {
        const configData = fs.readFileSync(configPath, 'utf8');
        client.config = JSON.parse(configData);
        console.log('✅ Config dosyası yüklendi');
        console.log(`🔧 Prefix: "${client.config.bot.prefix}"`);
    } else {
        throw new Error('Config dosyası bulunamadı');
    }
} catch (error: any) {
    console.error('❌ Config dosyası yüklenemedi:', error.message);

    // Varsayılan config oluştur
    client.config = {
        bot: {
            prefix: '.',
            owners: ['854601422150696960']
        },
        settings: {
            useSlashCommands: true,
            useMessageCommands: true,
            autoDeploySlash: false
        }
    };

    // Config dosyasını oluştur
    const configPath = path.join(__dirname, '..', 'config.json');
    fs.writeFileSync(configPath, JSON.stringify(client.config, null, 4));
    console.log('⚠️  Varsayılan config oluşturuldu ve kullanılıyor');
    console.log(`🔧 Prefix: "${client.config.bot.prefix}"`);
}

// Global değişkenler
client.slashCommands = new Collection();
client.messageCommands = new Collection();

// Handler'ları yükle
try {
    require('./handlers/commandHandler')(client);
    require('./handlers/eventHandler')(client);
    console.log('✅ Handlerlar yüklendi');
} catch (error: any) {
    console.error('❌ Handler yüklenirken hata:', error);
}

// ✅ MUSIC HANDLER BAŞLAT
(async () => {
    try {
        const MusicHandler = require('./handlers/musicHandler');
        client.musicHandler = new MusicHandler(client);
        await client.musicHandler.initialize();
    } catch (error: any) {
        console.error('❌ Müzik sistemi başlatılamadı:', error.message);
    }
})();

// ✅ BOT KAPANIRKEN TEMİZLİK
const cleanup = () => {
    console.log('🔴 Bot kapatılıyor...');
    if (client.musicHandler) {
        client.musicHandler.destroy();
    }
    process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection:', reason);
});

process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
});

client.login(process.env.DISCORD_TOKEN);
