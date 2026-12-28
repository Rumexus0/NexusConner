import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

function getExecution(userId: any) {
    return db.getExecution(userId);
}

function removeExecution(userId: any) {
    db.removeExecution(userId);
}

export = {
    name: 'infaz-kaldır',
    description: 'İnfaz edilmiş bir kullanıcının infaz durumunu kaldırır.',
    category: 'Moderasyon',
    aliases: ['infazkaldır', 'infazaffı', 'unforceban'],
    usage: `.infaz-kaldır ID`,
    cooldown: 0,

    async execute(message: any, args: any) {
        const client = message.client;
        try {
            // YÖNETİCİ KONTROLÜ
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
                return message.reply({ content: `${EMOJIS.ERROR} Bu komutu yalnızca **Yönetici** yetkisine sahip olanlar kullanabilir!` });
            }

            const targetId = args[0];

            if (!targetId) {
                return message.reply({
                    content: `${EMOJIS.ERROR} Lütfen infazı kaldırılacak kişinin ID'sini girin.`
                });
            }

            // İNFAZ KONTROLÜ
            const execution = getExecution(targetId);

            if (!execution) {
                return message.reply({ content: `${EMOJIS.ERROR} Bu kullanıcının aktif bir infazı bulunmuyor.` });
            }

            // İNFAZI KALDIR
            removeExecution(targetId);

            // BANINI AÇ
            await message.guild.members.unban(targetId, `İnfaz Kaldırıldı - Yetkili: ${message.author.tag}`).catch(() => { });

            // MESAJ GÖNDER
            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle(`${EMOJIS.SUCCESS} ${EMOJIS.UNLOCK} İNFAZ KALDIRILDI`)
                .setDescription(`\`${targetId}\` ID'li kullanıcının infaz durumu başarıyla kaldırıldı ve banı açıldı.`)
                .addFields(
                    { name: `${EMOJIS.USER} İşlemi Yapan`, value: `<@${message.author.id}>`, inline: true }
                )
                .setTimestamp();

            message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('İnfaz kaldır komutu hatası:', error);
            message.reply({ content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu!` });
        }
    }
};
