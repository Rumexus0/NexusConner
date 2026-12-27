import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('ozel-oda')
        .setDescription('Özel oda sistemini kurar veya kapatır.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('kur')
                .setDescription('Özel oda sistemini kurar (kategori ve giriş kanalı oluşturur).')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('kapat')
                .setDescription('Özel oda sistemini kapatır ve kanalları siler.')
        ),

    async execute(interaction: any) {
        const subcommand = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (subcommand === 'kur') {
            await interaction.deferReply();

            try {
                // Zaten kurulu mu?
                const existing = db.getOzelOdaAyar(guild.id);
                if (existing) {
                    return interaction.editReply({ content: `${EMOJIS.ERROR} Özel oda sistemi zaten kurulu! Önce \`/ozel-oda kapat\` yapın.` });
                }

                // Kategori oluştur
                const category = await guild.channels.create({
                    name: '<:nc_lock:1586389487762677760> Özel Oda Sistemi',
                    type: ChannelType.GuildCategory
                });

                // Giriş kanalı oluştur
                const joinChannel = await guild.channels.create({
                    name: '<:nc_plus:1586395812118663310>Özel Oda Oluştur',
                    type: ChannelType.GuildVoice,
                    parent: category.id,
                    userLimit: 1
                });

                // Veritabanına kaydet
                db.setOzelOdaAyar(guild.id, category.id, joinChannel.id);

                const embed = new EmbedBuilder()
                    .setColor(0x2ECC71)
                    .setTitle('✅ Özel Oda Sistemi Kuruldu!')
                    .setDescription([
                        `**Kategori:** ${category.name}`,
                        `**Giriş Kanalı:** ${joinChannel}`,
                        ``,
                        `Kullanıcılar **${joinChannel}** kanalına girdiğinde otomatik olarak kendi özel odaları oluşturulacak.`,
                        `Odadan herkes çıkınca oda otomatik silinir.`
                    ].join('\n'))
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error) {
                console.error('Özel oda kurma hatası:', error);
                await interaction.editReply({ content: `${EMOJIS.ERROR} Sistem kurulurken bir hata oluştu. Botun yetkilerini kontrol edin.` });
            }

        } else if (subcommand === 'kapat') {
            await interaction.deferReply();

            const data = db.getOzelOdaAyar(guild.id);
            if (!data) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Özel oda sistemi bu sunucuda kurulu değil.` });
            }

            try {
                // Aktif odaları sil
                const aktifOdalar = db.getAllOzelOdalar(guild.id);
                for (const oda of aktifOdalar) {
                    const ch = guild.channels.cache.get(oda.channel_id);
                    if (ch) await ch.delete('Özel oda sistemi kapatıldı').catch(() => {});
                    db.deleteOzelOda(oda.channel_id);
                }

                // Giriş kanalını sil
                const joinChannel = guild.channels.cache.get(data.join_channel_id);
                if (joinChannel) await joinChannel.delete().catch(() => {});

                // Kategoriyi sil
                const category = guild.channels.cache.get(data.category_id);
                if (category) await category.delete().catch(() => {});

                // Veritabanından sil
                db.deleteOzelOdaAyar(guild.id);

                const embed = new EmbedBuilder()
                    .setColor(0xE74C3C)
                    .setTitle('❌ Özel Oda Sistemi Kapatıldı')
                    .setDescription('Tüm özel odalar ve sistem kanalları silindi.')
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error) {
                console.error('Özel oda kapatma hatası:', error);
                await interaction.editReply({ content: `${EMOJIS.ERROR} Sistem kapatılırken bir hata oluştu.` });
            }
        }
    }
};
