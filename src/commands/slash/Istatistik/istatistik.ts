import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('istatistik')
        .setDescription('Sunucu istatistik kanallarını (üye ve aktiflik) kurar veya siler.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('kur')
                .setDescription('Sunucu istatistik kanallarını oluşturur.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('kapat')
                .setDescription('Sunucu istatistik kanallarını siler.')
        ),

    async execute(interaction: any) {
        const subcommand = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (subcommand === 'kur') {
            await interaction.deferReply();

            try {
                // Eski ayarları kontrol et
                const existingData = db.getServerStats(guild.id);
                if (existingData) {
                    return interaction.editReply({ content: `${EMOJIS.ERROR} Sunucu istatistikleri zaten kurulu! Önce \`/istatistik kapat\` yapın.` });
                }

                // Kategori Oluştur
                const category = await guild.channels.create({
                    name: '<:nc_chart:1586389423766118411> İstatistikler',
                    type: ChannelType.GuildCategory,
                    permissionOverwrites: [
                        {
                            id: guild.roles.everyone.id,
                            deny: ['Connect'],
                            allow: ['ViewChannel']
                        }
                    ]
                });

                // Kanalları Oluştur
                const memberChannel = await guild.channels.create({
                    name: 'Aktif Üye • Yükleniyor...',
                    type: ChannelType.GuildVoice,
                    parent: category.id
                });

                const statusChannel = await guild.channels.create({
                    name: '<:nc_dot_green:1586389435451445310> 0 <:nc_block:1586817930530652272> 0 🌙 0',
                    type: ChannelType.GuildVoice,
                    parent: category.id
                });

                // Veritabanına kaydet
                db.setServerStats(guild.id, {
                    category_id: category.id,
                    member_channel_id: memberChannel.id,
                    status_channel_id: statusChannel.id
                });

                const embed = new EmbedBuilder()
                    .setColor(0x2ECC71)
                    .setTitle('✅ İstatistik Sistemi Kuruldu')
                    .setDescription('Kanallar oluşturuldu ve sistem aktifleştirildi. Veriler birazdan güncellenecektir (5 dakikada bir güncellenir).')
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

                // Sistemi hemen tetikle
                if (interaction.client.statsHandler) {
                    await interaction.client.statsHandler.updateGuildStats(guild.id);
                }

            } catch (error) {
                console.error('İstatistik kurma hatası:', error);
                await interaction.editReply({ content: `${EMOJIS.ERROR} Kanallar oluşturulurken bir hata oluştu. Lütfen botun yetkilerini kontrol edin.` });
            }

        } else if (subcommand === 'kapat') {
            await interaction.deferReply();

            const data = db.getServerStats(guild.id);
            if (!data) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} İstatistik sistemi bu sunucuda zaten kurulu değil.` });
            }

            try {
                // Kanalları Sil
                const channelsToDelete = [
                    data.member_channel_id,
                    data.status_channel_id,
                    data.dolar_channel_id,
                    data.euro_channel_id,
                    data.sterlin_channel_id,
                    data.category_id
                ];

                for (const channelId of channelsToDelete) {
                    if (!channelId) continue;
                    const channel = guild.channels.cache.get(channelId);
                    if (channel) {
                        await channel.delete().catch(() => { });
                    }
                }

                // Veritabanından Sil
                db.deleteServerStats(guild.id);

                const embed = new EmbedBuilder()
                    .setColor(0xE74C3C)
                    .setTitle('❌ İstatistik Sistemi Kapatıldı')
                    .setDescription('İstatistik kanalları silindi ve sistem devre dışı bırakıldı.')
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error) {
                console.error('İstatistik kapatma hatası:', error);
                await interaction.editReply({ content: `${EMOJIS.ERROR} Kanallar silinirken bir hata oluştu.` });
            }
        }
    }
};
