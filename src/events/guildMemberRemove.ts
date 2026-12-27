import { Events, EmbedBuilder, AuditLogEvent } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');

export = {
    name: Events.GuildMemberRemove,

    async execute(member: any, client: any) {
        try {
            // Davet Takip İşlemi
            try {
                const inviteHandler = require('../handlers/inviteHandler');
                await inviteHandler.handleMemberRemove(member);
            } catch (e) {}

            const guild = member.guild;

            // KICK-LOG KONTROLÜ
            const kickLogData = db.getKickLogChannel(guild.id);
            if (kickLogData) {
                const kickLogChannelId = kickLogData.log_channel_id;
                try {
                    if (guild.members.me && guild.members.me.permissions && guild.members.me.permissions.has('ViewAuditLog')) {
                        const fetchedLogs = await guild.fetchAuditLogs({
                            limit: 1,
                            type: AuditLogEvent.MemberKick,
                        });
                        const kickLogEntry = fetchedLogs.entries.first();
                        
                        if (kickLogEntry) {
                            const { executor, target, reason, createdAt } = kickLogEntry;
                            
                            // Son 10 saniye içinde ve bu üyeye yönelik bir kick kaydı mı?
                            const timeDifference = Date.now() - createdAt.getTime();
                            if (target.id === member.id && timeDifference < 10000) {
                                const kickReason = reason || 'Belirtilmedi';
                                
                                const kickEmbed = new EmbedBuilder()
                                    .setColor(0xE67E22) // Şık Turuncu/Kahve
                                    .setTitle('👢 Üye Sunucudan Atıldı! (Kick)')
                                    .setDescription([
                                        `<:member:1521966645734543570> **Atılan Üye:** ${member} (\`${member.user.tag}\` / \`${member.id}\`)`,
                                        `<:staff:1521966612226248734> **Atan Yetkili:** ${executor} (\`${executor.tag}\` / \`${executor.id}\`)`,
                                        `<:questionmark:1521967179543875594> **Atılma Sebebi:** \`${kickReason}\``,
                                        `<:timer:1521966586091667646> **Zaman:** <t:${Math.floor(Date.now() / 1000)}:F> (<t:${Math.floor(Date.now() / 1000)}:R>)`
                                    ].join('\n'))
                                    .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                                    .setTimestamp()
                                    .setFooter({ 
                                        text: `${guild.name} • Kick Logu`,
                                        iconURL: guild.iconURL() 
                                    });

                                await webhookLogger.send(guild, kickLogChannelId, 'kick', { embeds: [kickEmbed] });
                            }
                        }
                    }
                } catch (auditError) {}
            }
            
            // Üye log kanalını veritabanından al
            const logData = db.getUyeLogChannel(guild.id);
            if (!logData) return; // Log kanalı ayarlanmamış

            const logChannelId = logData.log_channel_id;

            // Katılım tarihini ve kalma süresini hesapla
            const joinedTimestamp = member.joinedTimestamp;
            let stayTimeText = 'Bilinmiyor';
            if (joinedTimestamp) {
                const stayMs = Date.now() - joinedTimestamp;
                const stayDays = Math.floor(stayMs / (1000 * 60 * 60 * 24));
                const stayHours = Math.floor((stayMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                
                if (stayDays > 0) {
                    stayTimeText = `${stayDays} gün ${stayHours} saat`;
                } else {
                    stayTimeText = `${stayHours} saat`;
                }
            }

            // Sahip olduğu roller
            const rolesList = member.roles.cache
                .filter((role: any) => role.name !== '@everyone')
                .map((role: any) => `${role}`)
                .join(', ') || 'Yok';

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C) // Kırmızı
                .setTitle('📤 Üye Sunucudan Ayrıldı!')
                .setDescription(`**${member.user.tag}** (\`${member.id}\`) sunucudan ayrıldı.`)
                .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                    { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                    { name: '<:date:1521967740913713282> Sunucuya Katılma', value: joinedTimestamp ? `<t:${Math.floor(joinedTimestamp / 1000)}:F>\n(<t:${Math.floor(joinedTimestamp / 1000)}:R>)` : 'Bilinmiyor', inline: false },
                    { name: '<:timer:1521966586091667646> Kalma Süresi', value: stayTimeText, inline: true },
                    { name: '<:toplam_rol:1522214370862694453> Sunucu Üye Sayısı', value: `**${guild.memberCount}** üye`, inline: true },
                    { name: '<:board:1521969761037062355> Sahip Olduğu Roller', value: rolesList, inline: false }
                )
                .setTimestamp()
                .setFooter({ 
                    text: `Sunucu: ${guild.name} • Üye Çıkış Logu`,
                    iconURL: guild.iconURL() 
                });

            await webhookLogger.send(guild, logChannelId, 'uye', { embeds: [embed] });


        } catch (error) {
            console.error('Üye çıkış logu işleme hatası:', error);
        }
    }
};
