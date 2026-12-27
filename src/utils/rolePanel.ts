// ═══════════════════════════════════════════════════════
// Rol Paneli Oluşturucu ve Etkileşim Yöneticisi
// Components V2 kullanarak modern rol yönetim paneli
// ═══════════════════════════════════════════════════════

import {
    ContainerBuilder,
    SectionBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    MessageFlags,
    PermissionsBitField,
    EmbedBuilder,
} from 'discord.js';

import { getPermissionList, paginatePermissions } from './rolePermissions';
import EMOJIS = require('./emojis');
import { getSession, updateSession, deleteSession } from './panelSession';

// ═══════════════════════════════════════════════════════
// DİNAMİK LİMİT HESAPLAYICI
// ═══════════════════════════════════════════════════════

/**
 * Discord V2 Component limitlerine göre sayfa başına
 * maksimum kaç rol gösterilebileceğini hesaplar.
 *
 * Discord limitleri:
 *  - Mesaj başına toplam component (recursive): 40
 *  - Mesaj başına etkileşimli component: 30
 *
 * Sabit componentler (kontroller):
 *  Container(1) + Başlık TextDisplay(1) + Separator(1) +
 *  Separator(1) + FilterActionRow(1+1) + SortActionRow(1+1) +
 *  PageActionRow(1+5) + CloseActionRow(1+1) = 16
 *
 * Her rol satırı (SectionBuilder):
 *  Section(1) + TextDisplay(1) + ButtonAccessory(1) = 3
 */
function calculateMaxRolesPerPage() {
    const TOTAL_LIMIT = 40;
    const INTERACTIVE_LIMIT = 30;

    // Sabit componentler:
    // Container(1) + Başlık TextDisplay(1) + Separator(1) + Separator(1) +
    // FilterActionRow(1+1) + SortActionRow(1+1) + PaginationActionRow(1+5) + CloseActionRow(1+2) = 17
    const fixedTotal = 17;
    // Sabit etkileşimli: 2 select + 5 sayfalama + 2 alt buton = 9
    const fixedInteractive = 9;

    const perRoleTotal = 3;
    const perRoleInteractive = 1;

    const maxFromTotal = Math.floor((TOTAL_LIMIT - fixedTotal) / perRoleTotal);
    const maxFromInteractive = INTERACTIVE_LIMIT - fixedInteractive;

    return Math.min(maxFromTotal, maxFromInteractive);
}

const ROLES_PER_PAGE = calculateMaxRolesPerPage(); // Dinamik: 8

// ═══════════════════════════════════════════════════════
// FİLTRE ve SIRALAMA
// ═══════════════════════════════════════════════════════

/**
 * Rolleri filtreler.
 */
function filterRoles(roles: any[], filter: string) {
    switch (filter) {
        case 'perm_admin':
            return roles.filter((r: any) => r.permissions.has(PermissionsBitField.Flags.Administrator));
        case 'perm_kick':
            return roles.filter((r: any) => r.permissions.has(PermissionsBitField.Flags.KickMembers));
        case 'perm_ban':
            return roles.filter((r: any) => r.permissions.has(PermissionsBitField.Flags.BanMembers));
        case 'perm_timeout':
            return roles.filter((r: any) => r.permissions.has(PermissionsBitField.Flags.ModerateMembers));
        case 'perm_manage_messages':
            return roles.filter((r: any) => r.permissions.has(PermissionsBitField.Flags.ManageMessages));
        default:
            return roles;
    }
}

/**
 * Rolleri sıralar.
 */
function sortRoles(roles: any[], sort: string) {
    const arr = [...roles];
    switch (sort) {
        case 'position_desc':
            return arr.sort((a, b) => b.position - a.position);
        case 'position_asc':
            return arr.sort((a, b) => a.position - b.position);
        case 'name_asc':
            return arr.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
        case 'name_desc':
            return arr.sort((a, b) => b.name.localeCompare(a.name, 'tr'));
        case 'members_desc':
            return arr.sort((a, b) => b.members.size - a.members.size);
        case 'members_asc':
            return arr.sort((a, b) => a.members.size - b.members.size);
        default:
            return arr.sort((a, b) => b.position - a.position);
    }
}

