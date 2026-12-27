import { Events, EmbedBuilder } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');
import EMOJIS = require('../utils/emojis');

// Debounce için değişkenler
const roleUpdateQueue = new Map();
const PROCESS_DELAY = 2000; // 2 saniye

export = {
    name: Events.GuildMemberUpdate,
    
    async execute(oldMember: any, newMember: any, client: any) {
        try {
            const memberId = newMember.id;
            const guildId = newMember.guild.id;
            const queueKey = `${guildId}_${memberId}`;
            
            // Rollerde değişiklik var mı kontrol et
            const oldRoles = oldMember.roles.cache;
            const newRoles = newMember.roles.cache;
            
            // Eklenecek rolleri bul
            const currentAddedRoles = newRoles.filter((role: any) => !oldRoles.has(role.id));
            // Kaldırılan rolleri bul
            const currentRemovedRoles = oldRoles.filter((role: any) => !newRoles.has(role.id));
            
            // Eğer rol değişikliği yoksa çık
            if (currentAddedRoles.size === 0 && currentRemovedRoles.size === 0) {
                return;
            }
            
            let queueData = roleUpdateQueue.get(queueKey);
            
            if (queueData) {
                clearTimeout(queueData.timer);
                
                // Mevcut değişiklikleri queueData'ya ekle
                currentAddedRoles.forEach((r: any) => {
                    // Eğer bu rol daha önce removedRoles'a eklendiyse ve şimdi tekrar ekleniyorsa, removed'dan çıkar
                    if (queueData.removedRoles.has(r.id)) {
                        queueData.removedRoles.delete(r.id);
                    } else {
                        queueData.addedRoles.set(r.id, r);
                    }
                });
                
                currentRemovedRoles.forEach((r: any) => {
                    if (queueData.addedRoles.has(r.id)) {
                        queueData.addedRoles.delete(r.id);
                    } else {
                        queueData.removedRoles.set(r.id, r);
                    }
                });
            } else {
                queueData = {
                    originalOldMember: oldMember,
                    addedRoles: new Map(currentAddedRoles),
                    removedRoles: new Map(currentRemovedRoles)
                };
            }
            
            // Eğer tüm işlemler birbirini götürdüyse (örn. rol eklendi ve hemen silindi)
            if (queueData.addedRoles.size === 0 && queueData.removedRoles.size === 0) {
                roleUpdateQueue.delete(queueKey);
                return;
            }
            
            // Yeni timer oluştur
            queueData.timer = setTimeout(async () => {
                const finalAddedRoles = queueData.addedRoles;
                const finalRemovedRoles = queueData.removedRoles;
                const finalOldMember = queueData.originalOldMember;
                
                roleUpdateQueue.delete(queueKey);
                
                await processRoleUpdate(finalOldMember, newMember, finalAddedRoles, finalRemovedRoles);
            }, PROCESS_DELAY);
            
            // Queue'ya ekle
            roleUpdateQueue.set(queueKey, queueData);
            
        } catch (error: any) {
            console.error('Rol log hatası (queue):', error);
        }
    }
};

