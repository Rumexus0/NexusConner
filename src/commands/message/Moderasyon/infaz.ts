import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

function addExecution(userId: any, moderatorId: any, reason: any) {
    db.addExecution(userId, moderatorId, reason);
}

export = {
    name: 'infaz',
    description: 'Bir kullanıcıyı sunucudan kalıcı olarak uzaklaştırır ve banı bot harici açılamaz.',
    category: 'Moderasyon',
    aliases: ['forceban', 'yargı'],
    usage: `.infaz @kullanıcı/ID [sebep]`,
    cooldown: 0,

    async execute(message: any, args: any) {
        const client = message.client;
        try {
            // YÖNETİCİ KONTROLÜ
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
                return message.reply({ content: `${EMOJIS.ERROR} Bu komutu yalnızca **Yönetici** yetkisine sahip olanlar kullanabilir!` });
            }

            // KULLANICI KONTROLÜ
            const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]) || await message.guild.members.fetch(args[0]).catch(() => null) || args[0];
            
            if (!target) {
                return message.reply({ content: `${EMOJIS.ERROR} Lütfen infaz edilecek kullanıcıyı etiketleyin veya ID'sini girin.` });
            }

            const targetId = typeof target === 'string' ? target : target.id;
            const targetUser = typeof target === 'string' ? await client.users.fetch(targetId).catch(() => null) : target.user;

            if (!targetUser) {
                return message.reply({ content: `${EMOJIS.ERROR} Geçerli bir kullanıcı bulunamadı!` });
            }

            if (targetId === message.author.id) {
                return message.reply({ content: `${EMOJIS.ERROR} Kendinizi infaz edemezsiniz!` });
            }
            if (targetId === client.user.id) {
                return message.reply({ content: `${EMOJIS.ERROR} Botu infaz edemezsiniz!` });
            }

            // SEBEP
            const reason = args.slice(1).join(' ') || 'Belirtilmedi (İnfaz)';

            // İNFAZ EKLE
            addExecution(targetId, message.author.id, reason);

            // BANLA
            try {
                await message.guild.members.ban(targetId, { reason: `İnfaz: ${reason} - Yetkili: ${message.author.tag}` });
            } catch (err) {
                console.error('Ban hatası:', err);
                return message.reply({ content: `${EMOJIS.WARN} Kullanıcı veritabanına infazlı olarak eklendi fakat banlanırken bir hata oluştu (Yetkim yetmiyor olabilir).` });
            }

            // MESAJ GÖNDER
            const embed = new EmbedBuilder()
                .setColor(0x000000)
                .setTitle('⚖️ İNFAZ EDİLDİ')
                .setThumbnail(targetUser.displayAvatarURL ? targetUser.displayAvatarURL({ dynamic: true }) : null)
                .setDescription(`**${targetUser.tag || targetUser.username || targetId}** (\`${targetId}\`) sunucudan **kalıcı olarak** uzaklaştırıldı!\nBu kullanıcının banı bot harici kimse tarafından açılamaz.`)
                .addFields(
                    { name: `${EMOJIS.USER} İnfaz Eden`, value: `<@${message.author.id}>`, inline: true },
                    { name: `${EMOJIS.EDIT} Sebep`, value: reason, inline: true }
                )
                .setFooter({ text: 'Adalet sağlandı.' })
                .setTimestamp();

            message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('İnfaz komutu hatası:', error);
            message.reply({ content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu!` });
        }
    }
};
