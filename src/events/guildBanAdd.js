const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../handlers/databaseHandler');
const webhookLogger = require('../utils/webhookLogger');

module.exports = {
    name: Events.GuildBanAdd,

    async execute(ban) {
        try {
            const guild = ban.guild;
            if (!guild) return;

            // Ban log kanalı ayarlı mı?
            const logData = db.getBanLogChannel(guild.id);
            if (!logData) return;

            const logChannelId = logData.log_channel_id;

            // Denetim kaydından işlemi yapanı bulmaya çalış
            let executorName = 'Bilinmiyor';
            let banReason = ban.reason || 'Belirtilmedi';
            let executorUser = null;
            
            try {
                if (guild.members.me && guild.members.me.permissions && guild.members.me.permissions.has('ViewAuditLog')) {
                    const fetchedLogs = await guild.fetchAuditLogs({
                        limit: 1,
                        type: AuditLogEvent.MemberBanAdd,
                    });
                    const banLogEntry = fetchedLogs.entries.first();
                    
                    if (banLogEntry && banLogEntry.target.id === ban.user.id) {
                        executorName = `${banLogEntry.executor.tag} (\`${banLogEntry.executor.id}\`)`;
                        executorUser = banLogEntry.executor;
                        if (banLogEntry.reason) banReason = banLogEntry.reason;
                    }
                }
            } catch (auditError) {
                // Hata yoksay
            }

            const embed = new EmbedBuilder()
                .setColor(0xC0392B) // Koyu Kırmızı
                .setTitle('🔨 Üye Sunucudan Yasaklandı! (Ban)')
                .setDescription([
                    `<:member:1521966645734543570> **Yasaklanan Üye:** ${ban.user} (\`${ban.user.tag}\` / \`${ban.user.id}\`)`,
                    `<:staff:1521966612226248734> **Yasaklayan Yetkili:** ${executorName}`,
                    `<:questionmark:1521967179543875594> **Yasaklama Sebebi:** \`${banReason}\``,
                    `<:timer:1521966586091667646> **Zaman:** <t:${Math.floor(Date.now() / 1000)}:F> (<t:${Math.floor(Date.now() / 1000)}:R>)`
                ].join('\n'))
                .setThumbnail(ban.user.displayAvatarURL({ dynamic: true, size: 256 }))
                .setTimestamp()
                .setFooter({ text: `${guild.name} • Ban Logu`, iconURL: guild.iconURL() });

            await webhookLogger.send(guild, logChannelId, 'ban', { embeds: [embed] });

        } catch (error) {
            console.error('Yasaklama logu işleme hatası:', error);
        }
    }
};
