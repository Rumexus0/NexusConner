import { PermissionsBitField, EmbedBuilder, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'rol-log',
    description: 'Rol log kanalını ayarlar',
    category: 'Moderasyon',
    aliases: ['rollog', 'rollog-ayarla', 'rol-log-ayarla'],
    usage: `.rol-log #kanal`,
    cooldown: 5,

    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü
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

            // Eğer argüman yoksa mevcut ayarları göster
            if (args.length === 0) {
                return await showCurrentSettings(message);
            }

            // "sıfırla" veya "reset" komutu
            if (args[0].toLowerCase() === 'sıfırla' || args[0].toLowerCase() === 'reset') {
                return await resetLogChannel(message);
            }

            // Kanal kontrolü
            let channel;
            
            // Eğer kanal etiketlenmişse
            if (message.mentions.channels.size > 0) {
                channel = message.mentions.channels.first();
            } 
            // Eğer kanal ID'si girilmişse
            else if (args[0]) {
                try {
                    channel = await message.guild.channels.fetch(args[0]).catch(() => null);
                } catch (error: any) {
                    channel = message.guild.channels.cache.get(args[0]);
                }
            }

            // Kanal bulunamadı kontrolü
            if (!channel) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Kanal Bulunamadı')
                    .setDescription('Geçerli bir kanal bulunamadı! Lütfen bir kanal etiketleyin veya geçerli bir kanal ID girin.')
                    .addFields(
                        { name: 'Örnek Kullanım', value: `\`\`${message.prefix || '.'}rol-log #log-kanalı\`\`` },
                        { name: 'Veya', value: `\`\`${message.prefix || '.'}rol-log 123456789012345678\`\`` }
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

            // VERİTABANINA KAYDET
            try {
                // Rol log tablosuna kaydet
                db.setRolLogChannel(message.guild.id, channel.id);
                
                // Log kanalına test mesajı gönder (ÖNCE BUNU YAP)
                const testEmbed = new EmbedBuilder()
                    .setColor(0x3498DB)
                    .setTitle('🔔 Rol Log Sistemi Aktif!')
                    .setDescription('Bu kanal artık rol değişikliklerinin loglandığı kanal olarak ayarlandı.')
                    .addFields(
                        { 
                            name: `${EMOJIS.PIN} Sunucu`, 
                            value: message.guild.name, 
                            inline: true 
                        },
                        { 
                            name: `${EMOJIS.USER} Ayarlayan`, 
                            value: message.author.tag, 
                            inline: true 
                        },
                        { 
                            name: `${EMOJIS.CLOCK} Ayarlanma Zamanı`, 
                            value: `<t:${Math.floor(Date.now() / 1000)}:R>`, 
                            inline: false 
                        },
                        { 
                            name: `${EMOJIS.CHART} Loglanacak İşlemler`, 
                            value: [
                                '• Rol ekleme/kaldırma',
                                '• Rol oluşturma/silme',
                                '• Rol güncelleme',
                                '• Kullanıcı rol değişiklikleri'
                            ].join('\n'),
                            inline: false 
                        }
                    )
                    .setFooter({ 
                        text: 'Tüm rol işlemleri burada loglanacaktır',
                        iconURL: message.guild.iconURL() 
                    })
                    .setTimestamp();
                
                await channel.send({ embeds: [testEmbed] });
                
                // SADECE 1 MESAJ GÖNDER: Başarılı embed
                const successEmbed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Rol Log Kanalı Başarıyla Ayarlandı!')
                    .setDescription(`Rol değişiklikleri artık ${channel} kanalına loglanacak.`)
                    .addFields(
                        { 
                            name: `${EMOJIS.EDIT} Ayarı Yapan`, 
                            value: `${message.author} (\`${message.author.tag}\`)`, 
                            inline: true 
                        },
                        { 
                            name: `${EMOJIS.CALENDAR} Tarih`, 
                            value: `<t:${Math.floor(Date.now() / 1000)}:F>`, 
                            inline: true 
                        },
                        { 
                            name: `${EMOJIS.LINK} Kanal`, 
                            value: `${channel} (\`${channel.name}\`)`, 
                            inline: false 
                        },
                        { 
                            name: `${EMOJIS.LIST} Kanal ID`, 
                            value: `\`${channel.id}\``, 
                            inline: false 
                        }
                    )
                    .setFooter({ 
                        text: `Sunucu: ${message.guild.name} • Rol log sistemi aktif`,
                        iconURL: message.guild.iconURL() 
                    })
                    .setTimestamp();

                const reply = await message.reply({ 
                    embeds: [successEmbed],
                    allowedMentions: { repliedUser: false }
                });
                
                // Mesajı 10 saniye sonra sil
                setTimeout(() => {
                    reply.delete().catch(() => {});
                    message.delete().catch(() => {});
                }, 10000);

            } catch (dbError: any) {
                console.error('Veritabanı kaydetme hatası:', dbError);
                
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Veritabanı Hatası')
                    .setDescription('Rol log kanalı kaydedilirken bir hata oluştu.')
                    .addFields(
                        { 
                            name: 'Hata Detayı', 
                            value: `\`\`\`${dbError.message.substring(0, 1000)}\`\`\``,
                            inline: false 
                        }
                    )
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
            console.error('Rol-log komutu hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('❌ Beklenmeyen Hata')
                .setDescription('Rol log kanalı ayarlanırken bir hata oluştu.')
                .addFields(
                    { 
                        name: 'Hata Detayı', 
                        value: `\`\`\`${error.message.substring(0, 500)}\`\`\``,
                        inline: false 
                    }
                )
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

// Mevcut ayarları gösteren fonksiyon
async function showCurrentSettings(message: any) {
    try {
        const currentLog = db.getRolLogChannel(message.guild.id);
        
        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('📋 Rol Log Ayarları')
            .setDescription('Rol log kanalı ayarlarını görüntülüyorsunuz.')
            .setFooter({ 
                text: `${message.guild.name} • ${message.author.tag} tarafından istendi`,
                iconURL: message.guild.iconURL() 
            })
            .setTimestamp();
        
        if (currentLog) {
            const logChannel = message.guild.channels.cache.get(currentLog.log_channel_id);
            
            embed.addFields(
                { 
                    name: `${EMOJIS.SUCCESS} Aktif Rol Log Kanalı`, 
                    value: logChannel ? `${logChannel} (\`${logChannel.name}\`)` : `\`${currentLog.log_channel_id}\` (Kanal bulunamadı)`,
                    inline: false 
                },
                { 
                    name: `${EMOJIS.SETTINGS} Kanal ID`, 
                    value: `\`${currentLog.log_channel_id}\``,
                    inline: true 
                },
                { 
                    name: `${EMOJIS.CALENDAR} Son Güncelleme`, 
                    value: 'Veritabanında kayıtlı',
                    inline: true 
                }
            );
            
            if (!logChannel) {
                embed.addFields({
                    name: `${EMOJIS.WARN} Uyarı`,
                    value: 'Kayıtlı kanal sunucuda bulunamadı. Lütfen kanalı yeniden ayarlayın.',
                    inline: false
                });
            }
            
        } else {
            embed.addFields(
                { 
                    name: `${EMOJIS.ERROR} Rol Log Kanalı Ayarlanmamış`, 
                    value: 'Henüz bir rol log kanalı ayarlanmamış.',
                    inline: false 
                },
                { 
                    name: `${EMOJIS.SETTINGS} Nasıl Ayarlanır?`, 
                    value: `\`\`\`${message.prefix || '.'}rol-log #kanal\`\`\`\nveya\n\`\`\`${message.prefix || '.'}rol-log 123456789012345678\`\`\``,
                    inline: false 
                }
            );
        }
        
        embed.addFields(
            { 
                name: `${EMOJIS.EDIT} Komut Kullanımı`, 
                value: [
                    `**\`${message.prefix || '.'}rol-log #kanal\`** - Yeni rol log kanalı ayarla`,
                    `**\`${message.prefix || '.'}rol-log\`** - Mevcut ayarları göster`,
                    `**\`${message.prefix || '.'}rol-log sıfırla\`** - Rol log kanalını sıfırla`
                ].join('\n'),
                inline: false 
            }
        );
        
        const reply = await message.reply({ 
            embeds: [embed],
            allowedMentions: { repliedUser: false }
        });
        
        setTimeout(() => {
            reply.delete().catch(() => {});
            message.delete().catch(() => {});
        }, 30000);
        
    } catch (error: any) {
        console.error('Ayarları gösterme hatası:', error);
        
        const errorEmbed = new EmbedBuilder()
            .setColor(0xFF0000)
            .setTitle('❌ Hata')
            .setDescription('Ayarlar gösterilirken bir hata oluştu.')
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

// Rol-log sıfırlama fonksiyonu
async function resetLogChannel(message: any) {
    try {
        // Yetki kontrolü
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('❌ Yetki Hatası')
                .setDescription('Bu komutu kullanmak için **Yönetici** iznine sahip olmalısın!')
                .setTimestamp();

            return message.reply({ 
                embeds: [errorEmbed],
                allowedMentions: { repliedUser: false }
            }).then((msg: any) => {
                setTimeout(() => msg.delete().catch(() => {}), 5000);
            });
        }

        // Mevcut log kanalını kontrol et
        const currentLog = db.getRolLogChannel(message.guild.id);
        
        if (!currentLog) {
            const embed = new EmbedBuilder()
                .setColor(0xFFA500)
                .setTitle('ℹ️ Bilgi')
                .setDescription('Zaten ayarlı bir rol log kanalı yok.')
                .setTimestamp();

            const reply = await message.reply({ 
                embeds: [embed],
                allowedMentions: { repliedUser: false }
            });
            
            setTimeout(() => {
                reply.delete().catch(() => {});
                message.delete().catch(() => {});
            }, 5000);
            
            return;
        }

        // Veritabanından sil
        db.deleteRolLogChannel(message.guild.id);
        
        const successEmbed = new EmbedBuilder()
            .setColor(0x00FF00)
            .setTitle('✅ Rol Log Kanalı Sıfırlandı!')
            .setDescription('Rol log kanalı başarıyla sıfırlandı. Artık rol değişiklikleri loglanmayacak.')
            .addFields(
                { 
                    name: `${EMOJIS.EDIT} İşlemi Yapan`, 
                    value: `${message.author} (\`${message.author.tag}\`)`, 
                    inline: true 
                },
                { 
                    name: `${EMOJIS.LINK} Eski Kanal ID`, 
                    value: `\`${currentLog.log_channel_id}\``, 
                    inline: true 
                },
                { 
                    name: `${EMOJIS.CALENDAR} Tarih`, 
                    value: `<t:${Math.floor(Date.now() / 1000)}:F>`, 
                    inline: false 
                }
            )
            .setFooter({ 
                text: `${message.guild.name} • Rol log sistemi devre dışı`,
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

    } catch (error: any) {
        console.error('Rol-log sıfırlama hatası:', error);
        
        const errorEmbed = new EmbedBuilder()
            .setColor(0xFF0000)
            .setTitle('❌ Hata')
            .setDescription('Rol log kanalı sıfırlanırken bir hata oluştu.')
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
