import { PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'lock',
    description: 'Kanalı kilitler',
    usage: `.lock [kanal] [sebep]`,
    category: 'moderasyon',
    permissions: ['ManageChannels'],

    async execute(message: any, args: any) {
        const { channel, guild, member } = message;

        // Yetki kontrolü
        if (!member.permissions.has(PermissionFlagsBits.ManageChannels)) {
            return message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} Bu komutu kullanmak için **Kanalları Yönet** iznine sahip olmalısın!`)] });
        }

        // Botun yetkilerini kontrol et
        const botMember = guild.members.me;
        if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
            return message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} Botun **Kanalları Yönet** izni yok!`)] });
        }

        let targetChannel = channel;
        let reason = 'Sebep belirtilmedi';

        // Argümanları işle
        if (args.length > 0) {
            // Kanalı bulmaya çalış
            const channelMention = args[0].match(/<#(\d+)>/);
            if (channelMention) {
                const channelId = channelMention[1];
                const foundChannel = guild.channels.cache.get(channelId);
                if (foundChannel) {
                    targetChannel = foundChannel;
                    args.shift(); // Kanal argümanını kaldır
                }
            }

            // Geri kalan argümanlar sebep olarak
            if (args.length > 0) {
                reason = args.join(' ');
            }
        }

        // Kanal türünü kontrol et
        if (!targetChannel.isTextBased() && targetChannel.type !== 2) { // 2 = GUILD_VOICE
            return message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} Sadece yazı ve ses kanallarını kilitleyebilirsin!`)] });
        }

        try {
            // @everyone rolünü al
            const everyoneRole = guild.roles.everyone;

            // Mevcut izinleri kontrol et
            const currentPermissions = targetChannel.permissionOverwrites.cache.get(everyoneRole.id);

            // Zaten kilitli mi?
            const isLocked = currentPermissions?.deny.has(PermissionFlagsBits.SendMessages) ||
                currentPermissions?.deny.has(PermissionFlagsBits.Connect);

            if (isLocked) {
                return message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} ${targetChannel} zaten kilitli!`)] });
            }

            // Kanalı kilitle
            const permissions: any = {
                SendMessages: false
            };

            if (targetChannel.type === 2) { // Ses kanalı
                permissions.Connect = false;
            }

            await targetChannel.permissionOverwrites.edit(everyoneRole.id, permissions, {
                reason: `Kilitleyen: ${member.user.tag} | Sebep: ${reason}`
            });

            // Başarı mesajı
            const successEmbed = new EmbedBuilder()
                .setColor('Green')
                .setDescription(`${EMOJIS.SUCCESS} ${targetChannel} başarıyla kilitlendi!\n**Sebep:** \`${reason}\``);

            await message.reply({ embeds: [successEmbed] });

            // Kanalda bilgilendirme (sadece yazı kanalı için)
            if (targetChannel.isTextBased()) {
                const infoEmbed = new EmbedBuilder()
                    .setColor('Red')
                    .setTitle('🔒 Kanal Kilitlendi')
                    .setDescription(`**Kanal geçici olarak mesaj gönderimine kapatılmıştır.**\nSadece yetkili personeller bu kanalda işlem yapabilir.\n\n` +
                        `${EMOJIS.PIN} **İşlemi Uygulayan:** ${member}\n` +
                        `${EMOJIS.EDIT} **Belirtilen Sebep:** \`${reason}\``)
                    .setFooter({ text: `${member.user.tag} tarafından kilitlendi`, iconURL: member.user.displayAvatarURL({ dynamic: true }) })
                    .setTimestamp();
                await targetChannel.send({ embeds: [infoEmbed] });
            }

        } catch (error) {
            console.error('Kilit hatası:', error);
            await message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} Kanal kilitlenirken bir hata oluştu!`)] });
        }
    }
};