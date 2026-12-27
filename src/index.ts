import { Client, GatewayIntentBits, Collection, Events, EmbedBuilder, Partials, Options, Sweepers } from 'discord.js';
import ms = require('ms');
import path = require('path');
import fs = require('fs');
require('dotenv').config();
require('./utils/v2Components').installV2Patch();

const client: Client = new Client({
    makeCache: Options.cacheWithLimits({
        MessageManager: 50,
        GuildMemberManager: {
            maxSize: 200,
            keepOverLimit: (member: any): boolean => member.id === client.user?.id,
        },
        UserManager: 100,
        PresenceManager: 100,
        GuildBanManager: 0,
        GuildEmojiManager: 30,
        GuildStickerManager: 0,
        ReactionManager: 0,
        ReactionUserManager: 0,
        StageInstanceManager: 0,
        ThreadManager: 0,
        ThreadMemberManager: 0,
        AutoModerationRuleManager: 0,
    }),
    sweepers: {
        ...Sweepers.filterByLifetime({
            messages: {
                lifetime: 1800,
                sweepInterval: 900,
            },
            threads: {
                lifetime: 1800,
                sweepInterval: 900,
            },
        } as any),
    },
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildBans,
        GatewayIntentBits.DirectMessages,
    ],
    partials: [
        Partials.Message,
        Partials.Reaction,
        Partials.User,
        Partials.Channel,
    ]
});

// Global değişkenler
client.slashCommands = new Collection();
client.messageCommands = new Collection();
client.snipes = new Map();

// ✅ MUTE MANAGER - client.login()'den SONRA başlatılacak şekilde güncellendi
client.muteManager = null;

// Config yükleme
try {
    const configPath = path.join(process.cwd(), 'config.json');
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

    client.config = {
        bot: {
            prefix: '.',
            owners: ['854601422150696960'],
            token: process.env.DISCORD_TOKEN
        },
        settings: {
            useSlashCommands: true,
            useMessageCommands: true,
            autoDeploySlash: false,
            autoJoinVoice: false,
            voiceChannelId: null
        }
    };

    const configPath = path.join(process.cwd(), 'config.json');
    fs.writeFileSync(configPath, JSON.stringify(client.config, null, 4));
    console.log('⚠️  Varsayılan config oluşturuldu');
}

// ✅ SNIPE EVENT HANDLER
import dbHandler = require('./handlers/databaseHandler');
const snipeDb = dbHandler.db;
snipeDb.prepare(`
    CREATE TABLE IF NOT EXISTS snipes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_id TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        message_id TEXT NOT NULL,
        content TEXT,
        author_tag TEXT,
        author_id TEXT,
        avatar_url TEXT,
        timestamp INTEGER,
        attachments TEXT
    )
`).run();
snipeDb.prepare(`
    CREATE TABLE IF NOT EXISTS snipe_settings (
        guild_id TEXT PRIMARY KEY,
        enabled INTEGER DEFAULT 1
    )
`).run();

