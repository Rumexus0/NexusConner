import axios = require('axios');
import { EmbedBuilder } from 'discord.js';
import DatabaseHandler = require('./databaseHandler');
import EMOJIS = require('../utils/emojis');

class FreeGamesHandler {
    client!: any;
    db!: any;
    checkInterval!: any;
    intervalId!: any;
    allowedPlatforms!: any;
    constructor(client: any) {
        this.client = client;
        this.db = require('./databaseHandler').db;
        this.checkInterval = 10 * 60 * 1000; // 10 minutes
        this.intervalId = null;
        
        // Allowed platforms for filtering
        this.allowedPlatforms = ['PC (Windows)', 'Steam', 'Epic Games Store', 'GOG', 'PC (Windows), Mac, Linux', 'PC (Windows), Mac'];
    }

    start() {
        console.log('⏳ FreeGamesHandler başlatılıyor...');
        // Execute immediately
        this.checkGames();

        // Setup interval
        this.intervalId = setInterval(() => {
            this.checkGames();
        }, this.checkInterval);
        
        console.log('✅ FreeGamesHandler başlatıldı. (10 dakikada bir kontrol edilecek)');
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
            console.log('🔴 FreeGamesHandler durduruldu.');
        }
    }

    async checkGames() {
        try {
            const response = await axios.get('https://www.gamerpower.com/api/giveaways?type=game');
            if (!response.data || !Array.isArray(response.data)) return;

            const games = response.data;
            const newGames = [];

            for (const game of games) {
                // Check if platform is one of the allowed ones
                const platforms = game.platforms.split(',').map((p: any) => p.trim());
                const isAllowedPlatform = platforms.some((p: any) => 
                    p.toLowerCase().includes('steam') || 
                    p.toLowerCase().includes('epic') || 
                    p.toLowerCase().includes('gog') ||
                    p.toLowerCase().includes('pc')
                );

                if (!isAllowedPlatform) continue;

                // Check if already announced
                const isAnnounced = this.db.prepare('SELECT 1 FROM free_games_history WHERE game_id = ?').get(game.id.toString());
                
                if (!isAnnounced) {
                    newGames.push(game);
                    this.db.prepare('INSERT INTO free_games_history (game_id) VALUES (?)').run(game.id.toString());
                }
            }

            // Check Steam Free Weekends
            try {
                const steamRes = await axios.get('https://store.steampowered.com/api/featuredcategories');
                if (steamRes.data && steamRes.data.freeweekend && steamRes.data.freeweekend.items) {
                    for (const item of steamRes.data.freeweekend.items) {
                        const gameId = `steam_fw_${item.id}`;
                        const isAnnounced = this.db.prepare('SELECT 1 FROM free_games_history WHERE game_id = ?').get(gameId);
                        
                        if (!isAnnounced) {
                            newGames.push({
                                title: `${item.name} (Hafta Sonu Oynaması Bedava)`,
                                open_giveaway_url: `https://store.steampowered.com/app/${item.id}`,
                                description: "Steam'de bu hafta sonu boyunca oynaması bedava! Hemen indirip oynamaya başlayabilirsiniz. (Süre bitiminde kütüphaneden kalkar)",
                                thumbnail: item.header_image || item.large_capsule_image || '',
                                platforms: "Steam (PC)",
                                worth: item.original_price ? `${(item.original_price / 100).toFixed(2)} ${item.currency || 'TL'}` : "Bilinmiyor",
                                end_date: "Pazartesi Gününe Kadar",
                                id: gameId
                            });
                            this.db.prepare('INSERT INTO free_games_history (game_id) VALUES (?)').run(gameId);
                        }
                    }
                }
            } catch (steamErr: any) {
                console.error('❌ FreeGamesHandler Steam FW hatası:', steamErr.message);
            }

            if (newGames.length > 0) {
                console.log(`🎮 ${newGames.length} yeni bedava oyun bulundu! Duyuruluyor...`);
                await this.announceGames(newGames);
            }

        } catch (error: any) {
            console.error('❌ FreeGamesHandler API hatası:', error.message);
        }
    }

    async announceGames(games: any) {
        const settings = this.db.prepare('SELECT guild_id, channel_id, role_id FROM free_games_settings').all();
        
        if (settings.length === 0) return;

        for (const game of games) {
            // Platforma göre renk ve emoji belirle
            let platformColor = '#00ff00';
            let platformName = 'Diğer Platform';
            let platformEmoji = `${EMOJIS.getEmoji('GAME')}`;
            
            if (game.platforms.toLowerCase().includes('epic')) {
                platformColor = '#FFFFFF'; // Epic Games Beyaz/Siyah
                platformName = 'Epic Games';
                platformEmoji = '🎁';
            } else if (game.platforms.toLowerCase().includes('steam')) {
                platformColor = '#171D25'; // Steam Lacivert
                platformName = 'Steam';
                platformEmoji = '🚂';
            } else if (game.platforms.toLowerCase().includes('gog')) {
                platformColor = '#5c2f82'; // GOG Mor
                platformName = 'GOG.com';
                platformEmoji = '💜';
            }

            const worthText = game.worth === "N/A" ? "" : "~~" + game.worth + "~~ ";
            const dateText = game.end_date === "N/A" ? "Belirtilmeyen bir" : game.end_date;

            let platformLogo = null;
            let launcherUrl = null;
            let launcherName = "";

            if (game.platforms.toLowerCase().includes('epic')) {
                platformLogo = 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/31/Epic_Games_logo.svg/512px-Epic_Games_logo.svg.png';
                launcherUrl = 'com.epicgames.launcher://store/free-games';
                launcherName = 'Epic Launcher';
            } else if (game.platforms.toLowerCase().includes('steam')) {
                platformLogo = 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Steam_icon_logo.svg/512px-Steam_icon_logo.svg.png';
                launcherUrl = `steam://openurl/${game.open_giveaway_url}`;
                launcherName = 'Steam';
            } else if (game.platforms.toLowerCase().includes('gog')) {
                platformLogo = 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/GOG.com_logo.svg/512px-GOG.com_logo.svg.png';
            }

            let linksText = `[**Tarayıcıda aç ↗**](${game.open_giveaway_url})`;
            if (launcherUrl) {
                linksText += ` | [**${launcherName}'da aç 🚀**](${launcherUrl})`;
            }

            const embed = new EmbedBuilder()
                .setTitle(game.title)
                .setURL(game.open_giveaway_url)
                .setDescription(`${dateText} tarihine kadar ${worthText}**Ücretsiz**\n\n${linksText}`)
                .setImage(game.thumbnail || game.image)
                .setColor(platformColor as any)
                .setFooter({ text: 'Nexus Bot • Ücretsiz Oyun Takipçisi' });

            if (platformLogo) {
                embed.setThumbnail(platformLogo);
            }

            for (const setting of settings) {
                try {
                    const guild = await this.client.guilds.fetch(setting.guild_id).catch(() => null);
                    if (!guild) continue;

                    const channel = await guild.channels.fetch(setting.channel_id).catch(() => null);
                    if (!channel) continue;

                    let content = '';
                    if (setting.role_id) {
                        content = `<@&${setting.role_id}>`;
                    }

                    await channel.send({ content, embeds: [embed] });
                } catch (error: any) {
                    console.error(`❌ ${setting.guild_id} sunucusuna bedava oyun mesajı gönderilemedi:`, error.message);
                }
            }
        }
    }
}

export = FreeGamesHandler;
