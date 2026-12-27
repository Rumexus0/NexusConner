import { PermissionsBitField, EmbedBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'uyari-log-ayarla',
    description: 'Reklam ve spam uyarı loglarının gönderileceği kanalı ayarlar',
    category: 'Moderasyon',
    aliases: ['uyarilogayarla', 'uyari-log-kanal'],
    usage: `.uyari-log-ayarla #kanal`,
    cooldown: 5,

    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü - Yönetici izni gerekli
            if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Yetki Hatası')
                    .setDescription('Bu komutu kullanmak için **Yönetici** iznine sahip olmalısın!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                }).then((msg: any) => {
                    setTimeout(() => msg.delete().catch(() => {}), 5000);
                });
            }

            // Argüman kontrolü
            if (args.length === 0) {
                // Mevcut ayarları göster
                const currentLog = db.getUyariLogChannel(message.guild.id);
                
                const embed = new EmbedBuilder()
                    .setColor(0x3498DB)
                    .setTitle('📋 Uyarı Log Ayarları')
                    .setDescription('Reklam/Spam uyarı log kanalı ayarlarını görüntülüyorsunuz.')
                    .setFooter({ 
                        text: `${message.guild.name} • ${message.author.tag} tarafından istendi`,
                        iconURL: message.guild.iconURL() 
                    })
                    .setTimestamp();
                
                if (currentLog) {
                    const logChannel = message.guild.channels.cache.get(currentLog.log_channel_id);
                    embed.addFields(
                        { 
                            name: '📢 Ayarlı Kanal', 
                            value: logChannel ? `${logChannel} (\`${logChannel.name}\`)` : `\`${currentLog.log_channel_id}\` (Kanal bulunamadı)`,
                            inline: false 
                        },
                        { 
                            name: `${EMOJIS.CHART} Durum`, 
                            value: currentLog.enabled ? `${EMOJIS.DOT_GREEN} Aktif` : `${EMOJIS.DOT_RED} Devre Dışı`,
                            inline: true 
                        },
                        { 
                            name: `${EMOJIS.SETTINGS} Kanal ID`, 
                            value: `\`${currentLog.log_channel_id}\``,
                            inline: true 
                        }
                    );
                } else {
                    embed.addFields(
                        { 
                            name: `${EMOJIS.ERROR} Uyarı Log Kanalı Ayarlanmamış`, 
                            value: 'Henüz bir uyarı log kanalı ayarlanmamış.',
                            inline: false 
                        },
                        { 
                            name: `${EMOJIS.SETTINGS} Nasıl Ayarlanır?`, 
                            value: `\`\`\`${message.prefix || '.'}uyari-log-ayarla #kanal\`\`\``,
                            inline: false 
                        }
                    );
                }
                
                embed.addFields({ 
                    name: `${EMOJIS.EDIT} Komut Kullanımları`, 
                    value: [
                        `**\`${message.prefix || '.'}uyari-log-ayarla #kanal\`** - Uyarı log kanalı ayarla`,
                        `**\`${message.prefix || '.'}uyari-log-ac\`** - Sistemi aktifleştir`,
                        `**\`${message.prefix || '.'}uyari-log-kapat\`** - Sistemi devre dışı bırak`,
                        `**\`${message.prefix || '.'}uyari-log-sifirla\`** - Tüm ayarları sıfırla (Bot Sahibi)`
                    ].join('\n'),
                    inline: false 
                });

                const reply = await message.reply({ 
                    embeds: [embed],
                    allowedMentions: { repliedUser: false }
                });
                
                setTimeout(() => {
                    reply.delete().catch(() => {});
                    message.delete().catch(() => {});
                }, 30000);
                
                return;
            }

            // Kanal kontrolü
            let channel;
            
            if (message.mentions.channels.size > 0) {
                channel = message.mentions.channels.first();
            } else if (args[0]) {
                try {
                    channel = await message.guild.channels.fetch(args[0]).catch(() => null);
                } catch (error: any) {
                    channel = message.guild.channels.cache.get(args[0]);
                }
            }

            if (!channel) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Kanal Bulunamadı')
                    .setDescription('Geçerli bir kanal bulunamadı! Lütfen bir kanal etiketleyin veya geçerli bir kanal ID girin.')
                    .addFields(
                        { name: 'Örnek Kullanım', value: `\`\`${message.prefix || '.'}uyari-log-ayarla #log-kanalı\`\`` }
                    )
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                }).then((msg: any) => {
                    setTimeout(() => msg.delete().catch(() => {}), 10000);
                });
            }

            // Kanal tipi kontrolü
            if (channel.type !== ChannelType.GuildText) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Geçersiz Kanal Tipi')
                    .setDescription('Sadece yazı kanallarını ayarlayabilirsiniz!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                }).then((msg: any) => {
                    setTimeout(() => msg.delete().catch(() => {}), 5000);
                });
            }

            // Botun kanalda izinleri kontrol et
            const botPermissions = channel.permissionsFor(message.guild.members.me);
            const missingPermissions = [];
            
            if (!botPermissions.has(PermissionsBitField.Flags.ViewChannel)) {
                missingPermissions.push('Kanalı Görüntüleme');
            }
            if (!botPermissions.has(PermissionsBitField.Flags.SendMessages)) {
                missingPermissions.push('Mesaj Gönderme');
            }
            if (!botPermissions.has(PermissionsBitField.Flags.EmbedLinks)) {
                missingPermissions.push('Embed Gönderme');
            }
            
            if (missingPermissions.length > 0) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Yetki Eksik')
                    .setDescription(`${channel} kanalında şu izinlerim eksik:`)
                    .addFields(
                        { name: 'Eksik İzinler', value: missingPermissions.map(p => `• ${p}`).join('\n') }
                    )
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                }).then((msg: any) => {
                    setTimeout(() => msg.delete().catch(() => {}), 10000);
                });
            }

            // Veritabanına kaydet
            try {
                db.setUyariLogChannel(message.guild.id, channel.id);

                // Log kanalına test mesajı gönder
                const testEmbed = new EmbedBuilder()
                    .setColor(0xE74C3C)
                    .setTitle('🛡️ Uyarı Log Sistemi Ayarlandı!')
                    .setDescription('Bu kanal artık reklam ve spam uyarı loglarının gönderileceği kanal olarak ayarlandı.')
                    .addFields(
                        { name: `${EMOJIS.PIN} Sunucu`, value: message.guild.name, inline: true },
                        { name: `${EMOJIS.USER} Ayarlayan`, value: message.author.tag, inline: true },
                        { name: `${EMOJIS.CLOCK} Ayarlanma Zamanı`, value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: false },
                        { 
                            name: `${EMOJIS.SHIELD} Koruma Özellikleri`, 
                            value: [
                                '• Discord davet linkleri tespiti',
                                '• Harici URL/reklam tespiti',
                                '• Spam mesaj tespiti',
                                '• 5 uyarı sonrası otomatik timeout'
                            ].join('\n'),
                            inline: false 
                        }
                    )
                    .setFooter({ 
                        text: `Sistemi aktifleştirmek için: .uyari-log-ac`,
                        iconURL: message.guild.iconURL() 
                    })
                    .setTimestamp();
                
                await channel.send({ embeds: [testEmbed] });

                // Başarılı embed
                const successEmbed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Uyarı Log Kanalı Başarıyla Ayarlandı!')
                    .setDescription(`Uyarı logları artık ${channel} kanalına gönderilecek.`)
                    .addFields(
                        { 
                            name: `${EMOJIS.EDIT} Ayarı Yapan`, 
                            value: `${message.author} (\`${message.author.tag}\`)`, 
                            inline: true 
                        },
                        { 
                            name: `${EMOJIS.LINK} Kanal`, 
                            value: `${channel} (\`${channel.name}\`)`, 
                            inline: true 
                        },
                        { 
                            name: `${EMOJIS.WARN} Önemli`, 
                            value: `Sistemi aktifleştirmek için \`.uyari-log-ac\` komutunu kullanın!`, 
                            inline: false 
                        }
                    )
                    .setFooter({ 
                        text: `${message.guild.name} • Uyarı log sistemi`,
                        iconURL: message.guild.iconURL() 
                    })
                    .setTimestamp();

                const reply = await message.reply({ 
                    embeds: [successEmbed],
                    allowedMentions: { repliedUser: false }
                });
                
                setTimeout(() => {
                    reply.delete().catch(() => {});
                    message.delete().catch(() => {});
                }, 10000);

            } catch (dbError: any) {
                console.error('Uyarı log veritabanı hatası:', dbError);
                
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Veritabanı Hatası')
                    .setDescription('Uyarı log kanalı kaydedilirken bir hata oluştu.')
                    .addFields({ 
                        name: 'Hata Detayı', 
                        value: `\`\`\`${dbError.message.substring(0, 1000)}\`\`\``,
                        inline: false 
                    })
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();
                
                const errorMsg = await message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
                
                setTimeout(() => {
                    errorMsg.delete().catch(() => {});
                    message.delete().catch(() => {});
                }, 10000);
            }

        } catch (error: any) {
            console.error('Uyarı-log-ayarla komutu hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('❌ Beklenmeyen Hata')
                .setDescription('Uyarı log kanalı ayarlanırken bir hata oluştu.')
                .setFooter({ text: 'Lütfen bot sahibiyle iletişime geçin' })
                .setTimestamp();
            
            const errorMsg = await message.reply({ 
                embeds: [errorEmbed],
                allowedMentions: { repliedUser: false }
            });
            
            setTimeout(() => {
                errorMsg.delete().catch(() => {});
                message.delete().catch(() => {});
            }, 10000);
        }
    }
};
