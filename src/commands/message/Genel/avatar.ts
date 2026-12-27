import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'avatar',
    aliases: ['av', 'pp', 'profil', 'pfp'],
    description: 'Kullanıcının avatarını ve bannerını gösterir',
    category: 'Kullanıcı',
    
    async execute(message: any, args: any) {
        try {
            // 🎯 KULLANICIYI BELİRLE
            let targetUser;
            let mentionType = 'Kendin';
            
            if (message.mentions.users.size > 0) {
                targetUser = message.mentions.users.first();
                mentionType = 'Etiketlenen';
            } else if (args[0]) {
                try {
                    const userId = args[0].replace(/[^0-9]/g, '');
                    if (userId && userId.length >= 17) {
                        targetUser = await message.client.users.fetch(userId);
                        mentionType = 'ID ile';
                    } else {
                        targetUser = message.author;
                    }
                } catch {
                    targetUser = message.author;
                }
            } else {
                targetUser = message.author;
            }
            
            // 🔄 KULLANICIYI TAM YÜKLE
            const user = await message.client.users.fetch(targetUser.id, { force: true }).catch(() => targetUser);
            
            // 🌟 AVATAR VE BANNER URL'LERİ
            const avatarFormats = {
                png: user.displayAvatarURL({ extension: 'png', size: 4096 }),
                jpg: user.displayAvatarURL({ extension: 'jpg', size: 4096 }),
                webp: user.displayAvatarURL({ extension: 'webp', size: 4096 }),
                gif: user.avatar?.startsWith('a_') ? user.displayAvatarURL({ extension: 'gif', size: 4096 }) : null
            };
            
            const bannerURL = user.bannerURL({ size: 4096, dynamic: true });
            const hasBanner = !!bannerURL;
            
            // 🎨 RENK AYARLARI
            const accentColor = user.accentColor;
            const embedColor = accentColor || 0x5865F2;
            
            // 🖼️ AVATAR EMBED (ANA GÖRÜNÜM)
            const avatarEmbed = new EmbedBuilder()
                .setColor(embedColor)
                .setAuthor({ 
                    name: `${user.username}'ın Profili`, 
                    iconURL: user.displayAvatarURL({ size: 128 }) 
                })
                .setTitle('📸 Avatar Görünümü')
                .setDescription(`${mentionType} kullanıcının profilini görüntülüyorsun`)
                .setImage(avatarFormats.png)
                .setThumbnail(user.displayAvatarURL({ size: 256 }))
                .addFields(
                    {
                        name: '<:nc_download:1586817940295127092> **İndirme Seçenekleri**',
                        value: [
                            `[PNG](${avatarFormats.png}) • [JPG](${avatarFormats.jpg}) • [WEBP](${avatarFormats.webp})`,
                            avatarFormats.gif ? `• [GIF](${avatarFormats.gif}) 🎬` : ''
                        ].filter(Boolean).join(' '),
                        inline: false
                    }
                )
                .setFooter({ 
                    text: `<:nc_search:1586389509866786860> ${message.author.username} tarafından istendi • ${hasBanner ? '<:nc_palette:1586817900877189283> Banner için butona tıkla!' : '<:nc_sparkle:1586389519609892974> Sadece avatar görüntülenebilir'}`, 
                    iconURL: message.author.displayAvatarURL({ dynamic: true }) 
                })
                .setTimestamp();
            
            // 🎨 BANNER EMBED
            let bannerEmbed: EmbedBuilder | undefined;
            if (hasBanner) {
                bannerEmbed = new EmbedBuilder()
                    .setColor(embedColor)
                    .setAuthor({ 
                        name: `${user.username}'ın Banner'ı`, 
                        iconURL: user.displayAvatarURL({ size: 128 }) 
                    })
                    .setTitle('🎨 Banner Görünümü')
                    .setDescription('Discord Nitro ile özelleştirilmiş banner')
                    .setImage(bannerURL)
                    .setThumbnail(user.displayAvatarURL({ size: 256 }))
                    .setFooter({ 
                        text: `<:nc_palette:1586817900877189283> ${message.author.username} tarafından görüntüleniyor • Nitro özelliği`, 
                        iconURL: message.author.displayAvatarURL({ dynamic: true }) 
                    })
                    .setTimestamp();
            }
            
            // 🔘 BUTONLARI OLUŞTUR
            let components: any[] = [];
            if (hasBanner) {
                const row = new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId('show_avatar')
                            .setLabel('📸 Avatar')
                            .setEmoji('📸')
                            .setStyle(ButtonStyle.Primary)
                            .setDisabled(true),
                        
                        new ButtonBuilder()
                            .setCustomId('show_banner')
                            .setLabel('🎨 Banner')
                            .setEmoji('🎨')
                            .setStyle(ButtonStyle.Secondary)
                    );
                components = [row];
            }
            
            // 📤 MESAJI GÖNDER
            const sentMessage = await message.reply({ 
                embeds: [avatarEmbed], 
                components: components 
            });
            
            // 🎮 BUTON ETKİLEŞİMİ (SADECE BANNER VARSA)
            if (hasBanner && components.length > 0) {
                const filter = (i: any) => i.user.id === message.author.id;
                const collector = sentMessage.createMessageComponentCollector({ 
                    filter, 
                    time: 120000
                });
                
                let currentView = 'avatar';
                
                collector.on('collect', async (interaction: any) => {
                    try {
                        // ÖNEMLİ: İlk önce deferUpdate yap
                        await interaction.deferUpdate();
                        
                        if (interaction.customId === 'show_avatar' && currentView === 'banner') {
                            // Avatar butonuna basıldı
                            currentView = 'avatar';
                            
                            // Yeni butonlar oluştur
                            const newRow = new ActionRowBuilder()
                                .addComponents(
                                    new ButtonBuilder()
                                        .setCustomId('show_avatar')
                                        .setLabel('📸 Avatar')
                                        .setEmoji('📸')
                                        .setStyle(ButtonStyle.Primary)
                                        .setDisabled(true),
                                    
                                    new ButtonBuilder()
                                        .setCustomId('show_banner')
                                        .setLabel('🎨 Banner')
                                        .setEmoji('🎨')
                                        .setStyle(ButtonStyle.Secondary)
                                        .setDisabled(false)
                                );
                            
                            await interaction.editReply({ 
                                embeds: [avatarEmbed], 
                                components: [newRow] 
                            });
                            
                        } else if (interaction.customId === 'show_banner' && currentView === 'avatar') {
                            // Banner butonuna basıldı
                            currentView = 'banner';
                            
                            // Yeni butonlar oluştur
                            const newRow = new ActionRowBuilder()
                                .addComponents(
                                    new ButtonBuilder()
                                        .setCustomId('show_avatar')
                                        .setLabel('📸 Avatar')
                                        .setEmoji('📸')
                                        .setStyle(ButtonStyle.Secondary)
                                        .setDisabled(false),
                                    
                                    new ButtonBuilder()
                                        .setCustomId('show_banner')
                                        .setLabel('🎨 Banner')
                                        .setEmoji('🎨')
                                        .setStyle(ButtonStyle.Primary)
                                        .setDisabled(true)
                                );
                            
                            await interaction.editReply({ 
                                embeds: [bannerEmbed], 
                                components: [newRow] 
                            });
                        }
                        
                    } catch (error: any) {
                        console.error('Buton etkileşim hatası:', error);
                        // Hata durumunda kullanıcıya bildir
                        try {
                            await interaction.followUp({ 
                                content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu!`, 
                                flags: 64 
                            });
                        } catch {}
                    }
                });
                
                collector.on('end', async () => {
                    try {
                        // Butonları devre dışı bırak
                        const disabledRow = new ActionRowBuilder()
                            .addComponents(
                                new ButtonBuilder()
                                    .setCustomId('show_avatar')
                                    .setLabel('📸 Avatar')
                                    .setEmoji('📸')
                                    .setStyle(ButtonStyle.Secondary)
                                    .setDisabled(true),
                                
                                new ButtonBuilder()
                                    .setCustomId('show_banner')
                                    .setLabel('🎨 Banner')
                                    .setEmoji('🎨')
                                    .setStyle(ButtonStyle.Secondary)
                                    .setDisabled(true)
                            );
                        
                        await sentMessage.edit({ components: [disabledRow] });
                    } catch (error: any) {
                        // Mesaj silinmiş olabilir
                    }
                });
            }
            
            // ✅ BAŞARI LOG'U
            console.log(`✅ ${message.author.tag}, ${user.tag} kullanıcısının avatarını görüntüledi!`);
            
        } catch (error: any) {
            console.error('❌ Avatar komutu hatası:', error);
            
            // 🚨 HATA MESAJI
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ İşlem Başarısız')
                .setDescription('Profil bilgileri alınırken bir sorun oluştu.')
                .addFields(
                    {
                        name: `${EMOJIS.SETTINGS} **Olası Nedenler**`,
                        value: [
                            '• Kullanıcı bulunamadı',
                            '• Geçersiz kullanıcı ID\'si',
                            '• Discord API sınırlaması',
                            '• Bot yetki sorunu'
                        ].join('\n'),
                        inline: false
                    },
                    {
                        name: `${EMOJIS.IDEA} **Çözüm Önerileri**`,
                        value: [
                            `\`${message.prefix || '.'}av\` - Kendi avatarınızı görüntüleyin`,
                            `\`${message.prefix || '.'}av @kullanıcı\` - Etiketle avatar görüntüleyin`,
                            `\`${message.prefix || '.'}av ID\` - ID ile avatar görüntüleyin`
                        ].join('\n'),
                        inline: false
                    }
                )
                .setFooter({ 
                    text: '<:nc_error:1586389445400076321> Hata kodu: ' + (error.code || 'Bilinmiyor'), 
                    iconURL: 'https://cdn.discordapp.com/emojis/1117360445732466718.webp' 
                })
                .setTimestamp();
            
            await message.reply({ embeds: [errorEmbed] });
        }
    }
};