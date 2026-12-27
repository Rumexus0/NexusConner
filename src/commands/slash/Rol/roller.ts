import { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { buildPanel } from '../../../utils/rolePanel';
import { createSession } from '../../../utils/panelSession';

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('roller')
        .setDescription('Sunucudaki tüm rolleri yönetim panelinde listeler.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(interaction: any) {
        const guild = interaction.guild;
        const user = interaction.user;

        if (!guild) {
            return interaction.reply({
                content: `${EMOJIS.ERROR} Bu komut sadece sunucularda kullanılabilir.`,
                flags: MessageFlags.Ephemeral,
            });
        }

        // Botun ManageRoles yetkisi var mı?
        if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return interaction.reply({
                content: `${EMOJIS.ERROR} Botun **Rolleri Yönet** yetkisi yok. Lütfen bota bu yetkiyi verin.`,
                flags: MessageFlags.Ephemeral,
            });
        }

        // Yeni oturum oluştur
        const session = createSession(guild.id, user.id, interaction.channel.id);

        // Paneli oluştur
        const panel = buildPanel(guild, session);

        // Paneli gönder
        const reply = await interaction.reply({
            ...panel,
            fetchReply: true,
        });

        // Mesaj ID'sini oturuma kaydet
        session.messageIds.push(reply.id);
    },
};
