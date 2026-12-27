import { Events, EmbedBuilder, AuditLogEvent } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');

export = {
    name: Events.ChannelDelete,

    async execute(channel: any) {
        try {
            const guild = channel.guild;
            if (!guild) return;

            // Ticket panelleri ve silinen ticket kanalları veritabanı temizliği
            try {
                const ticketHandler = require('../handlers/ticketHandler');
                if (ticketHandler && ticketHandler.db) {
                    ticketHandler.db.prepare('DELETE FROM ticket_panels WHERE channel_id = ?').run(channel.id);
                    ticketHandler.db.prepare("UPDATE tickets SET status = 'closed', close_reason = 'Kanal silindi' WHERE channel_id = ? AND status = 'open'").run(channel.id);
                }
            } catch (e) {}

            // Kanal log kanalı veritabanından al
            const logData = db.getKanalLogChannel(guild.id);
            if (!logData) return;

            const logChannelId = logData.log_channel_id;

            // Eğer silinen kanal log kanalının kendisiyse sonsuz döngüyü/hatayı önle
            if (channel.id === logChannelId) return;

            // Denetim kaydından işlemi yapanı bulmaya çalış
            let executorName = 'Bilinmiyor';
            let executorUser = null;
            try {
                if (guild.members.me && guild.members.me.permissions && guild.members.me.permissions.has('ViewAuditLog')) {
                    const fetchedLogs = await guild.fetchAuditLogs({
                        limit: 1,
                        type: AuditLogEvent.ChannelDelete,
                    });
                    const firstEntry = fetchedLogs.entries.first();
                    if (firstEntry && firstEntry.target.id === channel.id) {
                        executorName = `${firstEntry.executor.tag} (\`${firstEntry.executor.id}\`)`;
                        executorUser = firstEntry.executor;
                    }
                }
            } catch (auditError) {
                // Hata yoksay
            }

            // Kanal tipi çevirisi
            const channelTypeNames: Record<number, string> = {
                0: 'Text (Yazı Kanalı)',
                2: 'Voice (Ses Kanalı)',
                4: 'Category (Kategori)',
                5: 'Announcement (Duyuru Kanalı)',
                13: 'Stage (Kürsü Kanalı)',
                15: 'Forum (Forum Kanalı)'
            };
            const typeText = channelTypeNames[channel.type] || `Bilinmeyen (${channel.type})`;

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C) // Kırmızı
                .setTitle('🗑️ Kanal Silindi!')
                .addFields(
                    { name: '<:metin_kanallari:1522213242338934916> Kanal Adı', value: `\`#${channel.name}\``, inline: true },
                    { name: '<:board:1521969761037062355> Kanal ID', value: `\`${channel.id}\``, inline: true },
                    { name: '<:kategoriler:1522213364552564856> Kanal Tipi', value: typeText, inline: true },
                    { name: '<:staff:1521966612226248734> Silen Yetkili', value: executorName, inline: false }
                )
                .setTimestamp()
                .setFooter({ text: `${guild.name} • Kanal Logu`, iconURL: guild.iconURL() });
                
            if (executorUser) {
                embed.setThumbnail(executorUser.displayAvatarURL({ dynamic: true, size: 256 }));
            }

            await webhookLogger.send(guild, logChannelId, 'kanal', { embeds: [embed] });

        } catch (error) {
            console.error('Kanal silme logu hatası:', error);
        }
    }
};
