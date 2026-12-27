import { Events, EmbedBuilder, AuditLogEvent } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');

export = {
    name: Events.ChannelUpdate,

    async execute(oldChannel: any, newChannel: any) {
        try {
            const guild = newChannel.guild;
            if (!guild) return;

            // Kanal log kanalı veritabanından al
            const logData = db.getKanalLogChannel(guild.id);
            if (!logData) return;

            const logChannelId = logData.log_channel_id;

            const changes = [];

            // 1. İsim Değişikliği
            if (oldChannel.name !== newChannel.name) {
                changes.push(`**İsim:** \`${oldChannel.name}\` ➔ \`${newChannel.name}\``);
            }

            // 2. Açıklama (Topic) Değişikliği
            if (oldChannel.topic !== newChannel.topic) {
                changes.push(`**Açıklama:** Değiştirildi.`);
            }

            // 3. İzin Değişikliği Kontrolü
            let permissionsChanged = false;
            const oldOverwrites = oldChannel.permissionOverwrites.cache;
            const newOverwrites = newChannel.permissionOverwrites.cache;

            if (oldOverwrites.size !== newOverwrites.size) {
                permissionsChanged = true;
            } else {
                for (const [id, oldOverwrite] of oldOverwrites) {
                    const newOverwrite = newOverwrites.get(id);
                    if (!newOverwrite || 
                        oldOverwrite.allow.bitfield !== newOverwrite.allow.bitfield || 
                        oldOverwrite.deny.bitfield !== newOverwrite.deny.bitfield) {
                        permissionsChanged = true;
                        break;
                    }
                }
            }

            if (permissionsChanged) {
                changes.push(`**İzinler:** Kanal izinlerinde değişiklik yapıldı.`);
            }

            // Eğer önemli bir değişiklik yoksa log atma (örn. sıralama değişimi vs)
            if (changes.length === 0) return;

            // Denetim kaydından işlemi yapanı bulmak için kısa bir süre bekle
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            let executorName = 'Bilinmiyor';
            let executorUser = null;

            try {
                if (guild.members.me && guild.members.me.permissions && guild.members.me.permissions.has('ViewAuditLog')) {
                    const fetchedLogs = await guild.fetchAuditLogs({ limit: 10 });
                    
                    // Hem kanal güncelleme hem de izin güncelleme loglarını kontrol et
                    const entry = fetchedLogs.entries.find((e: any) => 
                        e.target && e.target.id === newChannel.id && 
                        (e.action === AuditLogEvent.ChannelUpdate || e.action === AuditLogEvent.ChannelOverwriteUpdate) &&
                        Date.now() - e.createdTimestamp < 15000
                    );

                    if (entry && entry.executor) {
                        executorName = `<@${entry.executor.id}> (\`${entry.executor.id}\`)`;
                        executorUser = entry.executor;
                    }
                }
            } catch (auditError) {}

            // Sadeleştirilmiş Log Mesajı
            const logEmbed = new EmbedBuilder()
                .setColor(0x3498DB) // Mavi
                .setTitle('📝 Kanal Güncellendi')
                .addFields(
                    { name: '<:metin_kanallari:1522213242338934916> Kanal', value: `${newChannel} (\`#${newChannel.name}\`)`, inline: true },
                    { name: '<:staff:1521966612226248734> Yetkili', value: executorName, inline: true },
                    { name: '<:board:1521969761037062355> Değişiklikler', value: changes.join('\n'), inline: false }
                )
                .setTimestamp()
                .setFooter({ text: `${guild.name} • Kanal Logu`, iconURL: guild.iconURL() });
                
            if (executorUser) {
                logEmbed.setThumbnail(executorUser.displayAvatarURL({ dynamic: true, size: 256 }));
            }

            await webhookLogger.send(guild, logChannelId, 'kanal', { embeds: [logEmbed] });

        } catch (error) {
            console.error('Kanal güncelleme logu hatası:', error);
        }
    }
};
