const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('otorol-ayarla')
        .setDescription('Sunucuya yeni katılanlara otomatik verilecek rolü ayarlar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('rol')
                .setDescription('Otomatik verilecek rolü belirler.')
                .addRoleOption(option =>
                    option.setName('secim')
                        .setDescription('Verilecek rol')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('kapat')
                .setDescription('Otorol sistemini kapatır.')
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        if (subcommand === 'rol') {
            const role = interaction.options.getRole('secim');

            // Check if the bot can assign this role
            const botMember = interaction.guild.members.me;
            if (role.position >= botMember.roles.highest.position) {
                return interaction.reply({
                    content: `${EMOJIS.ERROR} Bu rolü verebilmem için botun rolünün, vermek istediğiniz rolden daha üstte olması gerekiyor.`,
                    flags: 64
                });
            }

            db.updateGuildSettingValue(guildId, 'auto_role_enabled', 1, interaction.user.id);
            db.updateGuildSettingValue(guildId, 'auto_role_id', role.id, interaction.user.id);

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('✅ Otorol Ayarlandı')
                .setDescription(`Sunucuya yeni katılanlara artık otomatik olarak ${role} rolü verilecek.`)
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } else if (subcommand === 'kapat') {
            db.updateGuildSettingValue(guildId, 'auto_role_enabled', 0, interaction.user.id);
            db.updateGuildSettingValue(guildId, 'auto_role_id', null, interaction.user.id);

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C)
                .setTitle('❌ Otorol Sistemi Kapatıldı')
                .setDescription('Sunucuya yeni katılanlara artık otomatik rol verilmeyecek.')
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        }
    }
};
