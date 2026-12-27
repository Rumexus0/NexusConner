import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'jail-rol',
    aliases: ['jailrol', 'jailrole'],
    description: 'Jail rolünü ayarlar veya görüntüler',
    category: 'moderasyon',
    usage: `.jail-rol [@rol]`,
    examples: [
        `.jail-rol @Jail`,
        `.jail-rol @Hapis`,
        `.jail-rol`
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
            
            // Mevcut jail rolünü getir
            const currentRole = db.getJailRole(message.guild.id);
            
            // Eğer rol belirtilmemişse, mevcut rolü göster
            if (args.length === 0) {
                if (!currentRole) {
                    const infoEmbed = new EmbedBuilder()
                        .setColor('#FFA500')
                        .setTitle('🔒 Jail Rolü Bilgisi')
                        .setDescription('Henüz bir jail rolü ayarlanmamış.')
                        .addFields(
                            { name: `${EMOJIS.EDIT} Kullanım`, value: `\`\`${message.prefix || '.'}jail-rol @rol\`\``, inline: false },
                            { name: `${EMOJIS.PIN} Örnek`, value: `\`\`${message.prefix || '.'}jail-rol @Jail\`\``, inline: false },
                            { name: `${EMOJIS.WARN} Not`, value: 'Jail rolü ayarlanmadan jail komutu çalışmaz.', inline: false }
                        )
                        .setFooter({ text: message.guild.name })
                        .setTimestamp();
                    
                    return message.channel.send({ embeds: [infoEmbed] });
                }
                
                const role = message.guild.roles.cache.get(currentRole.role_id);
                const roleExists = role ? '<:nc_success:1586389522743164950> Aktif' : '<:nc_error:1586389445400076321> Rol bulunamadı';
                
                const infoEmbed = new EmbedBuilder()
                    .setColor('#5865F2')
                    .setTitle('🔒 Mevcut Jail Rolü')
                    .setDescription('Şu anda ayarlı olan jail rolü:')
                    .addFields(
                        { name: `${EMOJIS.MASK} Rol`, value: role ? `${role}` : `\`${currentRole.role_id}\``, inline: true },
                        { name: `${EMOJIS.CHART} Durum`, value: roleExists, inline: true },
                        { name: `${EMOJIS.ID} Rol ID`, value: `\`${currentRole.role_id}\``, inline: false }
                    )
                    .setFooter({ 
                        text: `Jail rolünü değiştirmek için: .jail-rol @yenirol`, 
                        iconURL: message.client.user.displayAvatarURL() 
                    })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [infoEmbed] });
            }
            
            // Yeni rol ayarlama
            const role = message.mentions.roles.first();
            if (!role) {
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Rol Bulunamadı')
                    .setDescription('Lütfen geçerli bir rol etiketleyin.')
                    .setFooter({ text: message.guild.name })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
            // Rolü veritabanına kaydet
            try {
                // Veritabanı fonksiyonlarını ekleyelim
                db.setJailRole(message.guild.id, role.id);
                
                const successEmbed = new EmbedBuilder()
                    .setColor('#00FF00')
                    .setTitle('✅ Jail Rolü Ayarlan')
                                        .setDescription('Jail rolü başarıyla ayarlandı!')
                    .addFields(
                        { name: `${EMOJIS.MASK} Yeni Jail Rolü`, value: `${role}`, inline: true },
                        { name: `${EMOJIS.ID} Rol ID`, value: `\`${role.id}\``, inline: true },
                        { name: `${EMOJIS.CHART} Rol Rengi`, value: `\`${role.hexColor}\``, inline: true }
                    )
                    .setThumbnail('https://cdn.discordapp.com/emojis/994406383447916584.gif')
                    .setFooter({ 
                        text: `Artık .jail komutunu kullanabilirsiniz!`, 
                        iconURL: message.client.user.displayAvatarURL() 
                    })
                    .setTimestamp();
                
                await message.channel.send({ embeds: [successEmbed] });
                
                // Botun rolü kontrol et (rolü yönetebiliyor mu?)
                const botMember = message.guild.members.me;
                if (botMember.roles.highest.position <= role.position) {
                    const warningEmbed = new EmbedBuilder()
                        .setColor('#FFA500')
                        .setTitle('⚠️ Dikkat')
                        .setDescription('Botun rolü jail rolünden düşük veya eşit!')
                        .addFields(
                            { name: `${EMOJIS.PIN} Problem`, value: 'Bot bu rolü yönetemeyebilir.', inline: false },
                            { name: `${EMOJIS.SETTINGS} Çözüm`, value: 'Bot rolünü jail rolünden yükseğe taşıyın veya daha düşük bir rol seçin.', inline: false }
                        )
                        .setFooter({ text: message.guild.name })
                        .setTimestamp();
                    
                    await message.channel.send({ embeds: [warningEmbed] });
                }
                
            } catch (dbError: any) {
                console.error('Veritabanı kayıt hatası:', dbError);
                
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Veritabanı Hatası')
                    .setDescription('Jail rolü kaydedilirken bir hata oluştu.')
                    .setFooter({ text: message.guild.name })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
        } catch (error: any) {
            console.error('Jail-rol komutunda hata:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor('#FF0000')
                .setTitle('❌ HATA')
                .setDescription('Jail rolü ayarlanırken bir hata oluştu!')
                .addFields(
                    { name: 'Hata Detayı', value: `\`\`\`${error.message.substring(0, 1000)}\`\`\`` }
                )
                .setFooter({ text: 'Jail Sistemi • Hata' })
                .setTimestamp();
            
            await message.channel.send({ embeds: [errorEmbed] });
        }
    }
};
