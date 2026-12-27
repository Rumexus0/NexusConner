import { PermissionsBitField, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'uyari-log-kapat',
    description: 'Reklam ve spam koruma sistemini devre dışı bırakır',
    category: 'Moderasyon',
    aliases: ['uyarilogkapat', 'uyari-kapat'],
    usage: `.uyari-log-kapat`,
    cooldown: 5,

    async execute(message: any, args: any) {
        try {
            if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                const e = new EmbedBuilder().setColor(0xFF0000).setTitle('❌ Yetki Hatası')
                    .setDescription('Bu komutu kullanmak için **Yönetici** iznine sahip olmalısın!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() }).setTimestamp();
                return message.reply({ embeds: [e], allowedMentions: { repliedUser: false } })
                    .then((msg: any) => setTimeout(() => msg.delete().catch(() => {}), 5000));
            }

            const currentLog = db.getUyariLogChannel(message.guild.id);

            if (!currentLog) {
                const e = new EmbedBuilder().setColor(0xFFA500).setTitle('ℹ️ Bilgi')
                    .setDescription('Zaten ayarlı bir uyarı log kanalı yok.')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() }).setTimestamp();
                return message.reply({ embeds: [e], allowedMentions: { repliedUser: false } })
                    .then((msg: any) => setTimeout(() => msg.delete().catch(() => {}), 5000));
            }

            if (!currentLog.enabled) {
                const e = new EmbedBuilder().setColor(0xFFA500).setTitle('ℹ️ Bilgi')
                    .setDescription('Uyarı log sistemi zaten **devre dışı** durumda!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() }).setTimestamp();
                return message.reply({ embeds: [e], allowedMentions: { repliedUser: false } })
                    .then((msg: any) => setTimeout(() => msg.delete().catch(() => {}), 5000));
            }

            db.setUyariLogEnabled(message.guild.id, false);
            const logChannel = message.guild.channels.cache.get(currentLog.log_channel_id);

            const successEmbed = new EmbedBuilder()
                .setColor(0xE74C3C)
                .setTitle('🔴 Uyarı Log Sistemi Devre Dışı Bırakıldı!')
                .setDescription('Reklam ve spam koruma sistemi devre dışı bırakıldı.')
                .addFields(
                    { name: '📢 Log Kanalı', value: logChannel ? `${logChannel}` : `\`${currentLog.log_channel_id}\``, inline: true },
                    { name: `${EMOJIS.CHART} Durum`, value: `${EMOJIS.DOT_RED} Devre Dışı`, inline: true },
                    { name: `${EMOJIS.WARN} Uyarı`, value: 'Koruma sistemi kapatıldı. Reklam ve spam mesajları artık tespit edilmeyecek.', inline: false }
                )
                .setFooter({ text: `${message.guild.name} • ${message.author.tag} tarafından kapatıldı`, iconURL: message.guild.iconURL() })
                .setTimestamp();

            const reply = await message.reply({ embeds: [successEmbed], allowedMentions: { repliedUser: false } });

            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor(0xE74C3C).setTitle('🔴 Koruma Sistemi Devre Dışı')
                    .setDescription(`Reklam ve spam koruma sistemi **${message.author.tag}** tarafından devre dışı bırakıldı.`)
                    .addFields({ name: `${EMOJIS.CLOCK} Zaman`, value: `<t:${Math.floor(Date.now() / 1000)}:F>` })
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() }).setTimestamp();
                await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
            }

            setTimeout(() => { reply.delete().catch(() => {}); message.delete().catch(() => {}); }, 10000);

        } catch (error) {
            console.error('Uyarı-log-kapat komutu hatası:', error);
            const e = new EmbedBuilder().setColor(0xFF0000).setTitle('❌ Hata')
                .setDescription('Sistem kapatılırken bir hata oluştu.').setTimestamp();
            const msg = await message.reply({ embeds: [e], allowedMentions: { repliedUser: false } });
            setTimeout(() => { msg.delete().catch(() => {}); message.delete().catch(() => {}); }, 10000);
        }
    }
};
