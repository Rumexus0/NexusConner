import { Events, EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import fs = require('fs');
import path = require('path');

import db = require('../handlers/databaseHandler');
import * as pgDb from '../handlers/pgClient';
import nexusCore = require('../utils/nexusCore');

// Veritabanından komutları yükle
function loadCommands() {
    return db.getCustomCommands();
}

// Veritabanından izinleri yükle
function loadPermissions() {
    return db.getCommandPermissions();
}

// Veritabanına komutları kaydet
function saveCommands(commands: any) {
    db.setCustomCommands(commands);
    return true;
}

// Kullanıcı ID çıkar
function extractUserId(mention: any) {
    if (!mention) return null;
    const match = mention.match(/<@!?(\d+)>/);
    return match ? match[1] : null;
}

// Kullanıcının komutu kullanma yetkisi var mı kontrol et
function hasCommandPermission(serverId: any, commandName: any, userId: any) {
    const permissions = loadPermissions();

    // Sunucu için izinler yoksa false döndür
    if (!permissions[serverId]) return false;

    // Komut için izinler yoksa false döndür
    if (!permissions[serverId][commandName]) return false;

    // Kullanıcı izinli kullanıcılar listesinde mi kontrol et
    return permissions[serverId][commandName].includes(userId);
}

// CIHAZ KOMUTU FONKSİYONU
async function handleCihazCommand(message: any, args: any) {
    try {
        console.log('Cihaz komutu çağrıldı:', message.content);

        // Hedef kullanıcıyı belirle
        let targetUser;

        // 1. Mention kontrolü
        if (message.mentions && message.mentions.users && message.mentions.users.size > 0) {
            targetUser = message.mentions.users.first();
        }
        // 2. Args'ten kullanıcı ID'si
        else if (args && args.length > 0 && args[0]) {
            try {
                const userId = args[0].replace(/[<@!>]/g, '');
                if (/^\d+$/.test(userId)) {
                    targetUser = await message.client.users.fetch(userId);
                } else {
                    targetUser = message.author;
                }
            } catch (error: any) {
                targetUser = message.author;
            }
        }
        // 3. Hiçbir şey yoksa komutu kullanan
        else {
            targetUser = message.author;
        }

        // Hızlı yanıt gönder
        const loadingMsg = await message.reply(`${EMOJIS.SEARCH} Cihaz bilgileri aranıyor...`);

        // Üyeyi sunucudan al
        const member = await message.guild.members.fetch(targetUser.id).catch(() => null);

        if (!member) {
            return loadingMsg.edit(`${EMOJIS.ERROR} Bu kullanıcı sunucuda bulunamadı!`);
        }

        // Presence bilgilerini al
        const platforms = member.presence?.clientStatus || {};

        // Platform metni oluştur
        const platformTexts = [];
        if (platforms.desktop) platformTexts.push('🖥️ Masaüstü');
        if (platforms.mobile) platformTexts.push('📱 Mobil');
        if (platforms.web) platformTexts.push(`${EMOJIS.GLOBE} Web`);

        const platformText = platformTexts.length > 0 ?
            platformTexts.join('\n') : '📵 Çevrimdışı veya bilgi yok';

        // Durum bilgisi
        const status = member.presence?.status || 'offline';
        const statusMap = {
            'online': '<:nc_dot_green:1586389435451445310> Çevrimiçi',
            'idle': '<:nc_dot_yellow:1586395818120970260> Boşta',
            'dnd': '<:nc_dot_red:1586389438551040093> Rahatsız Etmeyin',
            'offline': '<:nc_dot_gray:1586817898092036236> Çevrimdışı'
        };

        // Embed oluştur
        const embed = new EmbedBuilder()
            .setColor(platformTexts.length > 0 ? '#00ff00' : '#ff0000')
            .setTitle(`📱 ${targetUser.username} Cihaz Bilgileri`)
            .setThumbnail(targetUser.displayAvatarURL({ size: 256 }))
            .addFields(
                {
                    name: `${EMOJIS.USER} Kullanıcı`,
                    value: `${targetUser.tag}\nID: ${targetUser.id}`,
                    inline: true
                },
                {
                    name: `${EMOJIS.CHART} Platformlar`,
                    value: platformText,
                    inline: true
                },
                {
                    name: `${EMOJIS.SEARCH} Durum`,
                    value: (statusMap as Record<string, string>)[status] || '⚪ Bilinmiyor',
                    inline: true
                }
            )
            .setFooter({
                text: `Komut: ${message.author.tag}`,
                iconURL: message.author.displayAvatarURL()
            })
            .setTimestamp();

        // Mesajı güncelle
        await loadingMsg.edit({
            content: null,
            embeds: [embed]
        });

        return true;

    } catch (error: any) {
        console.error('Cihaz komutu hatası:', error);

        // Hata mesajı göndermeyi dene
        try {
            await message.reply(`${EMOJIS.ERROR} Cihaz komutu çalıştırılırken bir hata oluştu!`);
        } catch (replyError: any) {
            console.error('Hata mesajı da gönderilemedi:', replyError);
        }
        return true;
    }
}

// AFK SİSTEMİ GLOBAL DEĞİŞKENİ VE JSON DESTEĞİ - KALDIRILDI, VERİTABANINA GEÇİLDİ
function loadAfkData() {
    return db.getAfkUsers();
}

if (!global.afkUsers) {
    global.afkUsers = loadAfkData();
}
if (!global.afkTimers) {
    global.afkTimers = new Map();
}

// Sürekli güncellenen zaman hesaplama fonksiyonu
function calculateTime(startTime: any) {
    const now = Date.now();
    const diff = now - startTime;

    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    let timeString = '';

    if (days > 0) {
        timeString += `${days} gün `;
    }
    if (hours > 0) {
        timeString += `${hours % 24} saat `;
    }
    if (minutes > 0) {
        timeString += `${minutes % 60} dakika `;
    }
    timeString += `${seconds % 60} saniye`;

    return timeString.trim();
}

// AFK KOMUTU FONKSİYONU - DÜZELTİLDİ
async function handleAfkCommand(message: any, args: any, client: any) {
    try {
        // AFK anahtarı (sunucu-kullanıcı kombinasyonu)
        const afkKey = `${message.guild.id}-${message.author.id}`;

        // ✅ SADECE TEPKİ
        await message.react('✅');

        // Kullanıcı zaten AFK ise (AFK'dan çıkış)
        if (global.afkUsers && global.afkUsers!.has(afkKey)) {
            const afkData = global.afkUsers!.get(afkKey);

            // Zamanlayıcıyı durdur
            if (global.afkTimers!.has(afkKey)) {
                clearInterval(global.afkTimers!.get(afkKey));
                global.afkTimers!.delete(afkKey);
            }

            // İsmi eski haline döndür
            if (afkData.nicknameChanged) {
                try {
                    await message.member.setNickname(afkData.originalNickname);
                } catch (err: any) {
                    // Hata yok say
                }
            }

            // İSTENİLEN FORMATTA MESAJ (TIMESTAMP)
            const exitMessage = await message.channel.send(`**${message.author}** AFK modundan başarıyla çıktın, <t:${Math.floor(afkData.time / 1000)}:R> AFK moduna girmişsin.`);

            // AFK listesinden çıkar
            global.afkUsers!.delete(afkKey);
            await pgDb.deleteAfkUser(afkKey);

            // Mesajları 10 saniye sonra sil
            setTimeout(() => {
                message.delete().catch(() => { });
                exitMessage.delete().catch(() => { });
            }, 10000);

        } else {
            // Kullanıcı AFK değilse (AFK'ya giriş)
            const reason = args.join(' ') || 'Sebep belirtilmedi';

            // Eski nick'i kaydet
            const originalNickname = message.member.nickname || message.author.username;
            let cleanOriginalNickname = originalNickname;
            if (originalNickname.startsWith('[AFK] ')) {
                cleanOriginalNickname = originalNickname.replace('[AFK] ', '');
            }

            // AFK moduna geç
            const afkData = {
                reason: reason,
                time: Date.now(),
                originalNickname: cleanOriginalNickname,
                nicknameChanged: false,
                userId: message.author.id,
                guildId: message.guild.id,
                username: message.author.username
            };

            // Nickname değiştirmeyi dene
            try {
                const newNickname = `[AFK] ${cleanOriginalNickname}`.substring(0, 32);
                await message.member.setNickname(newNickname);
                afkData.nicknameChanged = true;
            } catch (error: any) {
                // Hata yok say
            }

            // AFK listesine ekle
            global.afkUsers!.set(afkKey, afkData);
            await pgDb.setAfkUser(afkKey, afkData);

            // Sadece tepki eklendi, mesaj atılmayacak ve silinmeyecek.

            console.log(`✅ ${message.author.tag} AFK moduna girdi. Toplam AFK kullanıcı: ${global.afkUsers!.size}`);
        }

        return true;

    } catch (error: any) {
        console.error('AFK komutu hatası:', error);
        return true;
    }
}

// Özel komut işleyici
async function handleCustomCommand(message: any, prefix: any, client: any) {
    try {
        if (!message.content.startsWith(prefix)) return false;

        const serverId = message.guild.id;
        const commandText = message.content.slice(prefix.length).trim();
        const args = commandText.split(/\s+/);
        const commandName = args[0].toLowerCase();

        // CIHAZ VE AFK KOMUTLARI ÖZEL KONTROLDEN ÇIKARILDI (Aşağıda izin sisteminden sonra çalışacak)


        // Komutları yükle
        let commands = loadCommands();

        // Komutu kontrol et
        if (!commands[serverId] || !commands[serverId][commandName]) {
            return false;
        }

        const commandData = commands[serverId][commandName];

        // İZİN KONTROLÜ
        const hasPermission = message.member.permissions.has('ManageRoles') ||
            hasCommandPermission(serverId, commandName, message.author.id);

        if (!hasPermission) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **${prefix}${commandName}** komutunu kullanma yetkiniz bulunmuyor!`);

            await message.reply({ embeds: [errorEmbed] });
            return true;
        }

        // Kullanıcı kontrol
        if (args.length < 2) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Doğru kullanım: \`${prefix}${commandName} @kullanıcı\``);

            await message.reply({ embeds: [errorEmbed] });
            return true;
        }

        const userId = extractUserId(args[1]);
        if (!userId) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Geçerli bir kullanıcı etiketlemelisin!`);

            await message.reply({ embeds: [errorEmbed] });
            return true;
        }

        // Kullanıcıyı bul
        let member;
        try {
            member = await message.guild.members.fetch(userId);
        } catch (error: any) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Belirtilen kullanıcı sunucuda bulunamadı!`);

            await message.reply({ embeds: [errorEmbed] });
            return true;
        }

        // Rolü bul
        const role = message.guild.roles.cache.get(commandData.roleId);
        if (!role) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Bu komutun rolü artık mevcut değil!`);

            await message.reply({ embeds: [errorEmbed] });
            return true;
        }

        // Bot kontrol
        const botMember = message.guild.members.me;
        if (role.position >= botMember.roles.highest.position) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **${role.name}** rolü botun rolünden yüksek!`);

            await message.reply({ embeds: [errorEmbed] });
            return true;
        }

        // TOGGLE: Rol varsa al, yoksa ver
        const hasRole = member.roles.cache.has(role.id);
        let actionColor, actionTitle, actionDescription, actionEmoji;

        if (hasRole) {
            await member.roles.remove(role);
            actionColor = 0xED4245; // Kırmızı
            actionTitle = '<:nc_error:1586389445400076321> Rol Alındı';
            actionDescription = `**${member.user.tag}** kullanıcısından **${role.name}** rolü alındı!`;
            actionEmoji = '<:nc_error:1586389445400076321>';
            commandData.lastAction = 'removed';
        } else {
            await member.roles.add(role);
            actionColor = 0x57F287; // Yeşil
            actionTitle = '<:nc_success:1586389522743164950> Rol Verildi';
            actionDescription = `**${member.user.tag}** kullanıcısına **${role.name}** rolü verildi!`;
            actionEmoji = '<:nc_success:1586389522743164950>';
            commandData.lastAction = 'added';
        }

        // Güncelle
        commandData.usageCount = (commandData.usageCount || 0) + 1;
        commandData.lastUsed = new Date().toISOString();

        commands[serverId][commandName] = commandData;
        saveCommands(commands);

        // Embed oluştur
        const actionEmbed = new EmbedBuilder()
            .setColor(actionColor)
            .setDescription(`${actionEmoji} ${actionDescription}`);

        await message.reply({ embeds: [actionEmbed] });
        return true;

    } catch (error: any) {
        console.error('Özel komut hatası:', error);

        const errorEmbed = new EmbedBuilder()
            .setColor(0xED4245)
            .setDescription(`${EMOJIS.ERROR} Rol işlemi sırasında bir hata oluştu!\n\`${error.message}\``);

        await message.reply({ embeds: [errorEmbed] });
        return true;
    }
}

