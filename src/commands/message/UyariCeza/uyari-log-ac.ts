import { PermissionsBitField, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'uyari-log-ac',
    description: 'Reklam ve spam koruma sistemini aktifleştirir',
    category: 'Moderasyon',
    aliases: ['uyarilogac', 'uyari-ac'],
    usage: `.uyari-log-ac`,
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
                const e = new EmbedBuilder().setColor(0xFF0000).setTitle('❌ Kanal Ayarlanmamış')
                    .setDescription('Önce bir uyarı log kanalı ayarlamalısınız!')
                    .addFields({ name: `${EMOJIS.SETTINGS} Nasıl Ayarlanır?`, value: `\`\`\`${message.prefix || '.'}uyari-log-ayarla #kanal\`\`\`` })
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() }).setTimestamp();
                return message.reply({ embeds: [e], allowedMentions: { repliedUser: false } })
                    .then((msg: any) => setTimeout(() => msg.delete().catch(() => {}), 10000));
            }

            if (currentLog.enabled) {
                const e = new EmbedBuilder().setColor(0xFFA500).setTitle('ℹ️ Bilgi')
                    .setDescription('Uyarı log sistemi zaten **aktif** durumda!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() }).setTimestamp();
                return message.reply({ embeds: [e], allowedMentions: { repliedUser: false } })
                    .then((msg: any) => setTimeout(() => msg.delete().catch(() => {}), 5000));
            }

            db.setUyariLogEnabled(message.guild.id, true);
            const logChannel = message.guild.channels.cache.get(currentLog.log_channel_id);

            const successEmbed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('🛡️ Uyarı Log Sistemi Aktifleştirildi!')
                .setDescription('Reklam ve spam koruma sistemi başarıyla aktifleştirildi.')
                .addFields(
                    { name: '📢 Log Kanalı', value: logChannel ? `${logChannel}` : `\`${currentLog.log_channel_id}\``, inline: true },
                    { name: `${EMOJIS.CHART} Durum`, value: `${EMOJIS.DOT_GREEN} Aktif`, inline: true },
                    { name: `${EMOJIS.SHIELD} Koruma Detayları`, value: [
                        '• Discord davet linkleri tespit edilecek',
                        '• Harici URL/reklam linkleri tespit edilecek',
                        '• Spam mesajlar tespit edilecek',
                        '• **5 uyarı** sonrası otomatik **timeout** atılacak'
                    ].join('\n'), inline: false }
                )
                .setFooter({ text: `${message.guild.name} • ${message.author.tag} tarafından aktifleştirildi`, iconURL: message.guild.iconURL() })
                .setTimestamp();

            const reply = await message.reply({ embeds: [successEmbed], allowedMentions: { repliedUser: false } });

            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor(0x2ECC71).setTitle('🟢 Koruma Sistemi Aktifleştirildi')
                    .setDescription(`Reklam ve spam koruma sistemi **${message.author.tag}** tarafından aktifleştirildi.`)
                    .addFields({ name: `${EMOJIS.CLOCK} Zaman`, value: `<t:${Math.floor(Date.now() / 1000)}:F>` })
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() }).setTimestamp();
                await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
            }

            setTimeout(() => { reply.delete().catch(() => {}); message.delete().catch(() => {}); }, 10000);

        } catch (error) {
            console.error('Uyarı-log-aç komutu hatası:', error);
            const e = new EmbedBuilder().setColor(0xFF0000).setTitle('❌ Hata')
                .setDescription('Sistem aktifleştirilirken bir hata oluştu.').setTimestamp();
            const msg = await message.reply({ embeds: [e], allowedMentions: { repliedUser: false } });
            setTimeout(() => { msg.delete().catch(() => {}); message.delete().catch(() => {}); }, 10000);
        }
    }
};