// ═══════════════════════════════════════════════════════
// PANEL OLUŞTURUCU
// ═══════════════════════════════════════════════════════

/**
 * Ana paneli oluşturur (Rollere göre filtreli liste).
 * @param {import('discord.js').Guild} guild
 * @param {object} session
 * @returns {{ components: any[], flags: number }}
 */
function buildRolesPanel(guild: any, session: any) {
    // @everyone hariç rolleri al
    let roles = guild.roles.cache.filter((r: any) => r.id !== guild.id);
    roles = Array.from(roles.values());

    // Filtrele ve sırala
    roles = filterRoles(roles, session.filter);
    roles = sortRoles(roles, session.sort);

    const totalRoles = roles.length;
    const totalPages = Math.max(1, Math.ceil(totalRoles / ROLES_PER_PAGE));

    // Sayfa sınırını kontrol et
    if (session.currentPage >= totalPages) session.currentPage = totalPages - 1;
    if (session.currentPage < 0) session.currentPage = 0;

    const start = session.currentPage * ROLES_PER_PAGE;
    const pageRoles = roles.slice(start, start + ROLES_PER_PAGE);

    const botHighestPos = guild.members.me?.roles?.highest?.position ?? 0;

    // ─── CONTAINER ───
    const container = new ContainerBuilder();

    // Başlık
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${EMOJIS.SHIELD} Roller`)
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    // Roller boşsa
    if (pageRoles.length === 0) {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent('> Bu filtreye uyan rol bulunamadı.')
        );
    } else {
        // Her rol için bir Section oluştur
        for (const role of pageRoles) {
            const isAdmin = role.permissions.has(PermissionsBitField.Flags.Administrator);
            const isBot = role.managed;

            // Etiketler
            let badges = '';
            if (isAdmin) badges += ` ${EMOJIS.CROWN}`;
            if (isBot) badges += ` ${EMOJIS.BOT}`;

            const label = `<@&${role.id}> (${role.members.size})${badges}`;

            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(label)
                )
                .setButtonAccessory(
                    new ButtonBuilder()
                        .setCustomId(`rp_v:${role.id}`)
                        .setLabel('Rolü Görüntüle')
                        .setEmoji(`${EMOJIS.SHIELD}`)
                        .setStyle(ButtonStyle.Secondary)
                );

            container.addSectionComponents(section);
        }
    }

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    // ─── FİLTRE DROPDOWN ───
    const filterSelect = new StringSelectMenuBuilder()
        .setCustomId('rp_filter')
        .setPlaceholder('Rolleri listelemek için izin seç')
        .addOptions([
            { label: 'Tüm Roller', value: 'all', emoji: `${EMOJIS.LIST}`, default: session.filter === 'all' },
            { label: 'Yönetici İzni', value: 'perm_admin', emoji: `${EMOJIS.CROWN}`, default: session.filter === 'perm_admin' },
            { label: 'Üyeleri At İzni', value: 'perm_kick', emoji: `${EMOJIS.KICK}`, default: session.filter === 'perm_kick' },
            { label: 'Üyeleri Yasakla İzni', value: 'perm_ban', emoji: `${EMOJIS.HAMMER}`, default: session.filter === 'perm_ban' },
            { label: 'Zaman Aşımı İzni', value: 'perm_timeout', emoji: `${EMOJIS.LOADING}`, default: session.filter === 'perm_timeout' },
            { label: 'Mesajları Yönet İzni', value: 'perm_manage_messages', emoji: `${EMOJIS.CHAT}`, default: session.filter === 'perm_manage_messages' },
        ]);

    container.addActionRowComponents(
        new ActionRowBuilder<any>().addComponents(filterSelect)
    );

    // ─── SIRALAMA DROPDOWN ───
    const sortSelect = new StringSelectMenuBuilder()
        .setCustomId('rp_sort')
        .setPlaceholder('Sıralama...')
        .addOptions([
            { label: 'Yüksek yetkiden küçüğe', value: 'position_desc', emoji: `${EMOJIS.SORT_DESC}`, default: session.sort === 'position_desc' },
            { label: 'Düşük yetkiden yükseğe', value: 'position_asc', emoji: `${EMOJIS.SORT_ASC}`, default: session.sort === 'position_asc' },
            { label: 'İsme göre A-Z', value: 'name_asc', emoji: `${EMOJIS.SORT_AZ}`, default: session.sort === 'name_asc' },
            { label: 'İsme göre Z-A', value: 'name_desc', emoji: `${EMOJIS.SORT_ZA}`, default: session.sort === 'name_desc' },
            { label: 'Üye sayısına göre azalan', value: 'members_desc', emoji: `${EMOJIS.CHART}`, default: session.sort === 'members_desc' },
            { label: 'Üye sayısına göre artan', value: 'members_asc', emoji: `${EMOJIS.TREND_DOWN}`, default: session.sort === 'members_asc' },
        ]);

    container.addActionRowComponents(
        new ActionRowBuilder<any>().addComponents(sortSelect)
    );

    // ─── SAYFALAMA ───
    const page = session.currentPage;
    const isFirst = page === 0;
    const isLast = page >= totalPages - 1;

    const paginationRow = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId('rp_first')
            .setEmoji(`${EMOJIS.FIRST}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isFirst),
        new ButtonBuilder()
            .setCustomId('rp_prev')
            .setEmoji(`${EMOJIS.LEFT}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isFirst),
        new ButtonBuilder()
            .setCustomId('rp_page')
            .setLabel(`Sayfa ${page + 1}/${totalPages}`)
            .setStyle(ButtonStyle.Primary)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId('rp_next')
            .setEmoji(`${EMOJIS.RIGHT}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isLast),
        new ButtonBuilder()
            .setCustomId('rp_last')
            .setEmoji(`${EMOJIS.LAST}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isLast),
    );

    container.addActionRowComponents(paginationRow);

    // ─── ALT BUTONLAR ───
    const closeRow = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId('rp_stats')
            .setLabel('İzin İstatistikleri')
            .setEmoji(`${EMOJIS.CHART}`)
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('rp_close')
            .setLabel('Paneli Kapat')
            .setEmoji(`${EMOJIS.ERROR}`)
            .setStyle(ButtonStyle.Danger),
    );

    container.addActionRowComponents(closeRow);

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [], repliedUser: false },
    };
}

// ═══════════════════════════════════════════════════════
// İZİN İSTATİSTİKLERİ PANELİ
// ═══════════════════════════════════════════════════════

const PERM_EMOJIS = {
    Administrator: '<:kral:1522213023266246666>',
    ViewChannel: '👁️',
    CreateGuildExpressions: `${EMOJIS.getEmoji('MASK')}`,
    CreateInstantInvite: `${EMOJIS.getEmoji('LINK')}`,
    ChangeNickname: `${EMOJIS.getEmoji('TAG')}`,
    AddReactions: `${EMOJIS.getEmoji('PLUS')}`,
    SendMessages: `${EMOJIS.getEmoji('CHAT')}`,
    EmbedLinks: `${EMOJIS.getEmoji('LINK')}`,
    AttachFiles: `${EMOJIS.getEmoji('IMAGE')}`,
    ReadMessageHistory: '📄',
    MentionEveryone: '📢',
    ManageGuild: `${EMOJIS.getEmoji('SETTINGS')}`,
    ManageRoles: `${EMOJIS.getEmoji('SHIELD')}`,
    ManageChannels: `${EMOJIS.getEmoji('FOLDER')}`,
    KickMembers: '👢',
    BanMembers: `${EMOJIS.getEmoji('HAMMER')}`,
    ManageMessages: `${EMOJIS.getEmoji('TRASH')}`,
    ModerateMembers: `${EMOJIS.getEmoji('HOURGLASS')}`,
    DEFAULT: '🔹'
};

function buildStatsPanel(guild: any, session: any) {
    const { PERMISSION_NAMES } = require('./rolePermissions');
    
    let allRoles = guild.roles.cache.filter((r: any) => r.id !== guild.id);
    allRoles = Array.from(allRoles.values());
    
    const permStats: { key: string; name: string; roleCount: number; memberCount: number }[] = [];
    for (const [permKey, permName] of Object.entries(PERMISSION_NAMES)) {
        const flag = (PermissionsBitField.Flags as Record<string, bigint>)[permKey];
        if (!flag) continue;

        let roleCount = 0;
        let membersSet = new Set();
        
        for (const role of allRoles) {
            if (role.permissions.has(flag)) {
                roleCount++;
                for (const member of role.members.values()) {
                    membersSet.add(member.id);
                }
            }
        }
        
        if (roleCount > 0) {
            permStats.push({
                key: permKey,
                name: String(permName),
                roleCount,
                memberCount: membersSet.size
            });
        }
    }
    
    permStats.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    
    const PERMS_PER_PAGE = 8;
    const totalPages = Math.max(1, Math.ceil(permStats.length / PERMS_PER_PAGE));
    
    if (session.statsPage >= totalPages) session.statsPage = totalPages - 1;
    if (session.statsPage < 0) session.statsPage = 0;
    
    const start = session.statsPage * PERMS_PER_PAGE;
    const pagePerms = permStats.slice(start, start + PERMS_PER_PAGE);
    
    const container = new ContainerBuilder();
    
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${EMOJIS.getEmoji('CHART')} İzin İstatistikleri`)
    );
    
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
    
    if (pagePerms.length === 0) {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent('> Hiçbir role atanmış izin bulunamadı.')
        );
    } else {
        for (const stat of pagePerms) {
            const emoji = (PERM_EMOJIS as Record<string, string>)[stat.key] || PERM_EMOJIS.DEFAULT;
            const content = `${emoji} **${stat.name}**\n> @ Rol Sayısı ${stat.roleCount} ${EMOJIS.getEmoji('USERS')} Üye Sayısı: ${stat.memberCount}`;
            
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(content)
            );
        }
    }
    
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
    
    const page = session.statsPage;
    const isFirst = page === 0;
    const isLast = page >= totalPages - 1;

    const paginationRow = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId('rp_stats_first')
            .setEmoji(`${EMOJIS.FIRST}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isFirst),
        new ButtonBuilder()
            .setCustomId('rp_stats_prev')
            .setEmoji(`${EMOJIS.LEFT}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isFirst),
        new ButtonBuilder()
            .setCustomId('rp_stats_page')
            .setLabel(`Sayfa ${page + 1}/${totalPages}`)
            .setStyle(ButtonStyle.Primary)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId('rp_stats_next')
            .setEmoji(`${EMOJIS.RIGHT}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isLast),
        new ButtonBuilder()
            .setCustomId('rp_stats_last')
            .setEmoji(`${EMOJIS.LAST}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isLast),
    );
    container.addActionRowComponents(paginationRow);
    
    const closeRow = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId('rp_back')
            .setLabel('Rollere Dön')
            .setEmoji(`${EMOJIS.BACK}`)
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId('rp_close')
            .setLabel('Paneli Kapat')
            .setEmoji(`${EMOJIS.ERROR}`)
            .setStyle(ButtonStyle.Danger),
    );
    container.addActionRowComponents(closeRow);
    
    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [], repliedUser: false },
    };
}

