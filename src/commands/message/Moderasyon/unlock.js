const { PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    name: 'unlock',
    description: 'Kanalın kilidini açar',
    usage: `.unlock [kanal] [sebep]`,
    category: 'moderasyon',
    permissions: ['ManageChannels'],
    
    async execute(message, args) {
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
        if (!targetChannel.isTextBased() && targetChannel.type !== 2) {
            return message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} Sadece yazı ve ses kanallarının kilidini açabilirsin!`)] });
        }
        
        try {
            // @everyone rolünü al
            const everyoneRole = guild.roles.everyone;
            
            // Mevcut izinleri kontrol et
            const currentPermissions = targetChannel.permissionOverwrites.cache.get(everyoneRole.id);
            
            // Kilitli mi?
            const isLocked = currentPermissions?.deny.has(PermissionFlagsBits.SendMessages) || 
                            currentPermissions?.deny.has(PermissionFlagsBits.Connect);
            
            if (!isLocked) {
                return message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} ${targetChannel} zaten kilitli değil!`)] });
            }
            
            // Kilidi aç
            const permissions = {
                SendMessages: null, // null = varsayılan izne dön
                Connect: null
            };
            
            await targetChannel.permissionOverwrites.edit(everyoneRole.id, permissions, {
                reason: `Kilidi açan: ${member.user.tag} | Sebep: ${reason}`
            });
            
            // Başarı mesajı
            const successEmbed = new EmbedBuilder()
                .setColor('Green')
                .setDescription(`${EMOJIS.SUCCESS} ${targetChannel} kilidi başarıyla açıldı!\n**Sebep:** \`${reason}\``);
                
            await message.reply({ embeds: [successEmbed] });
            
            // Kanalda bilgilendirme (sadece yazı kanalı için)
            if (targetChannel.isTextBased()) {
                const infoEmbed = new EmbedBuilder()
                    .setColor('Green')
                    .setTitle('🔓 Kanal Kilidi Açıldı')
                    .setDescription(`**Kanalın kilidi açıldı, eski izinlere geri dönüldü.**\nArtık mesaj gönderebilirsiniz.\n\n` +
                                    `${EMOJIS.PIN} **İşlemi Uygulayan:** ${member}\n` +
                                    `${EMOJIS.EDIT} **Belirtilen Sebep:** \`${reason}\``)
                    .setFooter({ text: `${member.user.tag} tarafından açıldı`, iconURL: member.user.displayAvatarURL({ dynamic: true }) })
                    .setTimestamp();
                await targetChannel.send({ embeds: [infoEmbed] });
            }
            
        } catch (error) {
            console.error('Kilidi açma hatası:', error);
            await message.reply({ embeds: [new EmbedBuilder().setColor('Red').setDescription(`${EMOJIS.ERROR} Kanal kilidi açılırken bir hata oluştu!`)] });
        }
    }
};