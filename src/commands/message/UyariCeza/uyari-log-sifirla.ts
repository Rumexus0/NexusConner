import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');
import config = require('../../../../config.json');

export = {
    name: 'uyari-log-sifirla',
    description: 'Uyarı log sistemini tamamen sıfırlar (Sadece Bot Sahibi)',
    category: 'Moderasyon',
    aliases: ['uyarilogsifirla', 'uyari-log-reset'],
    usage: `.uyari-log-sifirla`,
    cooldown: 10,

    async execute(message: any, args: any) {
        try {
            // Yönetici kontrolü
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Yetki Hatası')
                    .setDescription('Bu komutu sadece **Yönetici** kullanabilir!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                }).then((msg: any) => {
                    setTimeout(() => msg.delete().catch(() => {}), 5000);
                });
            }

            // Mevcut log kanalını kontrol et
            const currentLog = db.getUyariLogChannel(message.guild.id);
            
            if (!currentLog) {
                const embed = new EmbedBuilder()
                    .setColor(0xFFA500)
                    .setTitle('ℹ️ Bilgi')
                    .setDescription('Zaten ayarlı bir uyarı log kanalı yok.')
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

            // Veritabanından uyarı log kanalını sil
            db.deleteUyariLogChannel(message.guild.id);
            
            // Sunucudaki tüm uyarı kayıtlarını da sil
            const deletedCount = db.resetAllUyarilar(message.guild.id);
            
            const successEmbed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('✅ Uyarı Log Sistemi Sıfırlandı!')
                .setDescription('Uyarı log sistemi tamamen sıfırlandı. Tüm ayarlar ve uyarı kayıtları silindi.')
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
                        name: `${EMOJIS.TRASH} Silinen Uyarı Kayıtları`, 
                        value: `\`${deletedCount}\` kayıt silindi`, 
                        inline: false 
                    },
                    { 
                        name: `${EMOJIS.CALENDAR} Tarih`, 
                        value: `<t:${Math.floor(Date.now() / 1000)}:F>`, 
                        inline: false 
                    }
                )
                .setFooter({ 
                    text: `${message.guild.name} • Uyarı log sistemi sıfırlandı`,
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
            console.error('Uyarı-log-sıfırla komutu hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('❌ Hata')
                .setDescription('Uyarı log sistemi sıfırlanırken bir hata oluştu.')
                .addFields({ 
                    name: 'Hata Detayı', 
                    value: `\`\`\`${error.message.substring(0, 500)}\`\`\``,
                    inline: false 
                })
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
