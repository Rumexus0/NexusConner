const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } = require('discord.js');
const db = require('../../../handlers/databaseHandler');
const { joinVoiceChannel, entersState, VoiceConnectionStatus } = require('@discordjs/voice');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('oto-ses')
        .setDescription('Botun otomatik olarak gireceği ses kanalını ayarlar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('ayarla')
                .setDescription('Botun katılacağı ses kanalını belirler.')
                .addChannelOption(option =>
                    option.setName('kanal')
                        .setDescription('Botun gireceği ses kanalı')
                        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('kapat')
                .setDescription('Oto-ses sistemini kapatır.')
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        if (subcommand === 'ayarla') {
            const channel = interaction.options.getChannel('kanal');

            db.setAutoVoiceChannel(guildId, channel.id);

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('✅ Oto-Ses Ayarlandı')
                .setDescription(`Bot artık yeniden başlatıldığında otomatik olarak ${channel} kanalına girecek.`)
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

            // Botun o an kanala girmesini sağla
            try {
                const connection = joinVoiceChannel({
                    channelId: channel.id,
                    guildId: channel.guild.id,
                    adapterCreator: channel.guild.voiceAdapterCreator,
                    selfDeaf: true,
                    selfMute: true,
                });
                
                await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
            } catch (error) {
                console.error('❌ Oto ses kanala katılma hatası:', error);
            }

        } else if (subcommand === 'kapat') {
            db.deleteAutoVoiceChannel(guildId);

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C)
                .setTitle('❌ Oto-Ses Kapatıldı')
                .setDescription('Oto-ses sistemi kapatıldı. Bot artık başlangıçta herhangi bir kanala katılmayacak.')
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        }
    }
};