// Rol güncellemesini işleyen ana fonksiyon
async function processRoleUpdate(oldMember: any, newMember: any, addedRoles: any, removedRoles: any) {
    try {
        const guildId = newMember.guild.id;
        
        // Rol log kanalını veritabanından al
        const logData = db.getRolLogChannel(guildId);
        
        if (!logData) {
            return; // Log kanalı ayarlanmamış
        }
        
        const logChannelId = logData.log_channel_id;
        
        // Audit log'dan tüm rol değişikliklerini al
        let executor = 'Sistem / Bilinmiyor';
        let reason = 'Belirtilmemiş';
        
        try {
            if (newMember.guild.members.me && newMember.guild.members.me.permissions && newMember.guild.members.me.permissions.has('ViewAuditLog')) {
                const auditLogs = await newMember.guild.fetchAuditLogs({
                    type: 25, // MEMBER_ROLE_UPDATE
                    limit: 10
                });
                
                // Son 10 audit log entry'sini kontrol et
                for (const entry of auditLogs.entries.values()) {
                    if (entry.target && entry.target.id === newMember.id) {
                        // Eğer bu entry'de rol değişikliği varsa
                        if (entry.changes && entry.changes.length > 0) {
                            executor = entry.executor ? `${entry.executor} (\`${entry.executor.tag}\`)` : 'Sistem';
                            reason = entry.reason || 'Belirtilmemiş';
                            break;
                        }
                    }
                }
            }
        } catch (error: any) {
            // Sessizce yut (Yetki yoksa veya bilinmeyen sunucuysa log kirletmesin)
        }
        
        // Log embed oluştur
        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('🔔 Rol Değişikliği Logu')
            .setThumbnail(newMember.user.displayAvatarURL({ dynamic: true, size: 256 }))
            .addFields(
                { 
                    name: '<:member:1521966645734543570> Kullanıcı', 
                    value: `${newMember} (\`${newMember.user.tag}\`)`,
                    inline: false 
                },
                { 
                    name: '<:board:1521969761037062355> Kullanıcı ID', 
                    value: `\`${newMember.id}\``,
                    inline: true 
                },
                { 
                    name: '<:staff:1521966612226248734> İşlemi Yapan', 
                    value: executor,
                    inline: true 
                },
                { 
                    name: '<:questionmark:1521967179543875594> Sebep', 
                    value: reason,
                    inline: false 
                },
                { 
                    name: '<:timer:1521966586091667646> Zaman', 
                    value: `<t:${Math.floor(Date.now() / 1000)}:R>`,
                    inline: true 
                }
            )
            .setFooter({ 
                text: `Sunucu: ${newMember.guild.name} • Rol Log Sistemi`,
                iconURL: newMember.guild.iconURL() 
            })
            .setTimestamp();
        
        // Eklenecek roller varsa - TÜMÜNÜ GÖSTER
        if (addedRoles.size > 0) {
            // Tüm eklenen rolleri liste halinde göster
            const addedRolesList = Array.from(addedRoles.values());
            embed.addFields({
                name: `${EMOJIS.getEmoji('PLUS')} Eklenen Roller (${addedRoles.size})`,
                value: addedRolesList.map((role: any) => `${role} (\`${role.name}\`)`).join('\n'),
                inline: false
            });
        }
        
        // Kaldırılan roller varsa - TÜMÜNÜ GÖSTER
        if (removedRoles.size > 0) {
            // Tüm kaldırılan rolleri liste halinde göster
            const removedRolesList = Array.from(removedRoles.values());
            embed.addFields({
                name: `${EMOJIS.getEmoji('MINUS')} Kaldırılan Roller (${removedRoles.size})`,
                value: removedRolesList.map((role: any) => `${role} (\`${role.name}\`)`).join('\n'),
                inline: false
            });
        }
        
        // İşlem türü
        let actionType = '';
        if (addedRoles.size > 0 && removedRoles.size > 0) {
            actionType = 'Rol Güncelleme';
        } else if (addedRoles.size > 0) {
            actionType = 'Rol Ekleme';
        } else if (removedRoles.size > 0) {
            actionType = 'Rol Kaldırma';
        }
        
        embed.addFields({
            name: '<:board:1521969761037062355> İşlem Türü',
            value: actionType,
            inline: true
        });
        
        // Toplam rol sayısı
        const everyoneRole = newMember.guild.roles.everyone;
        const currentRoles = newMember.roles.cache;
        const memberRoles = currentRoles.filter((role: any) => role.id !== everyoneRole.id);
        embed.addFields({
            name: '<:toplam_rol:1522214370862694453> Toplam Rol Sayısı',
            value: `${memberRoles.size} rol`,
            inline: true
        });
        
        // Değişiklik özeti
        if (addedRoles.size > 0 || removedRoles.size > 0) {
            const changes = [];
            if (addedRoles.size > 0) changes.push(`**+${addedRoles.size}** rol eklendi`);
            if (removedRoles.size > 0) changes.push(`**-${removedRoles.size}** rol kaldırıldı`);
            
            embed.addFields({
                name: '<:board:1521969761037062355> Değişiklik Özeti',
                value: changes.join(', '),
                inline: true
            });
        }
        
        // Webhook Logger üzerinden gönder
        await webhookLogger.send(newMember.guild, logChannelId, 'rol', { embeds: [embed] });
        
        console.log(`✅ Rol değişikliği loglandı: ${newMember.user.tag} - ${newMember.guild.name}`);
        console.log(`   • Eklenen roller: ${addedRoles.size}`);
        console.log(`   • Kaldırılan roller: ${removedRoles.size}`);
        
    } catch (error: any) {
        console.error('Rol log işleme hatası:', error);
    }
}