const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'jail-bilgi',
    description: 'Bir kullanıcının jail (hapis) geçmişini gösterir',
    usage: `.jail-bilgi <kullanıcı-id>`,
    category: 'moderasyon',
    
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısın!`);
        }

        const logId = args[0];
        if (!logId || isNaN(logId)) {
            return message.reply(`${EMOJIS.ERROR} Lütfen bir Ceza ID si belirtin. Örnek: \`.jail-bilgi 1\``);
        }

        try {
            const log = db.db.prepare(`
                SELECT * FROM jail_logs 
                WHERE guild_id = ? AND id = ?
            `).get(message.guild.id, logId);

            if (!log) {
                return message.reply(`${EMOJIS.INFO} \`#${logId}\` ID'li ceza kaydı bulunmamaktadır.`);
            }

            const date = new Date(log.created_at).toLocaleString('tr-TR');

            const embed = new EmbedBuilder()
                .setColor(0x99AAB5)
                .setTitle(`🔒 Jail Ceza Detayı: #${log.id}`)
                .addFields(
                    { name: `${EMOJIS.USER} Cezalandırılan`, value: `${log.user_tag} (\`${log.user_id}\`)`, inline: false },
                    { name: '👮 Yetkili', value: `${log.moderator_tag} (\`${log.moderator_id}\`)`, inline: false },
                    { name: `${EMOJIS.CLOCK} Süre`, value: log.duration, inline: false },
                    { name: `${EMOJIS.EDIT} Sebep`, value: log.reason, inline: false },
                    { name: `${EMOJIS.CALENDAR} Tarih`, value: date, inline: false }
                )
                .setTimestamp(new Date(log.created_at));

            return message.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Jail bilgi hatası:', error);
            return message.reply(`${EMOJIS.ERROR} Kayıtlar getirilirken bir hata oluştu.`);
        }
    }
};
