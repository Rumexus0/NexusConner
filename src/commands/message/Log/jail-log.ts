import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'jail-log',
    aliases: ['jaillog', 'jailkanal'],
    description: 'Jail log kanalını ayarlar veya görüntüler',
    category: 'moderasyon',
    usage: `.jail-log [#kanal]`,
    examples: [
        `.jail-log #jail-log`,
        `.jail-log #mod-log`,
        `.jail-log`
    ],
    permissions: ['ManageMessages'],
    
    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Yetki Hatası')
                    .setDescription('Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısınız!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
            // Mevcut log kanalını getir
            const currentLog = db.getJailLogChannel(message.guild.id);
            
            // Eğer kanal belirtilmemişse, mevcut kanalı göster
            if (args.length === 0) {
                if (!currentLog) {
                    const infoEmbed = new EmbedBuilder()
                        .setColor('#FFA500')
                        .setTitle('📋 Jail Log Kanalı')
                        .setDescription('Henüz bir jail log kanalı ayarlanmamış.')
                        .addFields(
                            { name: `${EMOJIS.EDIT} Kullanım`, value: `\`\`${message.prefix || '.'}jail-log #kanal\`\``, inline: false },
                            { name: `${EMOJIS.PIN} Örnek`, value: `\`\`${message.prefix || '.'}jail-log #jail-log\`\``, inline: false },
                            { name: `${EMOJIS.CHART} Özellikler`, value: '• Jail işlemleri bu kanala loglanır\n• Unjail işlemleri bu kanala loglanır\n• Süre dolan jail\'ler bu kanala bildirilir', inline: false }
                        )
                        .setFooter({ text: message.guild.name })
                        .setTimestamp();
                    
                    return message.channel.send({ embeds: [infoEmbed] });
                }
                
                const channel = message.guild.channels.cache.get(currentLog.log_channel_id);
                const channelExists = channel ? '<:nc_success:1586389522743164950> Aktif' : '<:nc_error:1586389445400076321> Kanal bulunamadı';
                
                const infoEmbed = new EmbedBuilder()
                    .setColor('#5865F2')
                    .setTitle('📋 Mevcut Jail Log Kanalı')
                    .setDescription('Şu anda ayarlı olan jail log kanalı:')
                    .addFields(
                        { name: '📺 Kanal', value: channel ? `${channel}` : `\`${currentLog.log_channel_id}\``, inline: true },
                        { name: `${EMOJIS.CHART} Durum`, value: channelExists, inline: true },
                        { name: `${EMOJIS.ID} Kanal ID`, value: `\`${currentLog.log_channel_id}\``, inline: false }
                    )
                    .setFooter({ 
                        text: `Log kanalını değiştirmek için: .jail-log #yenikanal`, 
                        iconURL: message.client.user.displayAvatarURL() 
                    })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [infoEmbed] });
            }
            
            // "sıfırla" argümanı kontrolü
            if (args[0].toLowerCase() === 'sıfırla') {
                if (!currentLog) {
                    const errorEmbed = new EmbedBuilder()
                        .setColor('#FF0000')
                        .setTitle('❌ Zaten Ayarlı Değil')
                        .setDescription('Zaten bir jail log kanalı ayarlı değil.')
                        .setFooter({ text: message.guild.name })
                        .setTimestamp();
                    
                    return message.channel.send({ embeds: [errorEmbed] });
                }
                
                try {
                    db.deleteJailLogChannel(message.guild.id);
                    
                    const successEmbed = new EmbedBuilder()
                        .setColor('#00FF00')
                        .setTitle('✅ Jail Log Kanalı Sıfırlandı')
                        .setDescription('Jail log kanalı başarıyla kaldırıldı.')
                        .addFields(
                            { name: `${EMOJIS.PIN} Bilgi`, value: 'Artık jail işlemleri loglanmayacak.', inline: false },
                            { name: `${EMOJIS.SETTINGS} Not`, value: `Yeni bir log kanalı ayarlamak için \`${message.prefix || '.'}jail-log #kanal\` komutunu kullanın.`, inline: false }
                        )
                        .setThumbnail('https://cdn.discordapp.com/emojis/994406383447916584.gif')
                        .setFooter({ text: message.guild.name })
                        .setTimestamp();
                    
                    return message.channel.send({ embeds: [successEmbed] });
                    
                } catch (dbError: any) {
                    console.error('Veritabanı silme hatası:', dbError);
                    
                    const errorEmbed = new EmbedBuilder()
                        .setColor('#FF0000')
                        .setTitle('❌ Veritabanı Hatası')
                        .setDescription('Jail log kanalı silinirken bir hata oluştu.')
                        .setFooter({ text: message.guild.name })
                        .setTimestamp();
                    
                    return message.channel.send({ embeds: [errorEmbed] });
                }
            }
            
            // Yeni kanal ayarlama
            const channel = message.mentions.channels.first();
            if (!channel) {
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Kanal Bulunamadı')
                    .setDescription('Lütfen geçerli bir kanal etiketleyin.')
                    .addFields(
                        { name: `${EMOJIS.EDIT} Doğru Kullanım`, value: `\`\`${message.prefix || '.'}jail-log #kanal\`\``, inline: false },
                        { name: `${EMOJIS.SETTINGS} Sıfırlama`, value: `\`\`${message.prefix || '.'}jail-log sıfırla\`\``, inline: false }
                    )
                    .setFooter({ text: message.guild.name })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
            // Kanalın yazılabilir olduğunu kontrol et
            const botMember = message.guild.members.me;
            if (!channel.permissionsFor(botMember).has(PermissionsBitField.Flags.SendMessages)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Yetki Hatası')
                    .setDescription('Bu kanala mesaj gönderme yetkim yok!')
                    .addFields(
                        { name: `${EMOJIS.SETTINGS} Çözüm`, value: 'Botun bu kanala mesaj gönderme izni olduğundan emin olun.', inline: false }
                    )
                    .setFooter({ text: message.guild.name })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
            // Kanalı veritabanına kaydet
            try {
                db.setJailLogChannel(message.guild.id, channel.id);
                
                const successEmbed = new EmbedBuilder()
                    .setColor('#00FF00')
                    .setTitle('✅ Jail Log Kanalı Ayarlanıyor')
                    .setDescription('Jail log kanalı başarıyla ayarlandı!')
                    .addFields(
                        { name: '📺 Yeni Log Kanalı', value: `${channel}`, inline: true },
                        { name: `${EMOJIS.ID} Kanal ID`, value: `\`${channel.id}\``, inline: true },
                        { name: '📊 Kanal Türü', value: channel.type === 0 ? 'Yazı Kanalı' : 'Diğer', inline: true }
                    )
                    .setThumbnail('https://cdn.discordapp.com/emojis/994406383447916584.gif')
                    .setFooter({ 
                        text: 'Artık jail işlemleri bu kanala loglanacak!', 
                        iconURL: message.client.user.displayAvatarURL() 
                    })
                    .setTimestamp();
                
                // Test mesajı gönder
                const testEmbed = new EmbedBuilder()
                    .setColor('#5865F2')
                    .setTitle('✅ Jail Log Test Mesajı')
                    .setDescription('Bu kanal artık jail log kanalı olarak ayarlandı!')
                    .addFields(
                        { name: '👮‍♂️ Ayarlayan', value: `${message.author}`, inline: true },
                        { name: `${EMOJIS.CALENDAR} Tarih`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
                    )
                    .setFooter({ text: 'Jail Sistemi • Log Testi' })
                    .setTimestamp();
                
                try {
                    await channel.send({ embeds: [testEmbed] });
                    successEmbed.addFields({ name: `${EMOJIS.SUCCESS} Test Mesajı`, value: 'Başarıyla gönderildi!', inline: false });
                } catch (testError: any) {
                    successEmbed.addFields({ name: `${EMOJIS.WARN} Test Mesajı`, value: 'Gönderilemedi! Kanal izinlerini kontrol edin.', inline: false });
                }
                
                await message.channel.send({ embeds: [successEmbed] });
                
            } catch (dbError: any) {
                console.error('Veritabanı kayıt hatası:', dbError);
                
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Veritabanı Hatası')
                    .setDescription('Jail log kanalı kaydedilirken bir hata oluştu.')
                    .setFooter({ text: message.guild.name })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
        } catch (error: any) {
            console.error('Jail-log komutunda hata:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor('#FF0000')
                .setTitle('❌ HATA')
                .setDescription('Jail log kanalı ayarlanırken bir hata oluştu!')
                .addFields(
                    { name: 'Hata Detayı', value: `\`\`\`${error.message.substring(0, 1000)}\`\`\`` }
                )
                .setFooter({ text: 'Jail Sistemi • Hata' })
                .setTimestamp();
            
            await message.channel.send({ embeds: [errorEmbed] });
        }
    }
};
