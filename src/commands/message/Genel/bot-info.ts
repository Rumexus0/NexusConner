import { EmbedBuilder, version as djsVersion } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
const { version: nodeVersion } = process;
import ms = require('ms');
import path = require('path');
import fs = require('fs');

export = {
    name: 'bot-info',
    description: 'Bot hakkında detaylı bilgileri gösterir',
    category: 'Bilgi',
    aliases: ['botbilgi', 'bot', 'botinfo', 'istatistik', 'stats', 'ping'],
    usage: `.bot-info`,
    cooldown: 10,

    async execute(message: any, args: any) {
        try {
            const client = message.client;
            const guilds = client.guilds.cache;
            const channels = client.channels.cache;
            const users = client.users.cache;
            
            // Ping ölçümü
            const startTime = Date.now();
            const msg = await message.channel.send(`${EMOJIS.PING} Ping ölçülüyor...`);
            const ping = Date.now() - startTime;
            
            // Botun uptime'ını hesapla
            const uptime = client.uptime;
            const uptimeString = ms(uptime, { long: true });
            
            // Bot istatistikleri
            const totalGuilds = guilds.size;
            const totalUsers = users.size;
            const totalTextChannels = channels.filter((c: any) => c.type === 0).size;
            const totalVoiceChannels = channels.filter((c: any) => c.type === 2).size;
            const totalCategories = channels.filter((c: any) => c.type === 4).size;
            
            // Bot geliştiricisi bilgisi (client.config'dan veya varsayılan)
            let botOwners = ['Unknown'];
            let botPrefix = '!';
            
            // 1. Önce client.config'ı kontrol et
            if (client.config && client.config.bot) {
                if (client.config.bot.owners) {
                    botOwners = client.config.bot.owners.map((id: any) => `<@${id}>`).join(', ');
                }
                if (client.config.bot.prefix) {
                    botPrefix = client.config.bot.prefix;
                }
            } 
            // 2. config.json dosyasını bulmaya çalış
            else {
                const possiblePaths = [
                    path.join(__dirname, '../../../config.json'), // src/commands/message/User -> src/
                    path.join(__dirname, '../../../config.json'), // src/commands/message/User -> ana dizin
                    path.join(process.cwd(), 'config.json') // Ana dizin
                ];
                
                for (const configPath of possiblePaths) {
                    try {
                        if (fs.existsSync(configPath)) {
                            const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
                            if (config.bot) {
                                if (config.bot.owners) {
                                    botOwners = config.bot.owners.map((id: any) => `<@${id}>`).join(', ');
                                }
                                if (config.bot.prefix) {
                                    botPrefix = config.bot.prefix;
                                }
                            }
                            break; // Bulduk, döngüyü kır
                        }
                    } catch (error: any) {
                        // Bu yolda dosya yok, diğer yolları dene
                        continue;
                    }
                }
            }
            
            // Botun komut sayısı
            const commandCount = client.messageCommands?.size || client.commands?.size || 0;
            const slashCommandCount = client.slashCommands?.size || 0;
            
            const getEmoji = (name: any, fallback: any) => {
                const emoji = client.emojis.cache.find((e: any) => e.name === name);
                if (emoji) return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
                return fallback;
            };
            const boxEmoji = EMOJIS.BOX;
            
            // Modern ve detaylı embed
            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🤖 Bot Bilgileri')
                .setDescription(`${client.user.username} hakkında detaylı bilgi`)
                .setThumbnail(client.user.displayAvatarURL({ size: 256, dynamic: true }))
                .addFields(
                    {
                        name: `${EMOJIS.CHART} Genel Bilgiler`,
                        value: [
                            `**${EMOJIS.USER} Bot Adı:** ${client.user.tag}`,
                            `**${EMOJIS.SETTINGS} Prefix:** \`${botPrefix}\``,
                            `**${EMOJIS.CROWN} Kurucu(lar):** ${botOwners}`,
                            `**${EMOJIS.UPTIME} Çalışma Süresi:** ${uptimeString}`,
                            `**${EMOJIS.PING} Ping:** \`${ping}ms\``,
                            `**${EMOJIS.SIGNAL} API Ping:** \`${client.ws.ping}ms\``
                        ].join('\n'),
                        inline: false
                    },
                    {
                        name: `${EMOJIS.GLOBE} İstatistikler`,
                        value: [
                            `**${EMOJIS.SERVER} Sunucular:** \`${totalGuilds}\``,
                            `**${EMOJIS.USERS} Üyeler:** \`${totalUsers.toLocaleString()}\``,
                            `**${EMOJIS.CHART} Toplam Komut:** \`${commandCount + slashCommandCount}\``
                        ].join('\n'),
                        inline: false
                    },
                    {
                        name: `${EMOJIS.BOOK} Teknik Bilgi`,
                        value: [
                            `**${boxEmoji} Discord.js:** \`v${djsVersion}\``,
                            `**${EMOJIS.NODE} Node.js:** \`v${nodeVersion}\``,
                            `**${EMOJIS.CLOCK} Açık Kalma Süresi:** \`${uptimeString}\``,
                            `**${EMOJIS.LIST} Komut Türleri:** \`Prefix: ${commandCount} • Slash: ${slashCommandCount}\``
                        ].join('\n'),
                        inline: false
                    }
                )
                .setFooter({ 
                    text: `${client.user.username} • ${new Date().toLocaleDateString('tr-TR')}`,
                    iconURL: client.user.displayAvatarURL() 
                })
                .setTimestamp();



            // Bot durumu
            const statusEmoji = {
                online: `${EMOJIS.DOT_GREEN} Çevrimiçi`,
                idle: `${EMOJIS.DOT_YELLOW} Boşta`,
                dnd: `${EMOJIS.DOT_RED} Rahatsız Etmeyin`,
                offline: `${EMOJIS.DOT_GRAY} Çevrimdışı`
            };

            const botStatus = client.user.presence?.status || 'offline';
            embed.addFields({
                name: `${EMOJIS.TREND} Bot Durumu`,
                value: `**${(statusEmoji as Record<string, string>)[botStatus]}**`,
                inline: true
            });

            // Bot RAM kullanımı
            const memoryUsage = process.memoryUsage();
            const usedMemory = Math.round(memoryUsage.heapUsed / 1024 / 1024);
            embed.addFields({
                name: `${EMOJIS.RAM} RAM Kullanımı`,
                value: `\`${usedMemory}MB\``,
                inline: true
            });

            // Links
            const links = [
                `${EMOJIS.BOT} [${client.user.username} Davet Et](https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands)`
            ].join(' • ');

            embed.addFields({
                name: `${EMOJIS.LINK} Bağlantılar`,
                value: links,
                inline: false
            });

            // Yükleniyor mesajını düzenle
            await msg.edit({ 
                content: '', 
                embeds: [embed] 
            });

        } catch (error: any) {
            console.error('Bot-info komut hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor('#FF0000')
                .setTitle('❌ Hata Oluştu')
                .setDescription('Bot bilgileri alınırken bir sorun oluştu.')
                .addFields({
                    name: 'Hata Detayı',
                    value: `\`\`\`${error.message.substring(0, 500)}\`\`\``
                })
                .setFooter({ text: 'Lütfen daha sonra tekrar deneyin' })
                .setTimestamp();

            await message.channel.send({ 
                embeds: [errorEmbed],
                allowedMentions: { repliedUser: false }
            });
        }
    },
    
    // Yardım bilgisi
    help: {
        name: 'bot-info',
        description: 'Bot hakkında detaylı teknik ve istatistiksel bilgiler gösterir',
        usage: '`.bot-info`',
        examples: ['`.bot-info` - Botun tüm bilgilerini gösterir'],
        aliases: ['botbilgi', 'bot', 'botinfo', 'istatistik', 'stats'],
        note: 'Bu komut botun teknik detaylarını ve performans istatistiklerini gösterir.'
    }
};