client.on(Events.MessageDelete, async (message: any) => {
    try {
        if (!message || !message.author || message.author.bot) return;
        if (!message.content && message.attachments.size === 0) return;
        if (!message.guild) return;

        // Ayar kontrolü
        const setting = snipeDb.prepare('SELECT enabled FROM snipe_settings WHERE guild_id = ?').get(message.guild.id);
        if (setting && setting.enabled === 0) return; // Kapalıysa kaydetme

        const attachments = Array.from(message.attachments.values()).map((a: any) => a.url);

        // Veritabanına ekle
        snipeDb.prepare(`
            INSERT INTO snipes (channel_id, guild_id, message_id, content, author_tag, author_id, avatar_url, timestamp, attachments)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            message.channel.id,
            message.guild.id,
            message.id,
            message.content || '',
            message.author.tag,
            message.author.id,
            message.author.displayAvatarURL({ dynamic: true, size: 256 }),
            Date.now(),
            JSON.stringify(attachments)
        );

        // Her kanal için sadece son 10 mesajı tut, eskileri sil
        const channelSnipes = snipeDb.prepare('SELECT id FROM snipes WHERE channel_id = ? ORDER BY timestamp DESC').all(message.channel.id);
        if (channelSnipes.length > 10) {
            const idsToDelete = channelSnipes.slice(10).map((s: any) => s.id);
            if (idsToDelete.length > 0) {
                const placeholders = idsToDelete.map(() => '?').join(',');
                snipeDb.prepare(`DELETE FROM snipes WHERE id IN (${placeholders})`).run(...idsToDelete);
            }
        }

        // Geriye dönük uyumluluk için in-memory de güncelleyelim (komutlar bozulmasın)
        if (!client.snipes) client.snipes = new Map();
        if (!client.snipes.has(message.channel.id)) client.snipes.set(message.channel.id, []);
        
        const snipeData = {
            content: message.content || '',
            author: message.author.tag,
            authorId: message.author.id,
            avatar: message.author.displayAvatarURL({ dynamic: true, size: 256 }),
            timestamp: Date.now(),
            attachments: attachments,
            channelId: message.channel.id,
            guildId: message.guild.id,
            messageId: message.id
        };
        const memSnipes = client.snipes.get(message.channel.id)!;
        memSnipes.unshift(snipeData);
        if (memSnipes.length > 10) memSnipes.pop();

    } catch (error: any) {
        console.error('❌ Snipe kaydetme hatası:', error);
    }
});

// Handler'ları yükle
try {
    require('./handlers/commandHandler')(client);
    require('./handlers/eventHandler')(client);
    console.log('✅ Handlerlar yüklendi');
} catch (error: any) {
    console.error('❌ Handler yüklenirken hata:', error);
}

// ✅ MUTE MANAGER BAŞLATMA FONKSİYONU - READY EVENT'İNİN İÇİNDE
async function initializeMuteManager() {
    try {
        console.log('⏳ MuteManager başlatılıyor...');

        // MuteManager modülünü yükle
        const MuteManager = require('./handlers/muteManager');

        // MuteManager'ı oluştur
        client.muteManager = new MuteManager(client);
        console.log('✅ MuteManager başlatıldı.');

        // Aktif mute'lar için timer kur
        await client.muteManager.initializeMuteTimers();
        console.log('✅ Mute timerları kuruldu.');

        // Periyodik kontrolü başlat (5 dakikada bir)
        client.muteManager.startPeriodicCheck(5);
        console.log('✅ Periyodik mute kontrolü başlatıldı.');

        // İlk kontrolü hemen yap (10 saniye sonra)
        setTimeout(async () => {
            if (client.muteManager) {
                await client.muteManager.checkExpiredMutes();
                console.log('✅ İlk mute kontrolü yapıldı.');
                try {
                    const dbInst = require('./handlers/databaseHandler');
                    const resolvedDbPath = dbInst.db?.name || 'unknown';
                    const econCount = dbInst.db?.prepare('SELECT COUNT(*) as c FROM economy').get()?.c ?? -1;
                    const dataExists = fs.existsSync('/data');
                    let isMounted = false;
                    let dbSize = -1;
                    try { isMounted = dataExists && fs.statSync('/data').dev !== fs.statSync('/').dev; } catch (_) {}
                    try { dbSize = fs.statSync(resolvedDbPath).size; } catch (_) {}
                    console.log(`[DB_CHECK] path=${resolvedDbPath} size=${dbSize} mounted=${isMounted} vol_env=${process.env.RAILWAY_VOLUME_MOUNT_PATH || 'UNSET'} economy_rows=${econCount}`);
                } catch (dbCheckErr: any) {
                    console.log(`[DB_CHECK] error=${dbCheckErr.message}`);
                }
            }
        }, 10000);

        // Mute Manager durumunu kontrol et
        console.log(`🔧 Mute Manager Durumu:`);
        console.log(`   - Aktif Timer: ${client.muteManager.muteTimers?.size || 0}`);
        console.log(`   - Interval Aktif: ${!!client.muteManager.intervalId}`);

        return true;
    } catch (error: any) {
        console.error('❌ Mute manager başlatılırken hata:', error.message);
        console.error('❌ Hata detayı:', error.stack);

        // MuteManager başlatılamazsa botun çalışmaya devam etmesini sağla
        console.log('⚠️  MuteManager olmadan devam ediliyor...');
        client.muteManager = null;
        return false;
    }
}

// ✅ DÜZGÜN READY EVENT - Sadece MuteManager başlatma (ses bağlantısı events/ready.js'de)
client.once(Events.ClientReady, async (c: any) => {
    console.log(`✅ ${c.user.tag} olarak giriş yapıldı!`);
    console.log(`📊 Sunucular: ${c.guilds.cache.size}`);
    console.log(`🔧 Prefix: ${client.config.bot.prefix}`);
    console.log(`📝 Message Content Intent: AKTİF`);
    console.log(`💾 Snipe Storage: Hazır`);

    // ✅ POSTGRESQL FAZ 1 (economy, afk_users, blackjack_games)
    try {
        const pgDb = require('./handlers/pgClient');
        const pgOk = await pgDb.initPgCoreTables();
        if (pgOk) {
            const loadedAfk = await pgDb.getAfkUsers();
            global.afkUsers = loadedAfk;
            console.log(`✅ [PG] AFK önbelleği PostgreSQL'den yüklendi (${loadedAfk.size} kayıt)`);
        }
    } catch (pgErr: any) {
        console.error('❌ [PG] Başlatma hatası:', pgErr.message);
    }

    // ✅ TÜM KALAN TABLOLAR (ban_logs, level, jail, mute, uyari, ticket, giveaway, hungerGames, settings)
    // için otomatik PostgreSQL snapshot yedekleme (30s aralıkla + kapanışta)
    try {
        const { startPgSnapshotSync } = require('./handlers/pgSnapshot');
        startPgSnapshotSync(30_000);
    } catch (syncErr: any) {
        console.error('❌ [PG_SYNC] Başlatma hatası:', syncErr.message);
    }

    // ✅ WEBHOOK HANDLER BAŞLAT
    try {
        const WebhookHandler = require('./handlers/webhookHandler');
        client.webhookHandler = new WebhookHandler(client);
    } catch (error: any) {
        console.error('❌ Webhook sistemi başlatılamadı:', error.message);
    }

    // ✅ MUTE MANAGER BAŞLAT
    await initializeMuteManager();

    // ✅ PROTECTION HANDLER BAŞLAT
    try {
        const ProtectionHandler = require('./handlers/protectionHandler');
        client.protectionHandler = new ProtectionHandler(client);
    } catch (error: any) {
        console.error('❌ Koruma sistemi başlatılamadı:', error.message);
    }

    // ✅ GIVEAWAY MANAGER BAŞLAT
    try {
        const GiveawayManager = require('./handlers/giveawayManager');
        client.giveawayManager = new GiveawayManager(client);
        await client.giveawayManager.initialize();
    } catch (error: any) {
        console.error('❌ Giveaway sistemi başlatılamadı:', error.message);
        client.giveawayManager = null;
    }

    // ✅ HUNGER GAMES MANAGER BAŞLAT
    try {
        const HungerGamesManager = require('./handlers/hungerGamesManager');
        client.hungerGamesManager = new HungerGamesManager(client);
        console.log('✅ Hunger Games sistemi hazır');
    } catch (error: any) {
        console.error('❌ Hunger Games sistemi başlatılamadı:', error.message);
        client.hungerGamesManager = null;
    }

    // ✅ FREE GAMES HANDLER BAŞLAT
    try {
        const FreeGamesHandler = require('./handlers/freeGamesHandler');
        client.freeGamesHandler = new FreeGamesHandler(client);
        client.freeGamesHandler.start();
    } catch (error: any) {
        console.error('❌ Free Games sistemi başlatılamadı:', error.message);
        client.freeGamesHandler = null;
    }

    // ✅ QWEN AI SOHBET SİSTEMİ BAŞLAT
    try {
        const QwenHandler = require('./handlers/qwenHandler');
        client.chatAI = new QwenHandler();
        client.chatAI.setClient(client);
        console.log('✅ Qwen AI sohbet sistemi hazır');
    } catch (error: any) {
        console.error('❌ Qwen AI sistemi başlatılamadı:', error.message);
        client.chatAI = null;
    }


    // ✅ LEVEL SİSTEMİ BAŞLAT
    try {
        const LevelHandler = require('./handlers/levelHandler');
        client.levelHandler = new LevelHandler();
        console.log('✅ Level sistemi hazır');
    } catch (error: any) {
        console.error('❌ Level sistemi başlatılamadı:', error.message);
        client.levelHandler = null;
    }



    // ✅ İSTATİSTİK SİSTEMİ BAŞLAT
    try {
        const StatsHandler = require('./handlers/statsHandler');
        client.statsHandler = new StatsHandler(client);
        client.statsHandler.start();
    } catch (error: any) {
        console.error('❌ İstatistik sistemi başlatılamadı:', error.message);
        client.statsHandler = null;
    }



    // ✅ ÖZEL ODA SİSTEMİ BAŞLAT
    try {
        const OzelOdaHandler = require('./handlers/ozelOdaHandler');
        client.ozelOdaHandler = new OzelOdaHandler(client);
        console.log('✅ Özel oda sistemi hazır');
    } catch (error: any) {
        console.error('❌ Özel oda sistemi başlatılamadı:', error.message);
        client.ozelOdaHandler = null;
    }


    // === SES AKTİVİTE TAKİP BAŞLATMA ===
    try {
        const { voiceJoinTimestamps } = require('./events/voiceStateUpdate');
        const now = Date.now();
        let voiceCount = 0;
        
        c.guilds.cache.forEach((guild: any) => {
            guild.channels.cache.filter((ch: any) => ch.isVoiceBased()).forEach((channel: any) => {
                channel.members.forEach((member: any) => {
                    if (!member.user.bot) {
                        const trackKey = `${guild.id}_${member.id}`;
                        voiceJoinTimestamps.set(trackKey, now);
                        voiceCount++;
                    }
                });
            });
        });
        console.log(`✅ Ses aktivite takibi başlatıldı (${voiceCount} kullanıcı anlık seste)`);
    } catch (error: any) {
        console.error('❌ Ses takip başlatılamadı:', error.message);
    }

    // ✅ SETTINGS CACHE (Dashboard senkronizasyonu)
    try {
        const SettingsCache = require('./handlers/settingsCache');
        client.settingsCache = new SettingsCache(client);
        client.settingsCache.startSignalChecker(5000);
    } catch (error: any) {
        console.error('❌ Settings Cache başlatılamadı:', error.message);
        client.settingsCache = null;
    }

});

