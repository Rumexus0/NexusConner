import { Events, EmbedBuilder, AuditLogEvent } from 'discord.js';
import fs = require('fs');
import path = require('path');
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');

function getExecution(userId: any) {
    return db.getExecution(userId);
}

export = {
    name: Events.GuildBanRemove,
    async execute(ban: any, client: any) {
        try {
            if (!ban.guild || !ban.user) return;

            // KULLANICININ İNFAZI VAR MI KONTROL ET
            const execution = getExecution(ban.user.id);

            // EĞER İNFAZLIYSA GERİ BANLA
            if (execution) {
                await ban.guild.members.ban(ban.user.id, { reason: 'İnfazlı Kullanıcı: Ban açılamaz!' }).catch(() => {});
                return;
            }

            // BAN REGISTRY UPDATE (DB status -> unbanned)
            try {
                db.markBanLogUnbanned(ban.guild.id, ban.user.id);
            } catch (err) {}

            // BAN KALDIRMA LOGU
            const logData = db.getBanLogChannel(ban.guild.id);
            if (logData) {
                const logChannelId = logData.log_channel_id;

                let executorName = 'Bilinmiyor';
                try {
                    if (ban.guild.members.me && ban.guild.members.me.permissions && ban.guild.members.me.permissions.has('ViewAuditLog')) {
                        const fetchedLogs = await ban.guild.fetchAuditLogs({
                            limit: 1,
                            type: AuditLogEvent.MemberBanRemove,
                        });
                        const banLogEntry = fetchedLogs.entries.first();
                        
                        if (banLogEntry && banLogEntry.target.id === ban.user.id) {
                            executorName = `${banLogEntry.executor.tag} (\`${banLogEntry.executor.id}\`)`;
                        }
                    }
                } catch (auditError) {
                    // Hata yoksay
                }

                const embed = new EmbedBuilder()
                    .setColor(0x2ECC71) // Yeşil
                    .setTitle('🔓 Üyenin Yasaklaması Kaldırıldı! (Unban)')
                    .setDescription([
                        `<:member:1521966645734543570> **Yasağı Kaldırılan Üye:** ${ban.user} (\`${ban.user.tag}\` / \`${ban.user.id}\`)`,
                        `<:staff:1521966612226248734> **Yasağı Kaldıran Yetkili:** ${executorName}`,
                        `<:timer:1521966586091667646> **Zaman:** <t:${Math.floor(Date.now() / 1000)}:F> (<t:${Math.floor(Date.now() / 1000)}:R>)`
                    ].join('\n'))
                    .setThumbnail(ban.user.displayAvatarURL({ dynamic: true, size: 256 }))
                    .setTimestamp()
                    .setFooter({ text: `${ban.guild.name} • Ban Logu`, iconURL: ban.guild.iconURL() });

                await webhookLogger.send(ban.guild, logChannelId, 'ban', { embeds: [embed] });
            }

        } catch (error) {
            console.error('guildBanRemove (infaz/log) event hatası:', error);
        }
    }
};
