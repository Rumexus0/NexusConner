import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    data: new SlashCommandBuilder()
        .setName('avatar')
        .setDescription('Kullanıcının avatarını ve bannerını gösterir')
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .addUserOption(option => 
            option.setName('kullanici')
                .setDescription('Avatarına bakmak istediğiniz kullanıcı')
                .setRequired(false)
        ),
    
    async execute(interaction: any) {
        try {
            // 🎯 KULLANICIYI BELİRLE
            let targetUser = interaction.options.getUser('kullanici') || interaction.user;
            let mentionType = interaction.options.getUser('kullanici') ? 'Seçilen' : 'Kendin';
            
            // 🔄 KULLANICIYI TAM YÜKLE
            const user = await interaction.client.users.fetch(targetUser.id, { force: true }).catch(() => targetUser);
            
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
                        name: `${EMOJIS.getEmoji('DOWNLOAD')} **İndirme Seçenekleri**`,
                        value: [
                            `[PNG](${avatarFormats.png}) • [JPG](${avatarFormats.jpg}) • [WEBP](${avatarFormats.webp})`,
                            avatarFormats.gif ? `• [GIF](${avatarFormats.gif}) 🎬` : ''
                        ].filter(Boolean).join(' '),
                        inline: false
                    }
                )
                .setFooter({ 
                    text: `${EMOJIS.getEmoji('SEARCH')} ${interaction.user.username} tarafından istendi • ${hasBanner ? `${EMOJIS.getEmoji('PALETTE')} Banner için butona tıkla!` : `${EMOJIS.getEmoji('SPARKLE')} Sadece avatar görüntülenebilir`}`, 
                    iconURL: interaction.user.displayAvatarURL({ dynamic: true }) 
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
                        text: `${EMOJIS.getEmoji('PALETTE')} ${interaction.user.username} tarafından görüntüleniyor • Nitro özelliği`, 
                        iconURL: interaction.user.displayAvatarURL({ dynamic: true }) 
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
            await interaction.reply({ 
                embeds: [avatarEmbed], 
                components: components
            });
            const sentMessage = await interaction.fetchReply();
            
            // 🎮 BUTON ETKİLEŞİMİ (SADECE BANNER VARSA)
            if (hasBanner && components.length > 0) {
                const filter = (i: any) => i.user.id === interaction.user.id;
                const collector = sentMessage.createMessageComponentCollector({ 
                    filter, 
                    time: 120000
                });
                
                let currentView = 'avatar';
                
                collector.on('collect', async (btnInteraction: any) => {
                    try {
                        await btnInteraction.deferUpdate();
                        
                        if (btnInteraction.customId === 'show_avatar' && currentView === 'banner') {
                            currentView = 'avatar';
                            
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
                            
                            await btnInteraction.editReply({ 
                                embeds: [avatarEmbed], 
                                components: [newRow] 
                            });
                            
                        } else if (btnInteraction.customId === 'show_banner' && currentView === 'avatar') {
                            currentView = 'banner';
                            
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
                            
                            await btnInteraction.editReply({ 
                                embeds: [bannerEmbed], 
                                components: [newRow] 
                            });
                        }
                        
                    } catch (error) {
                        console.error('Buton etkileşim hatası:', error);
                    }
                });
                
                collector.on('end', async () => {
                    try {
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
                    } catch (error) {
                        // Mesaj silinmiş olabilir
                    }
                });
            }
            
        } catch (error) {
            console.error('❌ Avatar komutu hatası:', error);
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ İşlem Başarısız')
                .setDescription('Profil bilgileri alınırken bir sorun oluştu.')
                .setTimestamp();
            
            if (interaction.deferred || interaction.replied) {
                await interaction.followUp({ embeds: [errorEmbed], flags: 64 });
            } else {
                await interaction.reply({ embeds: [errorEmbed], flags: 64 });
            }
        }
    }
};