/**
 * Ana paneli (roles veya stats) oluşturur.
 */
function buildPanel(guild: any, session: any) {
    if (session.view === 'stats') {
        return buildStatsPanel(guild, session);
    }
    return buildRolesPanel(guild, session);
}

// ═══════════════════════════════════════════════════════
// ROL DETAY PANELİ (Ephemeral)
// ═══════════════════════════════════════════════════════

/**
 * Bir rolün detaylı bilgilerini ephemeral olarak gösterir.
 */
function buildRoleDetail(role: any, guild: any, interactionUser: any) {
    const memberCount = role.members.size;
    const createdTimestamp = Math.floor(role.createdTimestamp / 1000);
    const hexColor = role.hexColor === '#000000' ? '#99AAB5' : role.hexColor;
    
    // İzinler
    let permsDisplay = '';
    if (role.permissions.has(PermissionsBitField.Flags.Administrator)) {
        permsDisplay = '<:kral:1522213023266246666> Yönetici';
    } else {
        const totalPerms = Object.keys(PermissionsBitField.Flags).length;
        const allowedPerms = role.permissions.toArray().length;
        const deniedPerms = totalPerms - allowedPerms;
        permsDisplay = `${EMOJIS.getEmoji('DOT_GREEN')} ${allowedPerms} 🔘 ${deniedPerms}`;
    }

    // Üye İstatistikleri
    const online = role.members.filter((m: any) => m.presence?.status === 'online').size;
    const idle = role.members.filter((m: any) => m.presence?.status === 'idle').size;
    const dnd = role.members.filter((m: any) => m.presence?.status === 'dnd').size;
    const offline = memberCount - (online + idle + dnd);
    const bots = role.members.filter((m: any) => m.user.bot).size;
    const inVoice = role.members.filter((m: any) => m.voice?.channelId).size;

    const memberStats = `🫂 ${memberCount} ${EMOJIS.getEmoji('DOT_GREEN')} ${online} ${EMOJIS.getEmoji('DOT_YELLOW')} ${idle} ${EMOJIS.getEmoji('DOT_RED')} ${dnd} ⚪ ${offline} ${EMOJIS.getEmoji('BOT')} ${bots} ${EMOJIS.getEmoji('VOICE')} ${inVoice}`;

    const infoEmbed = new EmbedBuilder()
        .setColor(role.color || 0x2B2D31)
        .setAuthor({ name: `${role.name} isimli rolün bilgileri.` })
        .addFields(
            { name: 'Rolün Adı:', value: `🏷️ <@&${role.id}>`, inline: true },
            { name: 'Rolün Rengi:', value: `🎨 ${hexColor}`, inline: true },
            { name: '\u200b', value: '\u200b', inline: true },
            { name: 'Rolün Ekleniş Tarihi:', value: `${EMOJIS.CALENDAR} <t:${createdTimestamp}:R>`, inline: true },
            { name: 'Rolün İzinleri:', value: permsDisplay, inline: true },
            { name: '\u200b', value: '\u200b', inline: true },
            { name: 'Rolün ID\'si:', value: `${EMOJIS.ID} **${role.id}**`, inline: false },
            { name: 'Role Sahip Üyeler:', value: memberStats, inline: false }
        )
        .setFooter({
            text: `Sorgulayan: ${interactionUser ? interactionUser.tag : 'Sistem'} | Son güncellenme`,
            iconURL: interactionUser ? interactionUser.displayAvatarURL({ dynamic: true }) : null
        })
        .setTimestamp();

    if (role.iconURL()) {
        infoEmbed.setThumbnail(role.iconURL());
    }

    return {
        embeds: [infoEmbed],
        flags: MessageFlags.Ephemeral,
    };
}

