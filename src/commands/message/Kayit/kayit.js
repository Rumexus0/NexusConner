const { EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'kayıt',
    description: 'Kullanıcıyı sunucuya kayıt eder.',
    aliases: ['kayit', 'k', 'register'],
    category: 'Moderation',

    async execute(message, args) {
        const guildId = message.guild.id;
        const ayar = db.getKayitAyar(guildId);

        if (!ayar || !ayar.kayitli_rol) {
            return message.reply(`${EMOJIS.ERROR} Kayıt sistemi henüz ayarlanmamış! Bir yönetici \`/kayit-ayarla\` komutunu kullanmalı.`);
        }

        // Kayıt kanalı kontrolü
        if (ayar.kayit_kanal && message.channel.id !== ayar.kayit_kanal) {
            return message.reply(`${EMOJIS.ERROR} Kayıt komutu sadece <#${ayar.kayit_kanal}> kanalında kullanılabilir!`);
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

        // Kullanım: .kayıt @kullanıcı İsim
        const targetUser = message.mentions.members.first();
        if (!targetUser) {
            return message.reply(`${EMOJIS.ERROR} Kayıt edilecek kullanıcıyı etiketlemelisin!\n**Kullanım:** \`${message.prefix || '.'}kayıt @kullanıcı İsim\``);
        }

        // İsim argümanları
        const filteredArgs = args.filter(a => !a.startsWith('<@'));

        if (filteredArgs.length < 1) {
            return message.reply(`${EMOJIS.ERROR} İsim belirtmelisin!\n**Kullanım:** \`${message.prefix || '.'}kayıt @kullanıcı İsim\`\n**Örnek:** \`${message.prefix || '.'}kayıt @kullanıcı Ahmet\``);
        }

        const isim = filteredArgs.join(' ');

        if (!isim || isim.trim() === '') {
            return message.reply(`${EMOJIS.ERROR} İsim belirtmelisin!\n**Kullanım:** \`${message.prefix || '.'}kayıt @kullanıcı İsim\`\n**Örnek:** \`${message.prefix || '.'}kayıt @kullanıcı Ahmet\``);
        }

        // İsim tagı oluştur
        let yeniIsim = isim;
        if (ayar.isim_tagi) {
            yeniIsim = `${ayar.isim_tagi} ${isim}`;
        }

        // 32 karakter sınırı
        if (yeniIsim.length > 32) {
            yeniIsim = yeniIsim.substring(0, 32);
        }

        // Rolleri ve ismi değiştir
        try {
            // İsim değiştir
            await targetUser.setNickname(yeniIsim).catch(() => {});

            // Kayıtsız rolü kaldır
            if (ayar.kayitsiz_rol && targetUser.roles.cache.has(ayar.kayitsiz_rol)) {
                await targetUser.roles.remove(ayar.kayitsiz_rol).catch(() => {});
            }

            // Kayıtlı rolü ekle
            await targetUser.roles.add(ayar.kayitli_rol).catch(() => {});

        } catch (e) {
            return message.reply(`${EMOJIS.ERROR} Rol/isim değiştirme sırasında bir hata oluştu. Botun yeterli yetkiye sahip olduğundan emin ol!`);
        }

        // Kayıt logunu veritabanına ekle
        const yetkiliId = message.author.id;
        db.addKayitLog(guildId, targetUser.id, yetkiliId, isim, '', '');

        // Kayıt sayısı
        const kayitSayisi = db.getKayitCount(guildId, yetkiliId);

        // Başarılı mesajı
        const successEmbed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('✅ Kayıt Başarılı')
            .setThumbnail(targetUser.user.displayAvatarURL({ size: 256 }))
            .addFields(
                { name: `${EMOJIS.USER} Üye`, value: `${targetUser}`, inline: true },
                { name: `${EMOJIS.EDIT} İsim`, value: yeniIsim, inline: true },
            )
            .setFooter({ text: `Yetkili: ${message.author.tag} • ${kayitSayisi}. kayıt`, iconURL: message.author.displayAvatarURL() })
            .setTimestamp();

        await message.channel.send({ embeds: [successEmbed] });


        // Log kanalına gönder
        if (ayar.log_kanal) {
            const logChannel = message.guild.channels.cache.get(ayar.log_kanal);
            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor(0x2F3136)
                    .setTitle('📋 Kayıt Logu')
                    .addFields(
                        { name: `${EMOJIS.USER} Üye`, value: `${targetUser} (${targetUser.id})`, inline: false },
                        { name: `${EMOJIS.EDIT} İsim`, value: yeniIsim, inline: true },
                        { name: `${EMOJIS.SHIELD} Yetkili`, value: `${message.author} (${message.author.id})`, inline: false },
                        { name: `${EMOJIS.CHART} Toplam Kayıt`, value: `${kayitSayisi}`, inline: true },
                    )
                    .setThumbnail(targetUser.user.displayAvatarURL({ size: 256 }))
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                logChannel.send({ embeds: [logEmbed] }).catch(() => {});
            }
        }
    }
};
