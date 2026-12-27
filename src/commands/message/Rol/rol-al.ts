import { PermissionsBitField, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'rol-al',
    description: 'Bir kullanıcıdan rol alır',
    category: 'Moderasyon',
    aliases: ['rolsil', 'rolkaldır', 'rolkaldir'],
    usage: `.rol-al @kullanıcı rol-ismi`,
    cooldown: 5,

    async execute(message: any, args: any) {
        try {
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!`);
            }

            if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(`${EMOJIS.ERROR} Botun **Rolleri Yönet** izni yok!`);
            }

            const target = message.mentions.members.first()
                || message.guild.members.cache.get(args[0])
                || (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null) : null);

            if (!target) {
                return message.reply(`${EMOJIS.ERROR} Lütfen rol alınacak geçerli bir kullanıcı etiketleyin veya ID girin!`);
            }

            let role;
            if (message.mentions.roles.first()) {
                role = message.mentions.roles.first();
            } else if (args[1] && message.guild.roles.cache.get(args[1])) {
                role = message.guild.roles.cache.get(args[1]);
            } else if (args[1]) {
                const roleName = args.slice(1).join(' ');
                role = message.guild.roles.cache.find((r: any) => r.name.toLowerCase() === roleName.toLowerCase())
                    || message.guild.roles.cache.find((r: any) => r.name.toLowerCase().includes(roleName.toLowerCase()));
            }

            if (!role) {
                return message.reply(`${EMOJIS.ERROR} Lütfen geçerli bir rol ismi yazın veya rolü etiketleyin!`);
            }

            if (target.id === message.author.id) {
                return message.reply(`${EMOJIS.ERROR} Kendinden rol alamazsın!`);
            }

            const botMember = await message.guild.members.fetch(message.client.user.id);
            if (role.position >= botMember.roles.highest.position) {
                return message.reply(`${EMOJIS.ERROR} Bu rol benim rolümden daha yüksek veya eşit!`);
            }

            if (role.managed) {
                return message.reply(`${EMOJIS.ERROR} Bu rol bir bot rolü veya entegrasyon rolü!`);
            }

            if (!target.roles.cache.has(role.id)) {
                return message.reply(`${EMOJIS.ERROR} ${target.user.tag} zaten bu role sahip değil!`);
            }

            await target.roles.remove(role.id, `Mod: ${message.author.tag}`);

            const container = new ContainerBuilder()
                .setAccentColor(0xF59E0B)
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### ${EMOJIS.SUCCESS} Rol Alındı\n` +
                                `**${target.user.tag}** kullanıcısından **${role.name}** rolü alındı.\n` +
                                `${EMOJIS.USER} **Kullanıcı:** ${target.user.tag}  •  ${EMOJIS.ID} \`${target.id}\`\n` +
                                `${EMOJIS.MASK} **Rol:** ${role.name}  •  ${EMOJIS.ID} \`${role.id}\`\n` +
                                `${EMOJIS.HAMMER} **Yetkili:** ${message.author.tag}`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.user.displayAvatarURL({ extension: 'png', size: 256 })))
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${EMOJIS.CLOCK} <t:${Math.floor(Date.now() / 1000)}:R>`));

            await message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        } catch (error: any) {
            console.error('Rol-al hatası:', error);
            if (error.code === 50013) {
                await message.reply(`${EMOJIS.ERROR} Botun bu rolü yönetme yetkisi yok!`);
            } else if (error.code === 10007) {
                await message.reply(`${EMOJIS.ERROR} Kullanıcı bulunamadı!`);
            } else {
                await message.reply(`${EMOJIS.ERROR} Rol alınırken bir hata oluştu!`);
            }
        }
    }
};