// MESAJ KONTROLÜ İÇİN AFK SİSTEMİ - DÜZELTİLDİ
async function checkAfkSystem(message: any) {
    try {
        // 1. Mesajı yazanın AFK'dan çıkması
        const userAfkKey = `${message.guild.id}-${message.author.id}`;

        if (global.afkUsers && global.afkUsers!.has(userAfkKey)) {
            const afkData = global.afkUsers!.get(userAfkKey);

            // İsmi eski haline döndür
            if (afkData.nicknameChanged) {
                try {
                    await message.member.setNickname(afkData.originalNickname);
                } catch (err: any) {
                    // Hata yok say
                }
            }

            // İSTENİLEN FORMATTA MESAJ (TIMESTAMP)
            const exitMsg = await message.channel.send(`**${message.author}** AFK modundan başarıyla çıktın, <t:${Math.floor(afkData.time / 1000)}:R> AFK moduna girmişsin.`);

            // AFK listesinden çıkar
            global.afkUsers!.delete(userAfkKey);
            await pgDb.deleteAfkUser(userAfkKey);

            console.log(`✅ ${message.author.tag} AFK modundan çıktı. Kalan AFK kullanıcı: ${global.afkUsers!.size}`);

            // Mesajı 10 saniye sonra sil
            setTimeout(() => {
                exitMsg.delete().catch(() => { });
            }, 10000);
        }

        // 2. Etiketlenen kullanıcıların AFK olup olmadığını kontrol et
        if (message.mentions && message.mentions.users && message.mentions.users.size > 0) {
            for (const [id, mentionedUser] of message.mentions.users) {
                if (mentionedUser.bot) continue; // Botları yoksay

                const mentionedAfkKey = `${message.guild.id}-${mentionedUser.id}`;
                if (global.afkUsers && global.afkUsers!.has(mentionedAfkKey)) {
                    const afkData = global.afkUsers!.get(mentionedAfkKey);

                    // AFK bildirim mesajı (TIMESTAMP)
                    const afkNotifyMessage = await message.reply(`⏸️ **${mentionedUser.username}** şu anda AFK! (<t:${Math.floor(afkData.time / 1000)}:R> AFK) - Sebep: \`${afkData.reason}\``);

                    // Bildirimi 10 saniye sonra sil
                    setTimeout(async () => {
                        try {
                            await afkNotifyMessage.delete().catch(() => { });
                        } catch (error: any) {
                            // Hata yok say
                        }
                    }, 10000);

                    break; // Sadece ilk etiketlenen AFK kullanıcı için bildirim gönder
                }
            }
        }
    } catch (error: any) {
        console.error('AFK kontrol hatası:', error);
    }
}

