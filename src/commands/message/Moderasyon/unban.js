const { EmbedBuilder, PermissionFlagsBits, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, MessageFlags } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    name: 'unban',
    description: 'Kullanıcının yasağını kaldırır',
    usage: `.unban <kullanıcı-id>`,
    category: 'moderasyon',
    permissions: ['BAN_MEMBERS'],
    
    async execute(message, args) {
        const { guild, author, member } = message;
        
        // Yetki kontrolü
        if (!member.permissions.has(PermissionFlagsBits.BanMembers)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için **Üyeleri Yasakla** yetkisine sahip olmalısın!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Botun yetkisi kontrolü
        if (!guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Botun **Üyeleri Yasakla** yetkisi yok!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Yardım mesajı
        if (args.length === 0 || args[0] === 'yardım') {
            const helpContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `### ${EMOJIS.UNLOCK} Unban Komutu\n` +
                        `${EMOJIS.LIST} **Kullanım:** \`${message.prefix || '.'}unban <kullanıcı-id>\`\n` +
                        `${EMOJIS.TARGET} **Örnek:** \`${message.prefix || '.'}unban 123456789012345678\``
                    )
                );
            return message.reply({ components: [helpContainer], flags: MessageFlags.IsComponentsV2 });
        }

        // ID kontrolü
        const userId = args[0];
        if (!userId || isNaN(userId) || userId.length < 17) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Geçerli bir kullanıcı ID'si girin!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        try {
            // İnfaz (Forceban) kontrolü
            const db = require('../../../handlers/databaseHandler');
            const execution = db.getExecution(userId);
            
            if (execution) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Bu kullanıcı **infaz edilmiştir**! İnfazı kaldırılmadan banı açılamaz.`);
                return message.reply({ embeds: [errorEmbed] });
            }

            // Ban listesini kontrol et
            const bans = await guild.bans.fetch();
            const bannedUser = bans.get(userId);

            if (!bannedUser) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Bu kullanıcı yasaklı değil!`);
                return message.reply({ embeds: [errorEmbed] });
            }

            // Kullanıcının yasağını kaldır
            await guild.members.unban(userId);
            try { db.markBanLogUnbanned(guild.id, userId, author.id, author.tag); } catch (e) {}

            // Kompakt Components V2 başarı kartı
            const targetUser = bannedUser.user;
            const successContainer = new ContainerBuilder().setAccentColor(0x22C55E);
            const infoText =
                `### ${EMOJIS.UNLOCK} Yasak Kaldırıldı\n` +
                `${EMOJIS.USER} <@${userId}> (\`${targetUser?.username || userId}\`)  •  ${EMOJIS.SHIELD} ${author}\n` +
                `-# ${EMOJIS.ID} ${userId}  •  ${guild.name}`;

            if (targetUser?.displayAvatarURL) {
                successContainer.addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(infoText))
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetUser.displayAvatarURL({ extension: 'png', size: 256 })))
                );
            } else {
                successContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(infoText));
            }

            await message.reply({ components: [successContainer], flags: MessageFlags.IsComponentsV2 });

        } catch (error) {
            console.error('Unban hatası:', error);

            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Yasağı kaldırırken bir hata oluştu!`);
            
            await message.reply({ embeds: [errorEmbed] });
        }
    }
};