// ═══════════════════════════════════════════════════════
// ETKİLEŞİM YÖNETİCİSİ
// ═══════════════════════════════════════════════════════

/**
 * Roller paneli etkileşimlerini yönetir.
 * interactionCreate event'inden çağrılır.
 */
async function handleInteraction(interaction: any) {
    const customId = interaction.customId;
    const userId = interaction.user.id;
    const guildId = interaction.guild.id;

    // Oturumu kontrol et
    const session = getSession(guildId, userId);

    // ─── ROL GÖRÜNTÜLEME (oturum gerekmez, sadece sahiplik kontrolü) ───
    if (customId.startsWith('rp_v:')) {
        // Oturum kontrolü — panel sahibi mi?
        if (!session) {
            return interaction.reply({
                content: `${EMOJIS.LOADING} Bu panelin süresi dolmuş. Lütfen \`/roller\` komutunu tekrar kullanın.`,
                flags: MessageFlags.Ephemeral,
            });
        }

        if (session.ownerId !== userId) {
            return interaction.reply({
                content: `${EMOJIS.ERROR} Bu panel sana ait değil.`,
                flags: MessageFlags.Ephemeral,
            });
        }

        const roleId = customId.split(':')[1];
        const role = interaction.guild.roles.cache.get(roleId);
        if (!role) {
            return interaction.reply({
                content: `${EMOJIS.ERROR} Bu rol artık mevcut değil.`,
                flags: MessageFlags.Ephemeral,
            });
        }

        const detail = buildRoleDetail(role, interaction.guild, interaction.user);
        return interaction.reply(detail);
    }

    // ─── DİĞER TÜM ETKİLEŞİMLER — Oturum ve sahiplik zorunlu ───
    if (!session) {
        return interaction.reply({
            content: `${EMOJIS.LOADING} Bu panelin süresi dolmuş. Lütfen \`/roller\` komutunu tekrar kullanın.`,
            flags: MessageFlags.Ephemeral,
        });
    }

    if (session.ownerId !== userId) {
        return interaction.reply({
            content: `${EMOJIS.ERROR} Bu panel sana ait değil.`,
            flags: MessageFlags.Ephemeral,
        });
    }

    // ─── FİLTRE ───
    if (customId === 'rp_filter' && interaction.isStringSelectMenu()) {
        const newFilter = interaction.values[0];
        updateSession(guildId, userId, { filter: newFilter, currentPage: 0 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    // ─── SIRALAMA ───
    if (customId === 'rp_sort' && interaction.isStringSelectMenu()) {
        const newSort = interaction.values[0];
        updateSession(guildId, userId, { sort: newSort, currentPage: 0 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    // ─── SAYFALAMA ───
    if (customId === 'rp_first') {
        updateSession(guildId, userId, { currentPage: 0 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    if (customId === 'rp_prev') {
        const newPage = Math.max(0, session.currentPage - 1);
        updateSession(guildId, userId, { currentPage: newPage });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    if (customId === 'rp_next') {
        updateSession(guildId, userId, { currentPage: session.currentPage + 1 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    if (customId === 'rp_last') {
        let roles = interaction.guild.roles.cache.filter((r: any) => r.id !== guildId);
        roles = filterRoles(Array.from(roles.values()), session.filter);
        const totalPages = Math.max(1, Math.ceil(roles.length / ROLES_PER_PAGE));
        updateSession(guildId, userId, { currentPage: totalPages - 1 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    // ─── İSTATİSTİK PANELİNE GEÇİŞ ───
    if (customId === 'rp_stats') {
        updateSession(guildId, userId, { view: 'stats', statsPage: 0 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    if (customId === 'rp_back') {
        updateSession(guildId, userId, { view: 'roles' });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    // ─── İSTATİSTİK SAYFALAMA ───
    if (customId === 'rp_stats_first') {
        updateSession(guildId, userId, { statsPage: 0 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    if (customId === 'rp_stats_prev') {
        const newPage = Math.max(0, session.statsPage - 1);
        updateSession(guildId, userId, { statsPage: newPage });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    if (customId === 'rp_stats_next') {
        updateSession(guildId, userId, { statsPage: session.statsPage + 1 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    if (customId === 'rp_stats_last') {
        const { PERMISSION_NAMES } = require('./rolePermissions');
        let allRoles = interaction.guild.roles.cache.filter((r: any) => r.id !== guildId);
        allRoles = Array.from(allRoles.values());
        
        let statCount = 0;
        for (const permKey of Object.keys(PERMISSION_NAMES)) {
            const flag = (PermissionsBitField.Flags as Record<string, bigint>)[permKey];
            if (!flag) continue;
            if (allRoles.some((r: any) => r.permissions.has(flag))) statCount++;
        }
        
        const totalPages = Math.max(1, Math.ceil(statCount / 8));
        updateSession(guildId, userId, { statsPage: totalPages - 1 });
        const updated = getSession(guildId, userId);
        const panel = buildPanel(interaction.guild, updated);
        return interaction.update(panel);
    }

    // ─── KAPAT ───
    if (customId === 'rp_close') {
        deleteSession(guildId, userId);
        try {
            await interaction.message.delete();
        } catch {
            await interaction.update({
                components: [],
                flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
        }
        return;
    }
}

export = {
    buildPanel,
    buildRoleDetail,
    handleInteraction,
    calculateMaxRolesPerPage,
    ROLES_PER_PAGE,
};
