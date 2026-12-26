const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('uyari-ver')
        .setDescription('Bir kullanıcıya uyarı ver')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt => opt.setName('kullanici').setDescription('Uyarı verilecek kullanıcı').setRequired(true))
        .addStringOption(opt => opt.setName('sebep').setDescription('Uyarı sebebi').setRequired(true)),

    async execute(interaction) {
        const target = interaction.options.getUser('kullanici');
        const reason = interaction.options.getString('sebep');
        const guildId = interaction.guild.id;

        if (target.bot) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Botlara uyarı verilemez.`, flags: 64 });
        }

        if (target.id === interaction.user.id) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Kendinize uyarı veremezsiniz.`, flags: 64 });
        }

        try {
            const warningId = db.addWarning(guildId, target.id, interaction.user.id, reason);
            const totalWarnings = db.getWarningCount(guildId, target.id);

            const embed = new EmbedBuilder()
                .setColor(0xF39C12)
                .setTitle('⚠️ Uyarı Verildi')
                .addFields(
                    { name: `${EMOJIS.USER} Kullanıcı`, value: `${target} (\`${target.tag}\`)`, inline: true },
                    { name: `${EMOJIS.SHIELD} Yetkili`, value: `${interaction.user} (\`${interaction.user.tag}\`)`, inline: true },
                    { name: `${EMOJIS.LIST} Sebep`, value: reason, inline: false },
                    { name: `${EMOJIS.ID} Uyarı ID`, value: `\`#${warningId}\``, inline: true },
                    { name: `${EMOJIS.WARN} Toplam Uyarı`, value: `\`${totalWarnings}\``, inline: true }
                )
                .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 256 }))
                .setTimestamp();

            // Kullanıcıya DM gönder
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0xF39C12)
                    .setTitle('⚠️ Uyarı Aldınız')
                    .setDescription(`**${interaction.guild.name}** sunucusunda uyarı aldınız.`)
                    .addFields(
                        { name: `${EMOJIS.LIST} Sebep`, value: reason },
                        { name: `${EMOJIS.SHIELD} Yetkili`, value: interaction.user.tag },
                        { name: `${EMOJIS.WARN} Toplam Uyarınız`, value: `${totalWarnings}` }
                    )
                    .setTimestamp();
                await target.send({ embeds: [dmEmbed] }).catch(() => {});
            } catch (e) {
                // DM kapalıysa yoksay
            }

            return interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Uyarı verme hatası:', error);
            return interaction.reply({ content: `${EMOJIS.ERROR} Uyarı verilirken bir hata oluştu.`, flags: 64 });
        }
    }
};
