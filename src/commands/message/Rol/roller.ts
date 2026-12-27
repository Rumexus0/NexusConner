import { PermissionFlagsBits, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { buildPanel } from '../../../utils/rolePanel';
import { createSession } from '../../../utils/panelSession';

export = {
    name: 'roller',
    description: 'Sunucudaki tüm rolleri yönetim panelinde listeler.',
    category: 'Moderasyon',
    aliases: ['roles', 'rolpaneli'],
    usage: `.roller`,

    async execute(message: any, args: any) {
        const guild = message.guild;
        const user = message.author;

        if (!guild) return;

        // Kullanıcının ManageRoles yetkisi var mı?
        if (!message.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return message.reply({
                content: `${EMOJIS.ERROR} Bu komutu kullanmak için **Rolleri Yönet** yetkisine sahip olmalısınız.`,
            });
        }

        // Botun ManageRoles yetkisi var mı?
        if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return message.reply({
                content: `${EMOJIS.ERROR} Botun **Rolleri Yönet** yetkisi yok. Lütfen bota bu yetkiyi verin.`,
            });
        }

        // Yeni oturum oluştur
        const session = createSession(guild.id, user.id, message.channel.id);

        // Paneli oluştur
        const panel = buildPanel(guild, session);

        // Paneli gönder
        const reply = await message.reply(panel);

        // Mesaj ID'sini oturuma kaydet
        session.messageIds.push(reply.id);
    },
};
