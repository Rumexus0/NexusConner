import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

const PER_PAGE = 25; // Discord select menu limiti

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('uyarilar')
        .setDescription('Kullanıcının uyarılarını listele ve yönet')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt => opt.setName('kullanici').setDescription('Uyarılarını görmek istediğiniz kullanıcı').setRequired(true)),

    async execute(interaction: any) {
        const target = interaction.options.getUser('kullanici');
        const guildId = interaction.guild.id;
        const warnings = db.getWarnings(guildId, target.id);

        if (warnings.length === 0) {
            return interaction.reply({
                embeds: [new EmbedBuilder()
                    .setColor(0x2ECC71)
                    .setTitle('✅ Uyarı Bulunamadı')
                    .setDescription(`${target} kullanıcısının hiç uyarısı yok.`)
                    .setTimestamp()
                ],
                flags: 64
            });
        }

        const { embed, components } = buildWarningsView(warnings, target, 0, interaction.user.id);
        return interaction.reply({ embeds: [embed], components, flags: 64 });
    }
};

function buildWarningsView(warnings: any, target: any, page: any, operatorId: any) {
    const totalPages = Math.max(1, Math.ceil(warnings.length / PER_PAGE));
    const start = page * PER_PAGE;
    const pageWarnings = warnings.slice(start, start + PER_PAGE);

    const embed = new EmbedBuilder()
        .setColor(0xF39C12)
        .setTitle(`⚠️ ${target.username} — Uyarılar`)
        .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 256 }))
        .setFooter({ text: `Toplam ${warnings.length} uyarı • Sayfa ${page + 1}/${totalPages}` })
        .setTimestamp();

    const lines = pageWarnings.map((w: any, i: any) => {
        const date = new Date(w.created_at).toLocaleDateString('tr-TR');
        const reason = w.reason ? (w.reason.length > 50 ? w.reason.substring(0, 50) + '...' : w.reason) : 'Sebep belirtilmemiş';
        return `**#${w.id}** — ${reason}\n> <:nc_calendar:1586389420800745574> ${date} • Yetkili: <@${w.moderator_id}>`;
    });

    embed.setDescription(lines.join('\n\n') || 'Uyarı bulunamadı.');

    const components = [];

    // Select Menu (multi-select)
    if (pageWarnings.length > 0) {
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`warn_select_${target.id}_${page}_${operatorId}`)
            .setPlaceholder('Silmek istediğiniz uyarıları seçin...')
            .setMinValues(1)
            .setMaxValues(pageWarnings.length)
            .addOptions(pageWarnings.map((w: any) => {
                const date = new Date(w.created_at).toLocaleDateString('tr-TR');
                const reason = w.reason ? (w.reason.length > 40 ? w.reason.substring(0, 40) + '...' : w.reason) : 'Sebep yok';
                return {
                    label: `#${w.id} - ${reason}`,
                    value: w.id.toString(),
                    description: `${date} • Yetkili ID: ${w.moderator_id}`
                };
            }));
        components.push(new ActionRowBuilder().addComponents(selectMenu));
    }

    // Butonlar
    const buttons = new ActionRowBuilder();

    // Sayfalama butonları
    if (totalPages > 1) {
        buttons.addComponents(
            new ButtonBuilder()
                .setCustomId(`warn_page_prev_${target.id}_${page}_${operatorId}`)
                .setLabel('◀')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(page === 0),
            new ButtonBuilder()
                .setCustomId(`warn_page_next_${target.id}_${page}_${operatorId}`)
                .setLabel('▶')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(page >= totalPages - 1)
        );
    }

    buttons.addComponents(
        new ButtonBuilder()
            .setCustomId(`warn_delete_selected_${target.id}_${operatorId}`)
            .setLabel('Seçilenleri Sil')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(`${EMOJIS.TRASH}`),
        new ButtonBuilder()
            .setCustomId(`warn_deleteall_${target.id}_${operatorId}`)
            .setLabel('Tümünü Sil')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(`${EMOJIS.WARN}`)
    );

    components.push(buttons);

    return { embed, components };
}

module.exports.buildWarningsView = buildWarningsView;