// Komut loglama yardımcı fonksiyonu
async function logPrefixCommand(message: any, commandName: any, args: any, prefix: any) {
    try {
        const db = require('../handlers/databaseHandler');
        const logData = db.getKomutLogChannel(message.guild.id);
        if (logData) {
            const logChannel = message.guild.channels.cache.get(logData.log_channel_id);
            const embed = new EmbedBuilder()
                .setColor(0x34495E)
                .setTitle('⌨️ Prefix Komutu Kullanıldı')
                .setDescription([
                    `• **Kullanıcı:** ${message.author} (\`${message.author.tag}\`)`,
                    `• **Komut:** \`${prefix}${commandName}${args.length > 0 ? ' ' + args.join(' ') : ''}\``,
                    `• **Kanal:** ${message.channel} (\`#${message.channel.name}\`)`,
                    `• **Zaman:** <t:${Math.floor(Date.now() / 1000)}:F>`
                ].join('\n'))
                .setTimestamp();

            const webhookLogger = require('../utils/webhookLogger');
            await webhookLogger.send(message.guild, logData.log_channel_id, 'komut', { embeds: [embed] });
        }
    } catch (error: any) {
        console.error('Prefix komut loglama hatası:', error);
    }
}

// === REKLAM VE SPAM KORUMA SİSTEMİ ===
const spamMap = new Map(); // userId -> { messages: [], lastMessage: '' }

const SPAM_THRESHOLD = 5; // Aynı mesajı 5 kez tekrarlarsa spam
const SPAM_INTERVAL = 10000; // 10 saniye içinde

// === BOT ETİKET SPAM KORUMA ===
const botMentionSpam = new Map(); // userId -> { timestamps: [], warned: false }
const BOT_SPAM_THRESHOLD = 4; // 4 etiket = spam
const BOT_SPAM_INTERVAL = 10000; // 5 saniye içinde
const MAX_WARNINGS = 5; // 5 uyarı sonrası timeout
const TIMEOUT_DURATION = 10 * 60 * 1000; // 10 dakika timeout

