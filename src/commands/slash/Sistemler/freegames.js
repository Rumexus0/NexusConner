const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const DatabaseHandler = require('../../../handlers/databaseHandler');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('freegames')
        .setDescription('Bedava oyun duyuru sistemini ayarlar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Bedava oyunların duyurulacağı kanalı ve etiketlenecek rolü ayarlar.')
                .addChannelOption(option =>
                    option.setName('kanal')
                        .setDescription('Duyuruların gönderileceği kanal.')
                        .setRequired(true))
                .addRoleOption(option =>
                    option.setName('rol')
                        .setDescription('Duyurularda etiketlenecek rol (opsiyonel).')
                        .setRequired(false)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('disable')
                .setDescription('Bedava oyun duyuru sistemini kapatır.')),

    async execute(interaction) {
        const guild = interaction.guild;
        const subcommand = interaction.options.getSubcommand();
        const dbHandler = require('../../../handlers/databaseHandler');
        const db = dbHandler.db;

        if (subcommand === 'setup') {
            const channel = interaction.options.getChannel('kanal');
            const role = interaction.options.getRole('rol');

            // Save to database
            const stmt = db.prepare(`
                INSERT INTO free_games_settings (guild_id, channel_id, role_id) 
                VALUES (?, ?, ?) 
                ON CONFLICT(guild_id) DO UPDATE SET 
                channel_id = excluded.channel_id, 
                role_id = excluded.role_id
            `);
            
            stmt.run(guild.id, channel.id, role ? role.id : null);

            const embed = new EmbedBuilder()
                .setTitle('🎮 Bedava Oyun Sistemi Ayarlandı!')
                .setDescription(`Sistem başarıyla aktif edildi. GamerPower üzerinden bedava olan oyunlar otomatik olarak duyurulacak.`)
                .addFields(
                    { name: 'Kanal', value: `<#${channel.id}>`, inline: true },
                    { name: 'Etiketlenecek Rol', value: role ? `<@&${role.id}>` : 'Yok', inline: true }
                )
                .setColor('#00ff00')
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } 
        else if (subcommand === 'disable') {
            // Remove from database
            const stmt = db.prepare('DELETE FROM free_games_settings WHERE guild_id = ?');
            const info = stmt.run(guild.id);

            if (info.changes > 0) {
                await interaction.reply({ content: `${EMOJIS.SUCCESS} Bedava oyun duyuru sistemi bu sunucu için başarıyla kapatıldı.`, flags: 64 });
            } else {
                await interaction.reply({ content: `${EMOJIS.ERROR} Sistem zaten bu sunucuda kapalı.`, flags: 64 });
            }
        }
    }
};
