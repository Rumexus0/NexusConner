import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'jail-sıfırla',
    aliases: ['jailreset', 'jaillsıfırla'],
    description: 'Jail sistemini tamamen sıfırlar',
    category: 'moderasyon',
    usage: `.jail-sıfırla [onay]`,
    examples: [
        `.jail-sıfırla evet`,
        `.jail-sıfırla onay`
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
            
            // Onay kontrolü
            const confirmation = args[0]?.toLowerCase();
            if (!confirmation || !['evet', 'onay', 'yes', 'confirm'].includes(confirmation)) {
                // Aktif jail sayısını kontrol et
                const activeJailsStmt = db.db.prepare(`
                    SELECT COUNT(*) as count FROM jail 
                    WHERE guild_id = ? AND active = true
                `);
                const activeJails = activeJailsStmt.get(message.guild.id).count;
                
                const warningEmbed = new EmbedBuilder()
                    .setColor('#FFA500')
                    .setTitle('⚠️ DİKKAT! ⚠️')
                    .setDescription('Bu komut jail sistemini tamamen sıfırlar!')
                    .addFields(
                        { name: `${EMOJIS.ERROR} SİLİNECEKLER`, value: '• Jail rolü ayarı\n• Jail log kanalı ayarı\n• Tüm jail kayıtları', inline: false },
                        { name: `${EMOJIS.DOT_RED} AKTİF JAİL'LER`, value: activeJails > 0 ? `${activeJails} aktif jail sıfırlanacak!` : 'Aktif jail yok', inline: false },
                        { name: `${EMOJIS.WARN} UYARI`, value: 'Bu işlem geri alınamaz!', inline: false },
                        { name: `${EMOJIS.SUCCESS} ONAY`, value: `Onaylamak için: \`\`\`${message.prefix || '.'}jail-sıfırla evet\`\`\``, inline: false }
                    )
                    .setFooter({ text: `${message.guild.name} • Jail Sistemi Sıfırlama` })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [warningEmbed] });
            }
            
            // Sıfırlama işlemi
            const loadingMsg = await message.channel.send(`${EMOJIS.REFRESH} Jail sistemi sıfırlanıyor...`);
            
            try {
                // Aktif jail sayısını al
                const activeJailsStmt = db.db.prepare(`
                    SELECT COUNT(*) as count FROM jail 
                    WHERE guild_id = ? AND active = true
                `);
                const activeJails = activeJailsStmt.get(message.guild.id).count;
                
                // Tüm jail kayıtlarını sil
                const deleteJailsStmt = db.db.prepare(`
                    DELETE FROM jail WHERE guild_id = ?
                `);
                const deletedJails = deleteJailsStmt.run(message.guild.id).changes;
                
                // Jail rolünü sil
                const deleteRoleStmt = db.db.prepare(`
                    DELETE FROM jail_rol WHERE guild_id = ?
                `);
                const deletedRole = deleteRoleStmt.run(message.guild.id).changes;
                
                // Jail log kanalını sil
                const deleteLogStmt = db.db.prepare(`
                    DELETE FROM jail_log WHERE guild_id = ?
                `);
                const deletedLog = deleteLogStmt.run(message.guild.id).changes;
                
                // Başarı mesajı
                await loadingMsg.delete().catch(() => {});
                
                const successEmbed = new EmbedBuilder()
                    .setColor('#00FF00')
                    .setTitle('✅ Jail Sistemi Sıfırlandı')
                    .setDescription('Jail sistemi başarıyla sıfırlandı!')
                    .addFields(
                        { name: `${EMOJIS.TRASH} Silinen Jail Kayıtları`, value: `${deletedJails} kayıt`, inline: true },
                        { name: `${EMOJIS.DOT_RED} Aktif Jail'ler`, value: `${activeJails} adet`, inline: true },
                        { name: `${EMOJIS.MASK} Jail Rolü`, value: deletedRole > 0 ? 'Silindi' : 'Yoktu', inline: true },
                        { name: `${EMOJIS.LIST} Log Kanalı`, value: deletedLog > 0 ? 'Silindi' : 'Yoktu', inline: true }
                    )
                    .setThumbnail('https://cdn.discordapp.com/emojis/994406383447916584.gif')
                    .setFooter({ 
                        text: `Jail sistemini yeniden kurmak için .jail-rol ve .jail-log komutlarını kullanın.`,
                        iconURL: message.client.user.displayAvatarURL() 
                    })
                    .setTimestamp();
                
                await message.channel.send({ embeds: [successEmbed] });
                
                // Aktif jail'leri olan kullanıcılara rolü kaldır
                if (activeJails > 0) {
                    // Jail rolünü al
                    const jailRoleData = db.getJailRole(message.guild.id);
                    if (jailRoleData) {
                        const jailRole = message.guild.roles.cache.get(jailRoleData.role_id);
                        if (jailRole) {
                            // Jail rolü olan tüm kullanıcıları bul
                            const membersWithRole = message.guild.members.cache.filter((m: any) => m.roles.cache.has(jailRole.id));
                            
                            if (membersWithRole.size > 0) {
                                for (const member of membersWithRole.values()) {
                                    try {
                                        await member.roles.remove(jailRole);
                                        console.log(`${member.user.tag} kullanıcısından jail rolü kaldırıldı.`);
                                    } catch (error: any) {
                                        console.error(`${member.user.tag} rol kaldırma hatası:`, error);
                                    }
                                }
                                
                                const cleanupEmbed = new EmbedBuilder()
                                    .setColor('#FFA500')
                                    .setTitle('🔄 Jail Rolleri Temizlendi')
                                    .setDescription('Aktif jail\'lerdeki kullanıcılardan jail rolü kaldırıldı.')
                                    .addFields(
                                        { name: `${EMOJIS.USERS} Etkilenen Kullanıcılar`, value: `${membersWithRole.size} kullanıcı`, inline: true },
                                        { name: `${EMOJIS.MASK} Rol`, value: `${jailRole}`, inline: true }
                                    )
                                    .setFooter({ text: message.guild.name })
                                    .setTimestamp();
                                
                                await message.channel.send({ embeds: [cleanupEmbed] });
                            }
                        }
                    }
                }
                
            } catch (dbError: any) {
                console.error('Veritabanı sıfırlama hatası:', dbError);
                
                await loadingMsg.delete().catch(() => {});
                
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Veritabanı Hatası')
                    .setDescription('Jail sistemi sıfırlanırken bir hata oluştu.')
                    .setFooter({ text: message.guild.name })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
        } catch (error: any) {
            console.error('Jail-sıfırla komutunda hata:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor('#FF0000')
                .setTitle('❌ HATA')
                .setDescription('Jail sistemi sıfırlanırken bir hata oluştu!')
                .addFields(
                    { name: 'Hata Detayı', value: `\`\`\`${error.message.substring(0, 1000)}\`\`\`` }
                )
                .setFooter({ text: 'Jail Sistemi • Hata' })
                .setTimestamp();
            
            await message.channel.send({ embeds: [errorEmbed] });
        }
    }
};
