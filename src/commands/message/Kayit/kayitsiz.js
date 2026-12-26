const { EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'kayıtsız',
    description: 'Kullanıcının kaydını siler ve kayıtsız rolüne geri atar.',
    aliases: ['kayitsiz', 'unregister', 'ky'],
    category: 'Moderation',

    async execute(message, args) {
        const guildId = message.guild.id;
        const ayar = db.getKayitAyar(guildId);

        if (!ayar) {
            return message.reply(`${EMOJIS.ERROR} Kayıt sistemi henüz ayarlanmamış!`);
        }

        // Yetkili kontrolü
        if (ayar.kayit_yetkili_rol) {
            if (!message.member.roles.cache.has(ayar.kayit_yetkili_rol) && !message.member.permissions.has('Administrator')) {
                return message.reply(`${EMOJIS.ERROR} Bu komutu kullanma yetkiniz yok!`);
            }
        } else {
            if (!message.member.permissions.has('ManageRoles')) {
                return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için \`Rolleri Yönet\` yetkisine ihtiyacın var!`);
            }
        }

        const targetUser = message.mentions.members.first();
        if (!targetUser) {
            return message.reply(`${EMOJIS.ERROR} Kayıtsıza atılacak kullanıcıyı etiketlemelisin!\n**Kullanım:** \`${message.prefix || '.'}kayıtsız @kullanıcı\``);
        }

        try {
            await targetUser.setNickname(null).catch(() => {});

            // Kayıtlı rolünü kaldır
            if (ayar.kayitli_rol && targetUser.roles.cache.has(ayar.kayitli_rol)) {
                await targetUser.roles.remove(ayar.kayitli_rol).catch(() => {});
            }

            // Kayıtsız rolü ekle
            if (ayar.kayitsiz_rol) {
                await targetUser.roles.add(ayar.kayitsiz_rol).catch(() => {});
            }
        } catch (e) {
            return message.reply(`${EMOJIS.ERROR} Rol/isim değiştirme sırasında bir hata oluştu!`);
        }

        const embed = new EmbedBuilder()
            .setColor(0xE74C3C)
            .setDescription(`${EMOJIS.SUCCESS} ${targetUser} kullanıcısının kaydı silindi ve kayıtsız rolüne atıldı.`)
            .setFooter({ text: `Yetkili: ${message.author.tag}`, iconURL: message.author.displayAvatarURL() })
            .setTimestamp();

        message.channel.send({ embeds: [embed] });

        // Log kanalına gönder
        if (ayar.log_kanal) {
            const logChannel = message.guild.channels.cache.get(ayar.log_kanal);
            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor(0xE74C3C)
                    .setTitle('📋 Kayıt Silme Logu')
                    .addFields(
                        { name: `${EMOJIS.USER} Üye`, value: `${targetUser} (${targetUser.id})`, inline: true },
                        { name: `${EMOJIS.SHIELD} Yetkili`, value: `${message.author} (${message.author.id})`, inline: true },
                    )
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                logChannel.send({ embeds: [logEmbed] }).catch(() => {});
            }
        }
    }
};
