import { PermissionsBitField, EmbedBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'komut-log',
    description: 'Kullanılan komutların loglanacağı kanalı ayarlar',
    category: 'Moderasyon',
    aliases: ['komutlog', 'cmd-log', 'cmdlog'],
    usage: `.komut-log #kanal`,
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
                } catch (error) {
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
                        { name: 'Örnek Kullanım', value: `\`\`${message.prefix || '.'}komut-log #log-kanalı\`\`` },
                        { name: 'Veya', value: `\`\`${message.prefix || '.'}komut-log 123456789012345678\`\`` }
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
                // Komut log tablosuna kaydet
                db.setKomutLogChannel(message.guild.id, channel.id);
                
                // Log kanalına test mesajı gönder (ÖNCE BUNU YAP)
                const testEmbed = new EmbedBuilder()
                    .setColor(0x34495E)
                    .setTitle('🔔 Komut Log Sistemi Aktif!')
                    .setDescription('Bu kanal artık sunucuda kullanılan tüm komutların (Prefix ve Slash) loglandığı kanal olarak ayarlandı.')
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
                        }
                    )
                    .setFooter({ 
                        text: 'Tüm komut kullanımları burada sade bir biçimde loglanacaktır',
                        iconURL: message.guild.iconURL() 
                    })
                    .setTimestamp();
                
                await channel.send({ embeds: [testEmbed] });
                
                // Başarılı embed
                const successEmbed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Komut Log Kanalı Başarıyla Ayarlandı!')
                    .setDescription(`Komut logları artık ${channel} kanalına gönderilecek.`)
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
                        }
                    )
                    .setFooter({ 
                        text: `Sunucu: ${message.guild.name} • Komut log sistemi aktif`,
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

            } catch (dbError) {
                console.error('Veritabanı kaydetme hatası:', dbError);
                
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Veritabanı Hatası')
                    .setDescription('Komut log kanalı kaydedilirken bir hata oluştu.')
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

        } catch (error) {
            console.error('Komut-log komutu hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('❌ Beklenmeyen Hata')
                .setDescription('Komut log kanalı ayarlanırken bir hata oluştu.')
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
        const currentLog = db.getKomutLogChannel(message.guild.id);
        
        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('📋 Komut Log Ayarları')
            .setDescription('Komut log kanalı ayarlarını görüntülüyorsunuz.')
            .setFooter({ 
                text: `${message.guild.name} • ${message.author.tag} tarafından istendi`,
                iconURL: message.guild.iconURL() 
            })
            .setTimestamp();
        
        if (currentLog) {
            const logChannel = message.guild.channels.cache.get(currentLog.log_channel_id);
            
            embed.addFields(
                { 
                    name: `${EMOJIS.SUCCESS} Aktif Komut Log Kanalı`, 
                    value: logChannel ? `${logChannel} (\`${logChannel.name}\`)` : `\`${currentLog.log_channel_id}\` (Kanal bulunamadı)`,
                    inline: false 
                },
                { 
                    name: `${EMOJIS.SETTINGS} Kanal ID`, 
                    value: `\`${currentLog.log_channel_id}\``,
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
                    name: `${EMOJIS.ERROR} Komut Log Kanalı Ayarlanmamış`, 
                    value: 'Henüz bir komut log kanalı ayarlanmamış.',
                    inline: false 
                },
                { 
                    name: `${EMOJIS.SETTINGS} Nasıl Ayarlanır?`, 
                    value: `\`\`\`${message.prefix || '.'}komut-log #kanal\`\`\`\nveya\n\`\`\`${message.prefix || '.'}komut-log 123456789012345678\`\`\``,
                    inline: false 
                }
            );
        }
        
        embed.addFields(
            { 
                name: `${EMOJIS.EDIT} Komut Kullanımı`, 
                value: [
                    `**\`${message.prefix || '.'}komut-log #kanal\`** - Yeni komut log kanalı ayarla`,
                    `**\`${message.prefix || '.'}komut-log\`** - Mevcut ayarları göster`,
                    `**\`${message.prefix || '.'}komut-log sıfırla\`** - Komut log kanalını sıfırla`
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
        
    } catch (error) {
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

// Komut-log sıfırlama fonksiyonu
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
        const currentLog = db.getKomutLogChannel(message.guild.id);
        
        if (!currentLog) {
            const embed = new EmbedBuilder()
                .setColor(0xFFA500)
                .setTitle('ℹ️ Bilgi')
                .setDescription('Zaten ayarlı bir komut log kanalı yok.')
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
        db.deleteKomutLogChannel(message.guild.id);
        
        const successEmbed = new EmbedBuilder()
            .setColor(0x00FF00)
            .setTitle('✅ Komut Log Kanalı Sıfırlandı!')
            .setDescription('Komut log kanalı başarıyla sıfırlandı. Artık komut kullanımları loglanmayacak.')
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
                }
            )
            .setFooter({ 
                text: `${message.guild.name} • Komut log sistemi devre dışı`,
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

    } catch (error) {
        console.error('Komut-log sıfırlama hatası:', error);
        
        const errorEmbed = new EmbedBuilder()
            .setColor(0xFF0000)
            .setTitle('❌ Hata')
            .setDescription('Komut log kanalı sıfırlanırken bir hata oluştu.')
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
