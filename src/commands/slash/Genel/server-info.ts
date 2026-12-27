import { SlashCommandBuilder, EmbedBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('server-info')
        .setDescription('Sunucu hakkında detaylı bilgi gösterir.')
        .addStringOption(option =>
            option
                .setName('detay')
                .setDescription('Detaylı bilgi gösterilsin mi?')
                .setRequired(false)
                .addChoices(
                    { name: 'Evet', value: 'evet' },
                    { name: 'Hayır', value: 'hayır' }
                ))
        .addBooleanOption(option =>
            option
                .setName('gizli')
                .setDescription('Sadece senin görebileceğin şekilde gösterilsin mi?')
                .setRequired(false)),
    
    async execute(interaction: any) {
        try {
            const guild = interaction.guild;
            const detailed = interaction.options.getString('detay') === 'evet';
            const isEphemeral = interaction.options.getBoolean('gizli') || false;
            
            // Rate limit kontrolü için deferReply'i farklı şekilde kullan
            if (isEphemeral) {
                // Ephemeral için deferReply'i kullanmıyoruz, hemen işleme başlıyoruz
                // Ancak kullanıcıya işlemin devam ettiğini gösterelim
                await interaction.reply({ 
                    content: '<a:loading:1571932101974950069> Sunucu bilgileri hazırlanıyor...', 
                    flags: 64 
                });
            } else {
                // Normal reply için deferReply kullanabiliriz
                await interaction.deferReply();
            }
            
            // Sunucu sahibini al
            const owner = await guild.fetchOwner();
            
            // Üyeleri fetch et (cache'den al, yeniden fetch etme - bu rate limite neden olabilir)
            // Sadece ihtiyacımız olan verileri alalım
            const memberCache = guild.members.cache;
            
            // Temel bilgiler
            const totalChannels = guild.channels.cache.size;
            const totalRoles = guild.roles.cache.size - 1;
            const totalEmojis = guild.emojis.cache.size;
            
            // Kanal dağılımı (optimize edilmiş)
            const channelTypes = [
                { name: '<:metin_kanallari:1522213242338934916> Metin', type: ChannelType.GuildText },
                { name: '<:ses_kanallari:1522213285913428039> Ses', type: ChannelType.GuildVoice },
                { name: '<:kategoriler:1522213364552564856> Kategori', type: ChannelType.GuildCategory },
                { name: '<:duyuru_kanallari:1522213410987704360> Duyuru', type: ChannelType.GuildAnnouncement }
            ];
            
            let channelInfo = '';
            for (const { name, type } of channelTypes) {
                const count = guild.channels.cache.filter((c: any) => c.type === type).size;
                if (count > 0) {
                    channelInfo += `${name}: **${count}**\n`;
                }
            }
            
            // Üye durumları (optimize edilmiş)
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
            
            const botCount = memberCache.filter((m: any) => m.user.bot).size;
            const humanCount = guild.memberCount - botCount;
            
            // Ana embed
            const embed = new EmbedBuilder()
                .setColor(guild.roles.highest.color || '#5865F2')
                .setTitle(`${guild.name} - Sunucu Bilgileri`)
                .setThumbnail(guild.iconURL({ size: 256 }))
                .setDescription(`**${guild.name}** sunucusu hakkında detaylı bilgiler`)
                .addFields(
                    {
                        name: '<:kral:1522213023266246666> Yönetici',
                        value: `${owner} (\`${owner.user.tag}\`)`,
                        inline: true
                    },
                    {
                        name: `${EMOJIS.CALENDAR} Kuruluş`,
                        value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D> (<t:${Math.floor(guild.createdTimestamp / 1000)}:R>)`,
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
                        name: `${EMOJIS.CHART} Sunucu İstatistikleri`,
                        value: `<:metin_kanallari:1522213242338934916> **Kanallar:** ${totalChannels}\n<:toplam_rol:1522214370862694453> **Roller:** ${totalRoles}\n<:emojiler:1522214856478953602> **Emojiler:** ${totalEmojis}`,
                        inline: true
                    },
                    {
                        name: '<:booster:1522213477370826772> Nitro Seviyesi',
                        value: `**Boost:** ${guild.premiumSubscriptionCount || 0}\n**Seviye:** ${guild.premiumTier || '0'}`,
                        inline: true
                    }
                )
                .setFooter({ 
                    text: `Komutu kullanan: ${interaction.user.tag}`,
                    iconURL: interaction.user.displayAvatarURL({ size: 32 }) 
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
            
            // Detaylı bilgi isteniyorsa
            if (detailed) {
                embed.addFields(
                    {
                        name: `${EMOJIS.TREND} Üye Durumları`,
                        value: statusInfo,
                        inline: false
                    }
                );
                
                // Roller (ilk 10) - optimize edilmiş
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
                        embed.addFields({
                            name: `<:toplam_rol:1522214370862694453> Sunucu Rolleri (Toplam: ${totalRoles})`,
                            value: 'Roller çok fazla olduğu için gösterilemiyor.',
                            inline: false
                        });
                    }
                }
                
                // Emojiler (ilk 10) - optimize edilmiş
                const emojis = (Array.from(guild.emojis.cache.values()) as any[]).slice(0, 10);
                if (emojis.length > 0) {
                    const emojiText = emojis.map(emoji => emoji.toString()).join(' ');
                    if (emojiText.length <= 1024) {
                        embed.addFields({
                            name: `<:emojiler:1522214856478953602> Sunucu Emojileri (Toplam: ${totalEmojis})`,
                            value: emojiText,
                            inline: false
                        });
                    }
                }
                
                // Özellikler kaldırıldı
            }
            
            // Banner varsa ekle
            if (guild.banner) {
                embed.setImage(guild.bannerURL({ size: 512 }));
            }
            
            // Yanıtı gönder
            if (isEphemeral) {
                // Ephemeral durumda, önceki mesajı edit et
                await interaction.editReply({ 
                    content: '', 
                    embeds: [embed], 
                    flags: 64 
                });
            } else {
                // Normal durumda
                await interaction.editReply({ embeds: [embed] });
            }
            
        } catch (error: any) {
            console.error('Serverinfo komutunda hata:', error);
            
            try {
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
                
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply({ embeds: [errorEmbed] });
                } else {
                    await interaction.reply({ 
                        embeds: [errorEmbed], 
                        flags: 64 
                    });
                }
            } catch (replyError: any) {
                console.error('Hata mesajı gönderilemedi:', replyError);
            }
        }
    }
};