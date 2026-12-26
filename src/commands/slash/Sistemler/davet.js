const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('davet')
        .setDescription('Davet takip sistemi komutları')
        .addSubcommand(sub =>
            sub.setName('bilgi')
                .setDescription('Bir kullanıcının davet sayılarını gösterir')
                .addUserOption(opt => opt.setName('kullanici').setDescription('Davet bilgisi bakılacak üye').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('liderlik')
                .setDescription('Sunucudaki en çok davet yapan üyeleri sıralar')
        )
        .addSubcommand(sub =>
            sub.setName('kanal-ayarla')
                .setDescription('Davet bildirim kanalını ayarlar')
                .addChannelOption(opt =>
                    opt.setName('kanal')
                        .setDescription('Davet mesajlarının gönderileceği kanal')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (subcommand === 'bilgi') {
            const targetUser = interaction.options.getUser('kullanici') || interaction.user;
            const stats = db.getUserInvites(guild.id, targetUser.id);

            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle(`📩 ${targetUser.username} — Davet Bilgileri`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: `${EMOJIS.SPARKLE} Toplam Davet`, value: `\`${stats.total}\``, inline: true },
                    { name: `${EMOJIS.SUCCESS} Gerçek Davet`, value: `\`${stats.regular}\``, inline: true },
                    { name: `${EMOJIS.WARN} Sahte (Fake)`, value: `\`${stats.fake}\``, inline: true },
                    { name: '📤 Ayrılan (Leave)', value: `\`${stats.leave}\``, inline: true }
                )
                .setFooter({ text: `${guild.name} • Davet Takip Sistemi`, iconURL: guild.iconURL() })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        if (subcommand === 'liderlik') {
            const leaderboard = db.getInviteLeaderboard(guild.id, 10);

            if (leaderboard.length === 0) {
                return interaction.reply({ content: `${EMOJIS.INFO} Henüz bu sunucuda davet verisi bulunmuyor.`, flags: 64 });
            }

            const lines = [];
            for (let i = 0; i < leaderboard.length; i++) {
                const row = leaderboard[i];
                const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `**#${i + 1}**`;
                const user = await interaction.client.users.fetch(row.user_id).catch(() => null);
                const name = user ? `**${user.username}**` : `\`${row.user_id}\``;

                lines.push(`${medal} ${name} — **${row.total}** davet (\`${row.regular}\` gerçek, \`${row.leave}\` ayrılan, \`${row.fake}\` sahte)`);
            }

            const embed = new EmbedBuilder()
                .setColor(0xF1C40F)
                .setTitle(`🏆 ${guild.name} — Davet Liderlik Sıralaması`)
                .setDescription(lines.join('\n'))
                .setFooter({ text: `${guild.name} • Top 10 Davetçi`, iconURL: guild.iconURL() })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        if (subcommand === 'kanal-ayarla') {
            if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bu komutu kullanmak için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`, flags: 64 });
            }

            const channel = interaction.options.getChannel('kanal');
            db.setInviteChannel(guild.id, channel.id);

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('✅ Davet Log Kanalı Ayarlandı')
                .setDescription(`Davet bildirimleri artık ${channel} kanalına gönderilecek.`)
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }
    }
};
