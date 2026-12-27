import { PermissionsBitField, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'rol-al-all',
    description: 'Herkesin belirtilen rolünü alır',
    category: 'Moderasyon',
    aliases: ['rolları-al', 'toplu-rol-al', 'rolalall'],
    usage: `.rol-al-all @rol veya .rol-al-all rol-ismi`,
    cooldown: 10,

    async execute(message: any, args: any) {
        try {
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!`);
            }

            if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(`${EMOJIS.ERROR} Botun **Rolleri Yönet** izni yok!`);
            }

            let role;
            if (message.mentions.roles.first()) {
                role = message.mentions.roles.first();
            } else if (args[0] && message.guild.roles.cache.get(args[0])) {
                role = message.guild.roles.cache.get(args[0]);
            } else if (args[0]) {
                const roleName = args.join(' ');
                role = message.guild.roles.cache.find((r: any) => r.name.toLowerCase() === roleName.toLowerCase())
                    || message.guild.roles.cache.find((r: any) => r.name.toLowerCase().includes(roleName.toLowerCase()));
            }

            if (!role) {
                return message.reply(`${EMOJIS.ERROR} Lütfen geçerli bir rol ismi yazın veya rolü etiketleyin!`);
            }

            const botMember = await message.guild.members.fetch(message.client.user.id);
            if (role.position >= botMember.roles.highest.position) {
                return message.reply(`${EMOJIS.ERROR} Bu rol benim rolümden daha yüksek veya eşit!`);
            }

            if (role.managed) {
                return message.reply(`${EMOJIS.ERROR} Bu rol bir bot rolü veya entegrasyon rolü!`);
            }

            if (role.id === message.guild.id) {
                return message.reply(`${EMOJIS.ERROR} @everyone rolünden rol alamazsın!`);
            }

            const membersWithRole = role.members;
            if (membersWithRole.size === 0) {
                return message.reply(`${EMOJIS.ERROR} **${role.name}** rolüne sahip hiçbir üye bulunamadı!`);
            }

            const processingMsg = await message.reply(`${EMOJIS.LOADING} **${role.name}** rolü **${membersWithRole.size}** kişiden alınıyor... lütfen bekleyin.`);

            let successCount = 0;
            let failedCount = 0;
            const failedMembers = [];

            for (const member of membersWithRole.values()) {
                try {
                    if (member.id === message.author.id) {
                        failedMembers.push(`${member.user.tag} (Kendiniz)`);
                        failedCount++;
                        continue;
                    }

                    await member.roles.remove(role.id, `Toplu rol alma - Mod: ${message.author.tag}`);
                    successCount++;

                    if (successCount % 15 === 0) {
                        await processingMsg.edit(`${EMOJIS.LOADING} **${role.name}** rolü alınıyor... ${successCount}/${membersWithRole.size} tamamlandı.`);
                        await new Promise(resolve => setTimeout(resolve, 800));
                    }
                } catch (error: any) {
                    failedCount++;
                    failedMembers.push(`${member.user.tag} (${error.code || 'Hata'})`);
                }
            }

            const lines = [
                `### ${EMOJIS.SUCCESS} Toplu Rol Alma Tamamlandı`,
                `**${role.name}** rolü toplu olarak alındı.`,
                `${EMOJIS.MASK} **Rol:** ${role.name}  •  ${EMOJIS.ID} \`${role.id}\``,
                `${EMOJIS.DOT_GREEN} **Başarılı:** ${successCount}  •  ${EMOJIS.DOT_RED} **Başarısız:** ${failedCount}  •  ${EMOJIS.USERS} **Toplam:** ${membersWithRole.size}`,
                `${EMOJIS.HAMMER} **Yetkili:** ${message.author.tag}`
            ];

            if (failedCount > 0 && failedMembers.length > 0) {
                const failedList = failedMembers.slice(0, 5).join('\n');
                const moreText = failedMembers.length > 5 ? `\n...ve ${failedMembers.length - 5} kişi daha` : '';
                lines.push('', `${EMOJIS.ERROR} **Başarısız Olanlar (ilk 5)**\n${failedList}${moreText}`);
            }

            const container = new ContainerBuilder()
                .setAccentColor(successCount > 0 ? 0x22C55E : 0xEF4444)
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${EMOJIS.CLOCK} <t:${Math.floor(Date.now() / 1000)}:R>`));

            await processingMsg.edit({
                content: null,
                embeds: [],
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error: any) {
            console.error('Rol-al-all hatası:', error);
            if (error.code === 50013) {
                await message.reply(`${EMOJIS.ERROR} Botun bu rolü yönetme yetkisi yok!`);
            } else {
                await message.reply(`${EMOJIS.ERROR} Toplu rol alma işleminde bir hata oluştu!`);
            }
        }
    }
};
