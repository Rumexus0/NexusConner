const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } = require('discord.js');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('hosgeldin-ayarla')
        .setDescription('Sunucuya yeni katılanlar için hoş geldin mesajı kanalını ayarlar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('kanal')
                .setDescription('Hoş geldin mesajlarının gönderileceği kanalı belirler.')
                .addChannelOption(option =>
                    option.setName('secim')
                        .setDescription('Mesajın gönderileceği kanal')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('kapat')
                .setDescription('Hoş geldin mesajı sistemini kapatır.')
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        if (subcommand === 'kanal') {
            const channel = interaction.options.getChannel('secim');

            db.setHosgeldinKanal(guildId, channel.id);

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('✅ Hoş Geldin Kanalı Ayarlandı')
                .setDescription(`Hoş geldin mesajları artık başarıyla ${channel} kanalına gönderilecek.`)
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } else if (subcommand === 'kapat') {
            db.deleteHosgeldinKanal(guildId);

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C)
                .setTitle('❌ Hoş Geldin Sistemi Kapatıldı')
                .setDescription('Sunucuya yeni katılanlar için hoş geldin mesajı sistemi kapatıldı.')
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        }
    }
};