// Bot login - HATA YAKALAMA EKLENDİ
client.login(process.env.DISCORD_TOKEN)
    .then(() => {
        console.log('🔑 Bot token geçerli, bağlanılıyor...');
    })
    .catch((error: any) => {
        console.error('\n❌ Bot giriş yapamadı:', error.message);
        if (error.message.includes('self-signed certificate') || error.message.includes('DEPTH_ZERO_SELF_SIGNED_CERT') || error.message.includes('reset_after')) {
            console.error('⚠️  [Discord Erişim Uyarısı] Discord API bağlantısı engellendi veya yönlendirildi (BTK/İnternet sağlayıcı engeli).');
            console.error('💡 Çözüm: Botun Discord\'a erişebilmesi için Cloudflare WARP, VPN veya DPI bypass (GoodbyeDPI / Zapret) aktif olmalıdır.');
        } else {
            console.error('❌ Token kontrol edin. .env dosyasında DISCORD_TOKEN mevcut mu?');
        }
        process.exit(1);
    });

// Error handling
client.on('error', (error: any) => {
    console.error('❌ Discord Client Error:', error.message);
});

process.on('unhandledRejection', (reason: any, promise: any) => {
    const msg = (reason && (reason.message || reason.toString())) || '';
    if (msg.includes('Cannot perform IP discovery')) {
        console.warn('\n⚠️  [Ses Bağlantısı Uyarısı] Yerel bilgisayarınızın ağ ayarları veya güvenlik duvarı Discord ses sunucusuyla UDP bağlantısı kuramadı (IP Discovery başarısız).');
        console.warn('ℹ️  Botun diğer tüm moderasyon, uyarı, reklam, spam, mute ve jail fonksiyonları kusursuz çalışmaya devam eder.');
        console.warn('💡 Çözüm: Ses bağlantısı hatasını tamamen kapatmak için config.json dosyasından "autoJoinVoice" değerini false yapabilirsiniz.\n');
    } else if (msg.includes('Unknown Message') || (reason && reason.code === 10008)) {
        // DiscordAPIError[10008]: Unknown Message hatasını konsolda gizle
        return;
    } else {
        console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
    }
});

// ✅ BOT KAPANIRKEN TEMİZLİK
const cleanup = () => {
    console.log('🔴 Bot kapatılıyor...');

    if (client.muteManager) {
        client.muteManager.cleanupTimers();
    }


    if (client.giveawayManager) {
        client.giveawayManager.cleanup();
    }

    if (client.hungerGamesManager) {
        client.hungerGamesManager.cleanup();
    }



    if (client.webhookHandler) {
        client.webhookHandler.cleanup();
    }

    if (client.freeGamesHandler) {
        client.freeGamesHandler.stop();
    }

    if (client.settingsCache) {
        client.settingsCache.cleanup();
    }

    console.log('✅ Tüm timerlar temizlendi.');
    process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);