async function checkSpamProtection(message: any) {
    try {
        const db = require('../handlers/databaseHandler');
        const webhookLogger = require('../utils/webhookLogger');
        const uyariLog = db.getUyariLogChannel(message.guild.id);

        // Sistemin log kanalı yoksa log atmaz, ama spam algılaması ve silmesi çalışmaya devam eder

        // Üye verisi yoksa çekmeyi dene
        let member = message.member;
        if (!member) {
            member = await message.guild.members.fetch(message.author.id).catch(() => null);
        }
        if (!member) return false;

        // Yöneticileri ve yetkilileri atla
        if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return false;
        if (member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return false;

        const content = message.content.toLowerCase();
        const userId = message.author.id;
        const guildId = message.guild.id;

        let detected = false;
        let reason = '';

        // Regex'leri içeride tanımlıyoruz ki global state sorunu yaratmasın
        const DISCORD_INVITE_REGEX = /(discord\.(gg|io|me|li|com\/(invite|channels))|discordapp\.com\/invite)\/[a-zA-Z0-9]+/i;
        const URL_REGEX = /(https?:\/\/[^\s]+)|(www\.[^\s]+)|([a-zA-Z0-9-]+\.[a-zA-Z]{2,6}(\/[^\s]*)?)/gi;

        // Hızlı ön tarama (Rust native addon varsa Aho-Corasick ile, yoksa JS fallback)
        const quickScan = nexusCore.scanMessage(content, [], { checkLinks: true, checkCaps: false });

        // 1. Discord davet linki kontrolü
        if ((quickScan.hasInvite || content.toLowerCase().includes('discord')) && DISCORD_INVITE_REGEX.test(content)) {
            detected = true;
            reason = 'Discord davet linki paylaşımı';
        }

        // 2. Harici URL/reklam kontrolü
        if (!detected && (quickScan.hasLink || content.includes('.'))) {
            const urls = content.match(URL_REGEX);
            if (urls && urls.length > 0) {
                // Güvenli domainler (reklam sayılmayacak siteler)
                const safedomains = [
                    'tenor.com', 'giphy.com', 'imgur.com', 'youtube.com', 'youtu.be',
                    'twitch.tv', 'twitter.com', 'x.com', 'spotify.com', 'discord.com',
                    'discordapp.com', 'github.com'
                ];

                const hasUnsafeUrl = urls.some((url: any) => {
                    const cleanUrl = url.toLowerCase();
                    
                    // Sadece dosya adı olan resim/medya uzantılarını link olarak sayma (örn: merhaba.gif)
                    if (/^[a-z0-9-_]+\.(gif|png|jpg|jpeg|webp|mp4)$/i.test(cleanUrl)) {
                        return false; 
                    }

                    return !safedomains.some(safe => cleanUrl.includes(safe));
                });

                if (hasUnsafeUrl) {
                    detected = true;
                    reason = 'Reklam veya harici link paylaşımı';
                }
            }
        }

        // 3. Spam kontrolü (hızlı veya aynı mesajı arka arkaya gönderme)
        if (!detected) {
            const now = Date.now();
            if (!spamMap.has(userId)) {
                spamMap.set(userId, { messages: [] });
            }
            const userData = spamMap.get(userId);

            // Eski mesajları temizle (10 saniyeden eski olanları)
            userData.messages = userData.messages.filter((t: any) => now - t < SPAM_INTERVAL);

            // Zaman damgasını ekle
            userData.messages.push(now);

            // Eğer 10 saniye içinde eşik değeri aşılırsa (5 mesaj)
            if (userData.messages.length >= SPAM_THRESHOLD) {
                detected = true;
                reason = 'Spam (hızlı) mesaj gönderimi';
                userData.messages = [];
            }

            spamMap.set(userId, userData);
        }

        if (!detected) return false;

        // İHLAL TESPİT EDİLDİ - İŞLEMLER

        // Mesajı sil
        await message.delete().catch(() => { });

        // Uyarı sayısını artır (Veritabanında uyarı tablosu varsa)
        let warnCount = 1;
        try {
            warnCount = db.incrementUyari(guildId, userId);
        } catch (e: any) {
            // Uyarı tablosu yoksa veya silinmişse yoksay
        }

        const logChannelId = (uyariLog && uyariLog.enabled) ? uyariLog.log_channel_id : null;

        if (warnCount >= MAX_WARNINGS) {
            // Timeout uygula
            try {
                await message.member.timeout(TIMEOUT_DURATION, `Otomatik: ${MAX_WARNINGS} uyarı sonrası timeout (${reason})`);

                try {
                    db.setUyariTimedOut(guildId, userId);
                } catch (e: any) {
                    // Veritabanı tablosu yoksa yoksay
                }

                // Kullanıcıya DM gönder
                const dmEmbed = new EmbedBuilder()
                    .setColor(0xE74C3C)
                    .setTitle('⛔ Timeout Uygulandı!')
                    .setDescription(`**${message.guild.name}** sunucusunda ${MAX_WARNINGS} uyarıya ulaştığınız için **10 dakika** timeout aldınız.`)
                    .addFields({ name: `${EMOJIS.LIST} Son Sebep`, value: reason })
                    .setTimestamp();
                await message.author.send({ embeds: [dmEmbed] }).catch(() => { });

                // Kanala bildir
                const channelMsg = await message.channel.send({
                    embeds: [new EmbedBuilder()
                        .setColor(0xE74C3C)
                        .setTitle('⛔ Kullanıcı Timeout Aldı')
                        .setDescription(`${message.author} kullanıcısı **${MAX_WARNINGS}** uyarıya ulaştığı için **10 dakika** timeout aldı.\n**Sebep:** ${reason}`)
                        .setTimestamp()]
                });
                setTimeout(() => channelMsg.delete().catch(() => { }), 10000);

                // Log kanalına gönder
                if (logChannelId) {
                    const logEmbed = new EmbedBuilder()
                        .setColor(0xE74C3C)
                        .setTitle('⛔ Otomatik Timeout Uygulandı')
                        .addFields(
                            { name: `${EMOJIS.USER} Kullanıcı`, value: `${message.author} (\`${message.author.tag}\`)`, inline: true },
                            { name: `${EMOJIS.ID} ID`, value: `\`${userId}\``, inline: true },
                            { name: `${EMOJIS.WARN} Toplam Uyarı`, value: `\`${warnCount}\``, inline: true },
                            { name: `${EMOJIS.LIST} Sebep`, value: reason, inline: false },
                            { name: `${EMOJIS.CLOCK} Süre`, value: '10 dakika', inline: true },
                            { name: '📍 Kanal', value: `${message.channel}`, inline: true },
                            { name: `${EMOJIS.CLOCK} Zaman`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
                        )
                        .setThumbnail(message.author.displayAvatarURL())
                        .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                        .setTimestamp();
                    await webhookLogger.send(message.guild, logChannelId, 'uyari', { embeds: [logEmbed] });
                }
            } catch (timeoutError: any) {
                console.error('Timeout uygulama hatası:', timeoutError);
            }
        } else {
            // Uyarı ver
            const warnMsg = await message.channel.send({
                embeds: [new EmbedBuilder()
                    .setColor(0xFFA500)
                    .setTitle('⚠️ Uyarı!')
                    .setDescription(`${message.author}, **${reason}** tespit edildi!\nUyarı: **${warnCount}/${MAX_WARNINGS}** — ${MAX_WARNINGS} uyarıda timeout atılacak.`)
                    .setTimestamp()]
            });
            setTimeout(() => warnMsg.delete().catch(() => { }), 8000);

            // Log kanalına gönder
            if (logChannelId) {
                const logEmbed = new EmbedBuilder()
                    .setColor(0xFFA500)
                    .setTitle('⚠️ Uyarı Verildi')
                    .addFields(
                        { name: `${EMOJIS.USER} Kullanıcı`, value: `${message.author} (\`${message.author.tag}\`)`, inline: true },
                        { name: `${EMOJIS.WARN} Uyarı`, value: `\`${warnCount}/${MAX_WARNINGS}\``, inline: true },
                        { name: `${EMOJIS.LIST} Sebep`, value: reason, inline: false },
                        { name: '📍 Kanal', value: `${message.channel}`, inline: true },
                        { name: `${EMOJIS.CHAT} Mesaj`, value: content.substring(0, 200) || 'İçerik yok', inline: false }
                    )
                    .setThumbnail(message.author.displayAvatarURL())
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();
                await webhookLogger.send(message.guild, logChannelId, 'uyari', { embeds: [logEmbed] });
            }
        }

        return true; // Mesaj işlendi, devam etme
    } catch (error: any) {
        console.error('Spam koruma hatası:', error);
        return false;
    }
}

// === KELİME TÜRETMECE OYUNU ===
let turkishSpellChecker: any = null;
let isSpellCheckerLoading = false;

// === ENGLISH WORD GAME ===
let englishSpellChecker: any = null;
let isEnglishSpellCheckerLoading = false;

async function getEnglishSpellChecker() {
    if (englishSpellChecker) return englishSpellChecker;
    if (isEnglishSpellCheckerLoading) return null;

    isEnglishSpellCheckerLoading = true;
    try {
        const nspell = require('nspell');
        const dictModule = await import('dictionary-en');
        const dictionaryEn = dictModule.default;
        englishSpellChecker = nspell(dictionaryEn.aff, dictionaryEn.dic);
    } catch (e: any) {
        console.error("English spell checker loading error:", e);
    }
    isEnglishSpellCheckerLoading = false;
    return englishSpellChecker;
}

async function getSpellChecker() {
    if (turkishSpellChecker) return turkishSpellChecker;
    if (isSpellCheckerLoading) return null; // Yüklenirken engellememek için geçici olarak null döndür

    isSpellCheckerLoading = true;
    try {
        const nspell = require('nspell');
        const dictModule = await import('dictionary-tr');
        const dictionaryTr = dictModule.default;
        turkishSpellChecker = nspell(dictionaryTr.aff, dictionaryTr.dic);
    } catch (e: any) {
        console.error("Kelime denetimi yükleme hatası:", e);
    }
    isSpellCheckerLoading = false;
    return turkishSpellChecker;
}
async function checkKelimeOyun(message: any) {
    try {
        const db = require('../handlers/databaseHandler');
        const channelId = db.getKelimeOyunKanal(message.guild.id);

        if (!channelId || message.channel.id !== channelId) return false;

        // Mesaj prefix ile başlıyorsa yoksay (.kelime-turetmece kapat çalışabilmeli)
        let prefix = message.client.config?.bot?.prefix || '.';
        const guildSettings = db.getGuildSettings(message.guild.id);
        if (guildSettings && guildSettings.prefix_enabled) {
            prefix = guildSettings.prefix_value || message.client.config?.bot?.prefix || '.';
        }
        if (message.content.startsWith(prefix)) return false;

        const content = message.content.trim().toLowerCase();

        // Sadece tek bir kelime olmalı (boşluk içeremez)
        if (content.includes(' ')) {
            await message.delete().catch(() => { });
            const m = await message.channel.send(`${message.author}, Kelimeler tek kelimelik olmalıdır (boşluk içeremez).`);
            setTimeout(() => m.delete().catch(() => { }), 4000);
            return true;
        }

        // Türkçe karakter dahil sadece harf içermeli
        if (!/^[a-zçğıiöşü]+$/.test(content)) {
            await message.delete().catch(() => { });
            const m = await message.channel.send(`${message.author}, Lütfen sadece harf içeren kelimeler yazın!`);
            setTimeout(() => m.delete().catch(() => { }), 4000);
            return true;
        }

        // Son harfi ğ olamaz
        if (content.endsWith('ğ')) {
            await message.delete().catch(() => { });
            const m = await message.channel.send(`${message.author}, Sonu **"ğ"** ile biten kelimeler oyunun tıkanmasına sebep olduğu için kullanılamaz! Lütfen başka bir kelime yazın.`);
            setTimeout(() => m.delete().catch(() => { }), 5000);
            return true;
        }

        // Türkçe Sözlük Kontrolü (Hunspell / nspell)
        try {
            const spell = await getSpellChecker();
            if (spell && !spell.correct(content)) {
                await message.delete().catch(() => { });
                const m = await message.channel.send(`${message.author}, **"${content}"** geçerli bir Türkçe kelime değil! Lütfen anlamlı bir kelime yazın.`);
                setTimeout(() => m.delete().catch(() => { }), 4000);
                return true;
            }
        } catch (err: any) {
            console.error('Sözlük kontrol hatası:', err.message);
        }

        const gameData = db.getKelimeOyunVeri(message.guild.id);

        if (gameData && gameData.last_word) {
            // Aynı kullanıcı arka arkaya yazamaz
            if (gameData.last_user === message.author.id) {
                await message.delete().catch(() => { });
                const m = await message.channel.send(`${message.author}, Arka arkaya iki kelime yazamazsınız! Başka birinin yazmasını bekleyin.`);
                setTimeout(() => m.delete().catch(() => { }), 4000);
                return true;
            }

            // Önceki kelimenin son harfi ile başlamalı
            const lastLetter = gameData.last_word.slice(-1);
            if (!content.startsWith(lastLetter)) {
                await message.delete().catch(() => { });
                const m = await message.channel.send(`${message.author}, Kelimeniz **"${lastLetter.toUpperCase()}"** harfi ile başlamalıdır!`);
                setTimeout(() => m.delete().catch(() => { }), 4000);
                return true;
            }
        }

        // Kelime daha önce kullanılmış mı?
        if (db.isKelimeUsed(message.guild.id, content)) {
            await message.delete().catch(() => { });
            const m = await message.channel.send(`${message.author}, **"${content}"** kelimesi daha önce kullanılmış! Lütfen başka bir kelime türetin.`);
            setTimeout(() => m.delete().catch(() => { }), 4000);
            return true;
        }

        // Geçerli kelime, veritabanına ekle
        db.addKelimeOyunWord(message.guild.id, content, message.author.id);

        // Tik emojisi ekle
        await message.react('✅').catch(() => { });

        return true; // İşlendi
    } catch (error: any) {
        console.error('Kelime oyun hatası:', error);
        return false;
    }
}

async function checkEnglishWordGame(message: any) {
    try {
        const db = require('../handlers/databaseHandler');
        const channelId = db.getEnglishWordGameKanal(message.guild.id);

        if (!channelId || message.channel.id !== channelId) return false;

        let prefix = message.client.config?.bot?.prefix || '.';
        const guildSettings = db.getGuildSettings(message.guild.id);
        if (guildSettings && guildSettings.prefix_enabled) {
            prefix = guildSettings.prefix_value || message.client.config?.bot?.prefix || '.';
        }
        if (message.content.startsWith(prefix)) return false;

        const content = message.content.trim().toLowerCase();

        // Single word only
        if (content.includes(' ')) {
            await message.delete().catch(() => { });
            const m = await message.channel.send(`${message.author}, Please write a single word (no spaces allowed).`);
            setTimeout(() => m.delete().catch(() => { }), 4000);
            return true;
        }

        // English letters only
        if (!/^[a-z]+$/.test(content)) {
            await message.delete().catch(() => { });
            const m = await message.channel.send(`${message.author}, Please write a word containing only English letters!`);
            setTimeout(() => m.delete().catch(() => { }), 4000);
            return true;
        }

        // English Dictionary Check
        try {
            const spell = await getEnglishSpellChecker();
            if (spell && !spell.correct(content)) {
                await message.delete().catch(() => { });
                const m = await message.channel.send(`${message.author}, **"${content}"** is not a valid English word! Please write a meaningful word.`);
                setTimeout(() => m.delete().catch(() => { }), 4000);
                return true;
            }
        } catch (err: any) {
            console.error('English spell check error:', err.message);
        }

        const gameData = db.getEnglishWordGameVeri(message.guild.id);

        if (gameData && gameData.last_word) {
            // Can't write twice in a row
            if (gameData.last_user === message.author.id) {
                await message.delete().catch(() => { });
                const m = await message.channel.send(`${message.author}, You cannot write two words in a row! Wait for someone else.`);
                setTimeout(() => m.delete().catch(() => { }), 4000);
                return true;
            }

            // Must start with last letter
            const lastLetter = gameData.last_word.slice(-1);
            if (!content.startsWith(lastLetter)) {
                await message.delete().catch(() => { });
                const m = await message.channel.send(`${message.author}, Your word must start with the letter **"${lastLetter.toUpperCase()}"**!`);
                setTimeout(() => m.delete().catch(() => { }), 4000);
                return true;
            }
        }

        // Check if word is already used
        if (db.isEnglishWordUsed(message.guild.id, content)) {
            await message.delete().catch(() => { });
            const m = await message.channel.send(`${message.author}, The word **"${content}"** has already been used! Please derive another word.`);
            setTimeout(() => m.delete().catch(() => { }), 4000);
            return true;
        }

        // Add to database
        db.addEnglishWordGameWord(message.guild.id, content, message.author.id);

        // Add checkmark emoji
        await message.react('✅').catch(() => { });

        return true;
    } catch (error: any) {
        console.error('English Word Game error:', error);
        return false;
    }
}

export = {
    name: Events.MessageCreate,
    async execute(message: any) {
        if (message.author.bot) return;
        if (message.system) return;
        if (!message.guild) return;

        // === MESAJ AKTİVİTE TAKİBİ ===
        const { getTodayUTC } = require('../utils/timeRangeHelper');
        const db = require('../handlers/databaseHandler');
        
        // Sadece prefixsiz ve botsuz mesajları debounce'layarak veya direkt takip edelim
        // (Her mesaja 1 ekliyoruz, upsert ile)
        db.incrementMessageCount(message.guild.id, message.author.id, message.channel.id, getTodayUTC());

        let prefix = message.client.config?.bot?.prefix || '.';
        const client = message.client;
        const guildSettings = client.settingsCache ? client.settingsCache.get(message.guild.id) : db.getGuildSettings(message.guild.id);
        if (guildSettings && guildSettings.prefix_enabled) {
            prefix = guildSettings.prefix_value || message.client.config?.bot?.prefix || '.';
        }

        // === BAKIM MODU KONTROLÜ ===
        try {
            const maintenanceRow = db.db.prepare('SELECT * FROM maintenance_mode WHERE id = 1 AND enabled = 1').get();
            if (maintenanceRow) {
                const owners = message.client.config?.bot?.owners || [];
                const isOwner = owners.includes(message.author.id);
                
                const cmdText = message.content.startsWith(prefix) ? message.content.slice(prefix.length).trim().split(/ +/)[0]?.toLowerCase() : '';
                const isBakimCmd = ['bakım', 'bakim', 'maintenance'].includes(cmdText);

                // Eğer komutu yazan bot sahibi ise VE yazılan komut .bakım ise geçişe izin ver
                if (isOwner && isBakimCmd) {
                    // .bakım komutunun çalışmasına izin ver (bakımı kapatabilsin)
                } else {
                    // Geri kalan TÜM durumlarda (bot sahipleri dahil diğer tüm komutlar) engelle!
                    const isCommand = message.content.startsWith(prefix) || 
                        message.content.startsWith('n+') || 
                        message.content.startsWith('p!') ||
                        ['!profile', '!level', '!lvl', '!rank', '!xp', '!emoji'].some(cmd => message.content.startsWith(cmd));

                    if (isCommand) {
                        const maintenanceEmbed = new EmbedBuilder()
                            .setColor(0xFF6B35)
                            .setTitle('🛠️ Bakım Modu')
                            .setDescription(`Bot şu anda bakım modundadır.\n\n**Sebep:** ${maintenanceRow.reason}`)
                            .setFooter({ text: 'Lütfen daha sonra tekrar deneyin.' })
                            .setTimestamp();
                        message.reply({ embeds: [maintenanceEmbed] }).catch(() => {});
                    }
                    return; // Bakım modundayken hiçbir komut veya özellik çalışmasın!
                }
            }
        } catch (e: any) {
            // maintenance_mode tablosu yoksa hata yoksay
        }

        // 0. KELİME TÜRETMECE OYUNU KONTROLÜ
        // Sistem bazlı bakım kontrolü: oyun sistemi
        try {
            const oyunMaint = db.getSystemMaintenance('oyun');
            if (oyunMaint) {
                // Oyun sistemi bakımda — kelime oyunlarını atla
            } else {
                if (await checkKelimeOyun(message)) return;
            }
        } catch (e: any) {
            if (await checkKelimeOyun(message)) return;
        }

        // 0.5. ENGLISH WORD GAME KONTROLÜ
        try {
            const oyunMaint = db.getSystemMaintenance('oyun');
            if (!oyunMaint) {
                if (await checkEnglishWordGame(message)) return;
            }
        } catch (e: any) {
            if (await checkEnglishWordGame(message)) return;
        }

        // 1. AFK SİSTEMİ KONTROLÜ - TÜM MESAJLAR İÇİN (prefix'ten bağımsız)
        await checkAfkSystem(message);

        // 1.5 REKLAM VE SPAM KORUMA KONTROLÜ
        if (await checkSpamProtection(message)) return; // Eğer uyarı sistemi mesajı işlediyse dur

        // 1.55 ÖNERİ KANALI SİSTEMİ
        if (guildSettings && guildSettings.suggestion_channel_enabled && guildSettings.suggestion_channel_id) {
            if (message.channel.id === guildSettings.suggestion_channel_id) {
                try {
                    const suggestionContent = message.content;
                    const attachments = [...message.attachments.values()];
                    
                    // Boş mesaj kontrolü
                    if (!suggestionContent && attachments.length === 0) return;
                    
                    // Orijinal mesajı sil
                    await message.delete().catch(() => {});
                    
                    // Embed oluştur
                    const suggestionEmbed = new EmbedBuilder()
                        .setColor(0x5865F2)
                        .setAuthor({
                            name: `${message.author.displayName || message.author.username}`,
                            iconURL: message.author.displayAvatarURL({ size: 64 })
                        })
                        .setTitle('💡 Yeni Öneri')
                        .setDescription(suggestionContent || '*Ek dosya ile gönderildi*')
                        .setFooter({ text: `Öneri ID: ${Date.now().toString(36).toUpperCase()} • Kullanıcı ID: ${message.author.id}` })
                        .setTimestamp();
                    
                    // Eğer resim eki varsa ekle
                    if (attachments.length > 0 && attachments[0].contentType?.startsWith('image/')) {
                        suggestionEmbed.setImage(attachments[0].url);
                    }
                    
                    const suggestionMsg = await message.channel.send({ embeds: [suggestionEmbed] });
                    
                    // Oylama tepkileri ekle
                    await suggestionMsg.react('✅');
                    await suggestionMsg.react('❌');
                    
                    return; // Öneri olarak işlendi, başka komut çalışmasın
                } catch (error: any) {
                    console.error('Öneri kanalı hatası:', error);
                }
            }
        }

        // 1.6 LEVEL SİSTEMİ - Her mesajda XP kazandır
        // Sistem bazlı bakım kontrolü: level sistemi
        if (client.levelHandler) {
            try {
                const levelMaint = db.getSystemMaintenance('level');
                if (!levelMaint) {
                    await client.levelHandler.handleMessage(message);
                }
            } catch (error: any) {
                // Level sistemi hataları bot akışını kesmemeli
            }
        }

        // 1.7 GROQ AI SOHBET SİSTEMİ - Bota etiket atıldığında veya yanıt verildiğinde çalışır
        let isReplyToBot = false;
        if (message.reference && message.reference.messageId) {
            const repliedMsg = message.channel.messages.cache.get(message.reference.messageId);
            if (repliedMsg && repliedMsg.author.id === client.user.id) {
                isReplyToBot = true;
            } else if (message.mentions.repliedUser && message.mentions.repliedUser.id === client.user.id) {
                isReplyToBot = true;
            }
        }

        const isMentioned = message.mentions.has(client.user.id);

        // Eğer mesaj prefix ile başlıyorsa (komut ise), AI'yı atla - komutlar her zaman öncelikli
        const isCommandMessage = message.content.startsWith(prefix) || 
            message.content.startsWith('n+') || 
            message.content.startsWith('p!') ||
            ['!profile', '!level', '!lvl', '!rank', '!xp', '!emoji'].some(cmd => message.content.startsWith(cmd));

        if (client.chatAI && (isMentioned || isReplyToBot) && !isCommandMessage) {
            // Check if AI is enabled for this guild
            if (guildSettings && guildSettings.ai_system_enabled === 0) {
                return; // AI is disabled
            }
            // Sistem bazlı bakım kontrolü: AI sohbet sistemi
            try {
                const aiMaint = db.getSystemMaintenance('ai_sohbet');
                if (aiMaint) {
                    return message.reply(`${EMOJIS.SETTINGS} AI sohbet sistemi şu anda bakım modundadır. Lütfen daha sonra tekrar deneyin.`).catch(() => {});
                }
            } catch (e: any) {}

            // === BOT ETİKET SPAM KONTROLÜ ===
            const spamUserId = message.author.id;
            const now = Date.now();

            if (botMentionSpam.size > 500) {
                const cutoff = now - 60000;
                for (const [uid, udata] of botMentionSpam.entries()) {
                    if (!udata.timestamps?.length || Math.max(...udata.timestamps) < cutoff) {
                        botMentionSpam.delete(uid);
                    }
                }
            }

            if (!botMentionSpam.has(spamUserId)) {
                botMentionSpam.set(spamUserId, { timestamps: [], warnedAt: 0 });
            }
            const spamData = botMentionSpam.get(spamUserId);

            // Eğer yakın zamanda uyarı aldıysa 30 saniye boyunca sessiz kal (cevap verme)
            if (spamData.warnedAt && (now - spamData.warnedAt) < 30000) {
                return; // Sessizce geç, hiç cevap verme
            }

            spamData.timestamps = spamData.timestamps.filter((t: any) => now - t < BOT_SPAM_INTERVAL);
            spamData.timestamps.push(now);

            if (spamData.timestamps.length >= BOT_SPAM_THRESHOLD) {
                const botSpamResponses = [
                    'yavaş ol amcık bi dur ya 😤',
                    'lan spam atma bana deli olucam 🤬',
                    'olm bi sakin ol kaç kere etiketliyorsun beni 😡',
                    'kanka ben bot olabilirim ama sabrımın da sınırı var dur <:nc_stop:1586817937052799201>',
                    'oğlum parmaklarını kır artık yeter etiketleme beni <:nc_skull:1586817927167086755>',
                    'dayı bi sus ya kafamı şişirdin etiketleye etiketleye 🤯',
                    'kanka manyak mısın ne bu spam bırak beni rahat 😤',
                    'lan dur bir nefes al etiket yağmuruna tutma beni ☔',
                    `amk çocuğu bi dur kaç kere etiketledin beni saydın mı ${EMOJIS.CHART}`,
                    'olm ne acelen var sakin ol da konuşalım abi 🧘',
                    `etiket spam yapanı banlasam mı acaba ne dersin ${EMOJIS.HAMMER}`,
                    'dur bi kanka server kasıyor senin yüzünden <:nc_trend_down:1586519850220527727>',
                    'lan tamam geldim işte dur etiketleme artık 🏃‍♂️',
                    `beni bi daha spam etiketlersen timeout yedin haberin olsun ${EMOJIS.MUTE}`,
                    'kanka rahat bırak beni ya nefes alamıyorum 😮‍💨',
                    'olm botu kızdırma sonra küser konuşmaz haberin olsun 🤐',
                    `spam atma lan elim ayağım titriyor sinirden ${EMOJIS.BOLT}`,
                    'kardeşim sen normal misin ya bi insan bu kadar etiket atar mı 🤦',
                    'dayı dur bi saniye her etiketinde bir beyin hücrem ölüyor 🧠<:nc_skull:1586817927167086755>',
                    'amk etiket makinesi misin sen ya biraz sakin ol'
                ];
                const spamReply = botSpamResponses[Math.floor(Math.random() * botSpamResponses.length)];
                await message.reply(spamReply);

                // Timeout uygula (5 dakika)
                try {
                    if (message.member && message.member.moderatable) {
                        await message.member.timeout(5 * 60 * 1000, 'Bot etiket spam');
                    }
                } catch (e: any) {
                    // Yetki yoksa sessizce geç
                }

                spamData.timestamps = [];
                spamData.warnedAt = now; // 30 saniye sessizlik başlasın
                return;
            }

            try {
                // Bot etiketini mesajdan çıkar (örn. <@123456789>)
                const botMentionRegex = new RegExp(`<@!?${client.user.id}>`, 'g');
                let userMessage = message.content.replace(botMentionRegex, '').trim();

                // Eğer sadece etiket attıysa (boş mesaj kaldıysa)
                if (!userMessage || userMessage.length === 0) {
                    userMessage = 'selam, naber?';
                }

                // Yazıyor... göstergesi
                await message.channel.sendTyping();

                // Groq AI'a gönder (member parametresi timeout için)
                const response = await client.chatAI.chat(
                    message.author.id,
                    message.author.displayName || message.author.username,
                    userMessage,
                    message.member
                );

                if (response) {
                    if (response.error === 'ratelimit') {
                        const rateLimitResponses = [
                            'kanka az yavaş yaz motorun mu bozuldu 😤',
                            'lan oğlum taramalı tüfek gibi ne sıkıyorsun yavaş 😂',
                            'dayı bi nefes al klavyeyi kırdın',
                            'az yavaş la yetişemiyorum valla 🏃‍♂️',
                            'olm 10 parmak mı kullanıyon bu hız ne ⌨️',
                            `yangın mı var amk yavaş yaz ${EMOJIS.FIRE}`,
                            `flash mısın sen kanka bu hız ne ${EMOJIS.BOLT}`,
                            'klavyenin tuşları ağlıyor yavaşla bi 😭',
                            'dayı yetişemiyorum motoru soğut biraz <:nc_stop:1586817937052799201>',
                            `saliseyle mesaj atıyon bekle bi ${EMOJIS.CLOCK}`,
                            'koçum benim yavaş arkandan atlı kovalıyor sanki 🐎',
                            'makineli tüfek misin mübarek yavaşla 🔫',
                            'dur bi nefeslen lan bu ne hız 😮‍💨',
                            `sakin ol şampiyon yavaş yaz az ${EMOJIS.TROPHY}`,
                            'internet kafedeki çocuklar bile bu kadar hızlı yazamıyor',
                            'parmaklarını dinlendir amk koparacaksın 🤌',
                            'speedrun mı yapıyon kardeşim yavaşla',
                            `olm bot diyoruz ama benim de limitim var sakin ol ${EMOJIS.BOT}`
                        ];
                        const rateLimitMsg = await message.reply({ content: rateLimitResponses[Math.floor(Math.random() * rateLimitResponses.length)], noV2: true });
                        setTimeout(() => rateLimitMsg.delete().catch(() => { }), 5000);
                        return;
                    }

                    if (response.error === 'quota') {
                        const quotaResponses = [
                            'dinleniyom la sonra gel 😴',
                            'kanka beynim yandı azcık müsaade et sonra gel 🧠',
                            'dayı şarjım bitti valla git birazdan uğra 🔋',
                            'kral şu an meşgulüm sonra gel kafa dinliyorum 🚬',
                            'oğlum beynim error verdi bi çay içip gelicem ☕',
                            'bi rahat vermedin amk dur',
                            'sistem çöktü kanka şu an çekemem seni <:nc_trend_down:1586519850220527727>',
                            'ram yetmedi amk az bekle <:nc_ram:1586817894900174848>',
                            'baba yorgun sonra darlar mısın 🥱',
                            'kanka mesai bitti git sonra gel 🚪',
                            'şu an kapalıyız kardeşim yallah <:nc_stop:1586817937052799201>',
                            'beynim sulandı lan darlama beni 🤯',
                            'fişimi çektiler kanka şu an yoğum 🔌',
                            'kota doldu dayı cepten yiyoz şu an bi dur 📱',
                            'bana bi 5 dakika müsaade et beynimi formatlayıp geliyom 💻',
                            'kanka cpu termal limit yedi az sonra gel 🌡️',
                            'bugün çok çalıştım valla izne çıkıyom birazdan gel ✈️',
                            'senin yüzünden beyin yorgunluğu aldım bi mola 🧊',
                            'dayı sunucu patladı az bekle toplayıp geliyom 💥',
                            `şu an off modundayım birazdan aktif olurum ${EMOJIS.REFRESH}`,
                            'bi sigara molası vereyim az sonra gelirim kral 🚬',
                            'olm benim de tatile ihtiyacım var az bekle 🏖️'
                        ];
                        await message.reply({ content: quotaResponses[Math.floor(Math.random() * quotaResponses.length)], noV2: true });
                        return;
                    }

                    if (response.text) {
                        try {
                            await message.reply({
                                content: response.text,
                                allowedMentions: { repliedUser: true, parse: [] },
                                noV2: true
                            });
                        } catch (sendErr: any) {
                            if (sendErr.code === 50035 || sendErr.message?.includes('REPLIES_CANNOT_REPLY_TO_SYSTEM_MESSAGE')) {
                                await message.channel.send({
                                    content: response.text,
                                    allowedMentions: { parse: [] },
                                    noV2: true
                                }).catch(() => {});
                            } else {
                                throw sendErr;
                            }
                        }
                    }
                }

                return; // AI cevap verdiyse başka komut çalıştırma
            } catch (error: any) {
                console.error('❌ Groq AI sohbet hatası:', error);
            }
        }

        // 2. ÖZEL KOMUT KONTROLÜ (cihaz, afk, vb.)
        if (await handleCustomCommand(message, prefix, client)) return;



        // 3. NORMAL KOMUTLAR
        let usedPrefix = prefix;
        if (!message.content.startsWith(prefix)) {
            const isExclamationCmd = ['!profile', '!level', '!lvl', '!rank', '!xp', '!emoji'].some(cmd => message.content.startsWith(cmd));
            if (isExclamationCmd) {
                usedPrefix = '!';
            } else if (message.content.startsWith('n+')) {
                usedPrefix = 'n+';
            } else if (message.content.startsWith('p!')) {
                usedPrefix = 'p!';
            } else {
                return;
            }
        }

        const args = message.content.slice(usedPrefix.length).trim().split(/ +/);
        let commandName = args.shift().toLowerCase();

        // Eğer !profile komutu girildiyse gerçek komut adını serverprofile yap
        if (usedPrefix === '!' && commandName === 'profile') {
            commandName = 'serverprofile';
        }

        // Eğer !level vb. girildiyse gerçek komut adını serverlevel yap
        if (usedPrefix === '!' && ['level', 'lvl', 'rank', 'xp'].includes(commandName)) {
            commandName = 'serverlevel';
        }

        // Alias çözümü: Komutun gerçek adını bul (Böylece alias ile yetki atlatılamaz)
        const cmdObj = message.client.messageCommands.get(commandName);
        if (cmdObj && cmdObj.name) {
            commandName = cmdObj.name.toLowerCase();
        }

        // Middleware Kontrolü (Komut ayar sistemi)
        const checkCommandPermission = require('../utils/checkCommandPermission');
        const hasPermission = await checkCommandPermission(message, commandName, false);
        if (!hasPermission) return;

        // p+yardim komutuna özel kısıtlama kaldırıldı, artık normal prefix ile de çalışacak
        // if (['yardim', 'yardım', 'help', 'h', 'komutlar'].includes(commandName)) {
        //     if (usedPrefix !== 'p+') {
        //         return;
        //     }
        // }

        // ÖZEL ODA KOMUTLARI (.v)
        if (commandName === 'v' && client.ozelOdaHandler) {
            await logPrefixCommand(message, commandName, args, prefix);
            return await client.ozelOdaHandler.handlePrefixCommand(message, args);
        }

        // CIHAZ KOMUTU İÇİN EK KONTROL
        if (commandName === 'cihaz') {
            await logPrefixCommand(message, commandName, args, prefix);
            return await handleCihazCommand(message, args);
        }

        // AFK KOMUTU İÇİN EK KONTROL
        if (commandName === 'afk' || commandName === 'away' || commandName === 'brb') {
            await logPrefixCommand(message, commandName, args, prefix);
            return await handleAfkCommand(message, args, client);
        }

        const command = message.client.messageCommands.get(commandName);
        if (!command) return;

        // Sistem bazlı bakım kontrolü
        try {
            const { getSystemForCommand, SYSTEMS } = require('../utils/systemDefinitions');
            const systemKey = getSystemForCommand(commandName, command.category);
            if (systemKey) {
                const sysMaint = db.getSystemMaintenance(systemKey);
                if (sysMaint) {
                    const sysInfo = SYSTEMS[systemKey];
                    const sysName = sysInfo ? `${sysInfo.icon} ${sysInfo.name}` : 'Bu Sistem';
                    const sysEmbed = new EmbedBuilder()
                        .setColor(0xFF6B35)
                        .setTitle(`🛠️ ${sysName} Bakımda`)
                        .setDescription(`Bu sistem şu anda bakım modundadır.\n\n**Sebep:** ${sysMaint.reason}`)
                        .setFooter({ text: 'Lütfen daha sonra tekrar deneyin.' })
                        .setTimestamp();
                    return message.reply({ embeds: [sysEmbed] }).catch(() => {});
                }
            }
        } catch (e: any) {}

        try {
            // --- GLOBAL COOLDOWN (5 Saniye) ---
            if (!client.cooldowns) client.cooldowns = new Map();
            const isExempt = message.member && message.member.permissions.has(PermissionsBitField.Flags.Administrator);
            if (!isExempt) {
                const cooldownKey = `msg_${message.author.id}_${commandName}`;
                const cooldownTime = 5000; // 5 saniye
                
                if (client.cooldowns.has(cooldownKey)) {
                    const expirationTime = client.cooldowns.get(cooldownKey);
                    if (Date.now() < expirationTime) {
                        const expirationUnix = Math.floor(expirationTime / 1000);
                        const warnMsg = await message.reply({ content: `${EMOJIS.LOADING} **Lütfen bekleyin!** Bu komutu <t:${expirationUnix}:R> tekrar kullanabilirsiniz.` });
                        setTimeout(() => warnMsg.delete().catch(() => {}), 5000);
                        return;
                    }
                }
                client.cooldowns.set(cooldownKey, Date.now() + cooldownTime);
                setTimeout(() => client.cooldowns.delete(cooldownKey), cooldownTime);
            }
            // --- COOLDOWN SONU ---

            await logPrefixCommand(message, commandName, args, prefix);
            message.prefix = usedPrefix;
            await command.execute(message, args);
        } catch (error: any) {
            console.error(`${commandName} hatası:`, error);

            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Komut Hatası')
                .setDescription('Komut çalıştırılırken bir hata oluştu!')
                .setFooter({ text: `${commandName} komutu` });

            await message.reply({ embeds: [errorEmbed] });
        }
    }
};