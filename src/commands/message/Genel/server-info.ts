import { EmbedBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'server-info',
    description: 'Sunucu hakkında detaylı bilgi gösterir.',
    category: 'Bilgi',
    aliases: ['sunucubilgi', 'sunucu', 'server', 'sunucuinfo', 'serverbilgi', 'serverinfo'],
    usage: `.server-info`,
    cooldown: 10,
    
    async execute(message: any, args: any) {
        try {
            const guild = message.guild;
            
            // Argümanları kontrol et (eski kullanım için destek)
            let isEphemeral = false;
            
            // Eğer "gizli" argümanı varsa
            if (args.length > 0) {
                const lowerArgs = args.map((arg: any) => arg.toLowerCase());
                if (lowerArgs.includes('gizli') || lowerArgs.includes('g') || 
                    lowerArgs.includes('private') || lowerArgs.includes('ephemeral')) {
                    isEphemeral = true;
                }
            }
            
            // Yükleniyor mesajı gönder
            let loadingMessage;
            if (isEphemeral) {
                loadingMessage = await message.reply({ 
                    content: '<a:loading:1571932101974950069> Sunucu bilgileri hazırlanıyor...',
                    allowedMentions: { repliedUser: false }
                });
                
                // Orijinal mesajı gizli modda sil
                setTimeout(() => {
                    message.delete().catch(() => {});
                }, 3000);
            } else {
                loadingMessage = await message.reply({ 
                    content: '<a:loading:1571932101974950069> Sunucu bilgileri hazırlanıyor...',
                    allowedMentions: { repliedUser: false }
                });
            }
            
            // Sunucu sahibini al
            const owner = await guild.fetchOwner();
            
            // Üyeleri cache'den al
            const memberCache = guild.members.cache;
            
            // Temel bilgiler
            const totalChannels = guild.channels.cache.size;
            const totalRoles = guild.roles.cache.size - 1;
            const totalEmojis = guild.emojis.cache.size;
            
            // Kanal dağılımı
            const channelTypes = [
                { name: '<:metin_kanallari:1522213242338934916> Metin', type: ChannelType.GuildText },
                { name: '<:ses_kanallari:1522213285913428039> Ses', type: ChannelType.GuildVoice },
                { name: '<:kategoriler:1522213364552564856> Kategori', type: ChannelType.GuildCategory },
                { name: '<:duyuru_kanallari:1522213410987704360> Duyuru', type: ChannelType.GuildAnnouncement },
                { name: '🧵 Thread', type: ChannelType.PublicThread },
                { name: '<:nc_lock:1586389487762677760> Özel Thread', type: ChannelType.PrivateThread },
                { name: '🗨️ Forum', type: ChannelType.GuildForum },
                { name: '<:nc_mic:1586395797212233808> Stage', type: ChannelType.GuildStageVoice }
            ];
            
            let channelInfo = '';
            for (const { name, type } of channelTypes) {
                const count = guild.channels.cache.filter((c: any) => c.type === type).size;
                if (count > 0) {
                    channelInfo += `${name}: **${count}**\n`;
                }
            }
            
            // Üye durumları
            const statusCounts = {
                '<:online:1522213448765935766> Çevrimiçi': 0,
                '<:busy:1522216204792758505> Rahatsız Etmeyin': 0,
                '<:idle:1522216093119283261> Boşta': 0,
                '<:offline:1522216383033774130> Çevrimdışı': 0
            };
            
            memberCache.forEach((member: any) => {
                if (!member.presence || member.presence.status === 'offline') {
                    statusCounts['<:offline:1522216383033774130> Çevrimdışı']++;
                } else {
                    switch (member.presence.status) {
                        case 'online':
                            statusCounts['<:online:1522213448765935766> Çevrimiçi']++;
                            break;
                        case 'dnd':
                            statusCounts['<:busy:1522216204792758505> Rahatsız Etmeyin']++;
                            break;
                        case 'idle':
                            statusCounts['<:idle:1522216093119283261> Boşta']++;
                            break;
                    }
                }
            });
            
            let statusInfo = '';
            for (const [status, count] of Object.entries(statusCounts)) {
                statusInfo += `${status}: **${count}**\n`;
            }
            
            // Bot ve insan sayısı
            const botCount = memberCache.filter((m: any) => m.user.bot).size;
            const humanCount = guild.memberCount - botCount;
            
            // Ana embed
            const embed = new EmbedBuilder()
                .setColor(guild.roles.highest.color || '#5865F2')
                .setTitle(`${guild.name} - Sunucu Bilgileri`)
                .setThumbnail(guild.iconURL({ size: 256, dynamic: true }))
                .setDescription(`**${guild.name}** sunucusu hakkında detaylı bilgiler\n${EMOJIS.CHART} **Tüm detaylar aşağıda listelenmiştir:**`)
                .addFields(
                    {
                        name: '<:kral:1522213023266246666> Yönetici',
                        value: `${owner} (\`${owner.user.tag}\`)`,
                        inline: true
                    },
                    {
                        name: `${EMOJIS.CALENDAR} Kuruluş Tarihi`,
                        value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>\n(<t:${Math.floor(guild.createdTimestamp / 1000)}:R>)`,
                        inline: true
                    },
                    {
                        name: '<:board:1521969761037062355> Sunucu ID',
                        value: `\`${guild.id}\``,
                        inline: true
                    },
                    {
                        name: '<:member:1521966645734543570> Üye İstatistikleri',
                        value: `<:totalonline:1522216312481386546> **Toplam:** ${guild.memberCount}\n<:member:1521966645734543570> **İnsan:** ${humanCount}\n<:bots:1522216455725387837> **Bot:** ${botCount}`,
                        inline: true
                    },
                    {
                        name: '<:booster:1522213477370826772> Nitro İstatistikleri',
                        value: `**Boost:** ${guild.premiumSubscriptionCount || 0}\n**Seviye:** ${guild.premiumTier || '0'}`,
                        inline: true
                    },
                    {
                        name: `${EMOJIS.CHART} Sunucu İstatistikleri`,
                        value: `<:metin_kanallari:1522213242338934916> **Kanallar:** ${totalChannels}\n<:toplam_rol:1522214370862694453> **Roller:** ${totalRoles}\n<:emojiler:1522214856478953602> **Emojiler:** ${totalEmojis}`,
                        inline: true
                    }
                )
                .setFooter({ 
                    text: `Komutu kullanan: ${message.author.tag} • ${guild.name}`,
                    iconURL: message.author.displayAvatarURL({ size: 32 }) 
                })
                .setTimestamp();
            
            // Kanal bilgilerini ekle
            if (channelInfo) {
                embed.addFields({
                    name: '<:kategoriler:1522213364552564856> Kanal Dağılımı',
                    value: channelInfo,
                    inline: false
                });
            }
            
            // Üye durumları ekle
            embed.addFields({
                name: `${EMOJIS.TREND} Üye Durumları`,
                value: statusInfo,
                inline: false
            });
            
            
            // Roller (ilk 10)
            const topRoles = (Array.from(guild.roles.cache.values()) as any[])
                .sort((a, b) => b.position - a.position)
                .filter(role => role.id !== guild.id)
                .slice(0, 10);
            
            if (topRoles.length > 0) {
                const rolesText = topRoles.map(role => role.toString()).join(' ');
                if (rolesText.length <= 1024) {
                    embed.addFields({
                        name: `<:toplam_rol:1522214370862694453> Sunucu Rolleri (Toplam: ${totalRoles})`,
                        value: rolesText,
                        inline: false
                    });
                } else {
                    // Eğer çok uzunsa sadece isimlerini yaz
                    const roleNames = topRoles.map(role => `\`${role.name}\``).join(', ');
                    if (roleNames.length <= 1024) {
                        embed.addFields({
                            name: `<:toplam_rol:1522214370862694453> Sunucu Rolleri (Toplam: ${totalRoles})`,
                            value: roleNames,
                            inline: false
                        });
                    } else {
                        embed.addFields({
                            name: `<:toplam_rol:1522214370862694453> Sunucu Rolleri (Toplam: ${totalRoles})`,
                            value: `**İlk 10 Rol:** ${topRoles.map(role => role.name).join(', ')}`,
                            inline: false
                        });
                    }
                }
            }
            
            // Emojiler (ilk 15)
            const emojis = (Array.from(guild.emojis.cache.values()) as any[]).slice(0, 15);
            if (emojis.length > 0) {
                const emojiText = emojis.map(emoji => emoji.toString()).join(' ');
                if (emojiText.length <= 1024) {
                    embed.addFields({
                        name: `<:emojiler:1522214856478953602> Sunucu Emojileri (Toplam: ${totalEmojis})`,
                        value: emojiText,
                        inline: false
                    });
                } else {
                    // İlk 5 emoji göster
                    const limitedEmojis = emojis.slice(0, 5);
                    embed.addFields({
                        name: `<:emojiler:1522214856478953602> Sunucu Emojileri (Toplam: ${totalEmojis})`,
                        value: `${limitedEmojis.map(emoji => emoji.toString()).join(' ')} **+${emojis.length - 5} daha**`,
                        inline: false
                    });
                }
            }
            
            // Banner varsa ekle
            if (guild.banner) {
                embed.setImage(guild.bannerURL({ size: 512 }));
            }
            
            // Embed'i gönder
            await loadingMessage.edit({ 
                content: '', 
                embeds: [embed] 
            });
            
            // Eğer gizli modda ise mesajları zamanla sil
            if (isEphemeral) {
                setTimeout(() => {
                    loadingMessage.delete().catch(() => {});
                }, 30000); // 30 saniye sonra sil
            }
            
        } catch (error: any) {
            console.error('Serverinfo komutunda hata:', error);
            
            try {
                // Hata mesajı embed
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Hata Oluştu')
                    .setDescription('Sunucu bilgileri alınırken bir sorun oluştu.')
                    .addFields({
                        name: 'Hata Detayı',
                        value: `\`\`\`${error.message.substring(0, 500)}\`\`\``
                    })
                    .setFooter({ text: 'Lütfen daha sonra tekrar deneyin' })
                    .setTimestamp();
                
                // Orijinal mesajı sil
                if (message.deletable) {
                    try {
                        await message.delete().catch(() => {});
                    } catch (deleteError: any) {
                        console.error('Mesaj silinemedi:', deleteError);
                    }
                }
                
                // Hata mesajını gönder
                const errorMessage = await message.channel.send({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
                
                // Hata mesajını da 15 saniye sonra sil
                setTimeout(() => {
                    errorMessage.delete().catch(() => {});
                }, 15000);
                
            } catch (replyError: any) {
                console.error('Hata mesajı gönderilemedi:', replyError);
            }
        }
    },
    
    // Yardım mesajı
    help: {
        name: 'server-info',
        description: 'Sunucu hakkında DETAYLI bilgi gösterir (direkt detaylı gelir).',
        usage: '`.server-info` veya `.server-info gizli`',
        examples: [
                        '`.server-info` - Detaylı sunucu bilgilerini gösterir',
                        '`.server-info gizli` - Sadece senin görebileceğin şekilde gösterir (30sn sonra silinir)'
        ],
        aliases: ['sunucubilgi', 'sunucu', 'server', 'sunucuinfo', 'serverbilgi', 'serverinfo'],
        note: '<:nc_warn:1586389557107101698> Bu komut direkt olarak DETAYLI bilgi gösterir. Gizli mod için "gizli" argümanını kullanın.'
    }
};