import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'ban-bilgi',
    description: 'Bir kullanıcının ban geçmişini gösterir',
    usage: `.ban-bilgi <kullanıcı-id>`,
    category: 'moderasyon',
    
    async execute(message: any, args: any) {
        if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Üyeleri Yasakla** yetkisine sahip olmalısın!`);
        }

        let targetId;
        if (message.mentions.users.size > 0) {
            targetId = message.mentions.users.first().id;
        } else {
            targetId = args[0];
        }

        if (!targetId) {
            return message.reply(`${EMOJIS.ERROR} Lütfen bir kullanıcı belirtin. Örnek: \`.ban-bilgi @Üye\` veya \`.ban-bilgi <ID>\``);
        }

        try {
            const logs = db.db.prepare(`
                SELECT * FROM ban_logs 
                WHERE guild_id = ? AND user_id = ?
                ORDER BY created_at DESC
                LIMIT 5
            `).all(message.guild.id, targetId);

            if (!logs || logs.length === 0) {
                return message.reply(`${EMOJIS.INFO} \`${targetId}\` ID'li kullanıcı için ceza kaydı bulunmamaktadır.`);
            }

            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle(`🚫 Ban Geçmişi: ${logs[0].user_tag}`)
                .setDescription(`Kullanıcının son **${logs.length}** ban kaydı listeleniyor:`);

            logs.forEach((log: any, index: any) => {
                const date = new Date(log.created_at).toLocaleString('tr-TR');
                embed.addFields(
                    { name: `Ceza #${log.id}`, value: `**👮 Yetkili:** ${log.moderator_tag} (\`${log.moderator_id}\`)\n**${EMOJIS.EDIT} Sebep:** ${log.reason}\n**${EMOJIS.CALENDAR} Tarih:** ${date}`, inline: false }
                );
            });

            return message.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Ban bilgi hatası:', error);
            return message.reply(`${EMOJIS.ERROR} Kayıtlar getirilirken bir hata oluştu.`);
        }
    }
};
