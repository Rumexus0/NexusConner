import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import buildInfoEmbed = require('../../../utils/panel/buildInfoEmbed');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('panel')
        .setDescription('Sunucu yönetim panelini açar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction: any) {
        try {
            const guild = interaction.guild;
            const user = interaction.user;

            if (!guild) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bu komut sadece sunucularda kullanılabilir.`, flags: 64 });
            }

            // Yetki kontrolü
            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
                const owners = interaction.client.config?.bot?.owners || [];
                if (!owners.includes(user.id)) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} Bu komutu kullanmak için **Yönetici** iznine sahip olmalısın!`, flags: 64 });
                }
            }

            await interaction.deferReply();

            // Ana ekran embedini oluştur
            const data = await buildInfoEmbed(guild, user);

            await interaction.editReply(data);
        } catch (error) {
            console.error('Panel komutu hatası:', error);

            const errorContent = '<:nc_error:1586389445400076321> Panel oluşturulurken bir hata oluştu.';
            try {
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply({ content: errorContent });
                } else {
                    await interaction.reply({ content: errorContent, flags: 64 });
                }
            } catch (e) {
                console.error('Panel hata mesajı gönderilemedi:', e);
            }
        }
    }
};
