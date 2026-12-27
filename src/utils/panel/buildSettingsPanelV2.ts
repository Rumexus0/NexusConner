// ═══════════════════════════════════════════════════════
// Ayarlar Paneli V2 — Components V2 ile Modern Tasarım
// rolePanel.js tarzında ContainerBuilder + SectionBuilder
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
    ChannelSelectMenuBuilder,
    RoleSelectMenuBuilder,
    UserSelectMenuBuilder,
    ChannelType,
    MessageFlags,
} from 'discord.js';

import db = require('../../handlers/databaseHandler');
import EMOJIS = require('../emojis');

// ═══════════════════════════════════════════════════════
// AYAR TANIMLARI
// ═══════════════════════════════════════════════════════

const SETTINGS_DEFS = [
    { key: 'prefix_enabled', label: 'Prefix', emoji: `${EMOJIS.EDIT}`, category: 'genel', valueKey: 'prefix_value', valueFormat: (v: any) => `\`${v || '.'}\`` },
    { key: 'member_goal_enabled', label: 'Üye Hedef', emoji: `${EMOJIS.TARGET}`, category: 'genel', valueKey: 'member_goal_value', valueFormat: (v: any) => `\`${v}\`` },
    { key: 'nickname_fix_enabled', label: 'İsim Düzeltme', emoji: `${EMOJIS.EDIT}`, category: 'genel' },
    { key: 'auto_role_enabled', label: 'Oto Rol', emoji: `${EMOJIS.BOT}`, category: 'genel', valueKey: 'auto_role_id', valueFormat: (v: any) => v ? `<@&${v}>` : '`Atanmamış`' },
    { key: 'banned_channels_enabled', label: 'Yasaklı Kanallar', emoji: `${EMOJIS.BAN}`, category: 'komut', valueKey: 'banned_channel_ids', valueFormat: (v: any) => { try { return `\`${JSON.parse(v || '[]').length} kanal\``; } catch { return '`0 kanal`'; } } },
    { key: 'banned_commands_enabled', label: 'Yasaklı Komutlar', emoji: `${EMOJIS.BAN}`, category: 'komut', valueKey: 'banned_command_names', valueFormat: (v: any) => { try { return `\`${JSON.parse(v || '[]').length} komut\``; } catch { return '`0 komut`'; } } },
];

const CATEGORIES = {
    all: { label: 'Tüm Ayarlar', emoji: `${EMOJIS.LIST}` },
    genel: { label: 'Genel Ayarlar', emoji: `${EMOJIS.SETTINGS}` },
    komut: { label: 'Komut Ayarları', emoji: `${EMOJIS.SETTINGS}` },
};

const SYSTEM_CATEGORIES = [
    { key: 'genel', label: 'Genel', emoji: `${EMOJIS.SETTINGS}` },
    { key: 'mod', label: 'Moderasyon', emoji: `${EMOJIS.SHIELD}` },
    { key: 'koruma', label: 'Koruma', emoji: `${EMOJIS.LOCK}` },
    { key: 'level', label: 'Level', emoji: `${EMOJIS.TREND}` },
    { key: 'ticket', label: 'Ticket', emoji: `${EMOJIS.TICKET}` },
    { key: 'tepki_rol', label: 'Tepki Rol', emoji: `${EMOJIS.MASK}` },
    { key: 'otorol', label: 'Otorol', emoji: `${EMOJIS.BOT}` },
    { key: 'istatistik', label: 'İstatistik', emoji: `${EMOJIS.CHART}` },
];

// ═══════════════════════════════════════════════════════
// ANA AYARLAR PANELİ
// ═══════════════════════════════════════════════════════

function buildSettingsPanel(guild: any, user: any, filter = 'all') {
    const guildId = guild.id;
    const settings = db.getGuildSettings(guildId);

    let defs = SETTINGS_DEFS;
    if (filter !== 'all') {
        defs = defs.filter(d => d.category === filter);
    }

    const container = new ContainerBuilder();

    // ─── BAŞLIK ───
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## <:nc_settings:1586389513272295495> ${guild.name} — Ayarlar`)
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    // ─── AYAR SATIRLARI ───
    if (defs.length === 0) {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent('> Bu filtreye uyan ayar bulunamadı.')
        );
    } else {
        for (const def of defs) {
            const isEnabled = !!settings[def.key];
            const statusIcon = isEnabled ? '<:nc_success:1586389522743164950>' : '<:nc_error:1586389445400076321>';

            let label = `${statusIcon} **${def.label}**`;
            if (def.valueKey && isEnabled) {
                const rawValue = settings[def.valueKey];
                const formatted = def.valueFormat ? def.valueFormat(rawValue) : rawValue;
                label += ` — ${formatted}`;
            }

            const isManageable = ['banned_channels_enabled', 'banned_commands_enabled', 'nickname_fix_enabled'].includes(def.key);

            let customId = `sp_toggle_${def.key}`;
            let btnLabel = isEnabled ? 'Kapat' : 'Aç';
            let btnStyle = isEnabled ? ButtonStyle.Danger : ButtonStyle.Success;

            if (isManageable) {
                if (def.key === 'nickname_fix_enabled') {
                    customId = 'sp_manage_nicknames';
                    btnLabel = 'Yönet';
                    btnStyle = ButtonStyle.Primary;
                } else {
                    customId = `sp_manage_${def.key.replace('_enabled', '')}`;
                    btnLabel = 'Yönet';
                    btnStyle = ButtonStyle.Primary;
                }
            }

            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(label)
                )
                .setButtonAccessory(
                    new ButtonBuilder()
                        .setCustomId(customId)
                        .setLabel(btnLabel)
                        .setEmoji(def.emoji)
                        .setStyle(btnStyle)
                );

            container.addSectionComponents(section);
        }
    }

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    // ─── FİLTRE DROPDOWN ───
    const filterSelect = new StringSelectMenuBuilder()
        .setCustomId('sp_filter')
        .setPlaceholder('Ayarları filtrele...')
        .addOptions(
            Object.entries(CATEGORIES).map(([key, cat]) => ({
                label: cat.label,
                value: key,
                emoji: cat.emoji,
                default: filter === key,
            }))
        );

    container.addActionRowComponents(
        new ActionRowBuilder<any>().addComponents(filterSelect)
    );

    // ─── SİSTEM KATEGORİ DROPDOWN ───
    const sysCatSelect = new StringSelectMenuBuilder()
        .setCustomId('sp_syscat')
        .setPlaceholder('📂 Sistem Ayarları — Kategori seçin...')
        .addOptions(
            SYSTEM_CATEGORIES.map(cat => ({
                label: cat.label,
                value: cat.key,
                emoji: cat.emoji,
                description: `${cat.label} sistemi ayarlarını görüntüle`,
            }))
        );

    container.addActionRowComponents(
        new ActionRowBuilder<any>().addComponents(sysCatSelect)
    );

    // ─── ALT BUTONLAR ───
    const bottomRow = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId('sp_logs')
            .setLabel('Logları Ayarla')
            .setEmoji(`${EMOJIS.LIST}`)
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId('sp_home')
            .setLabel('Ana Panel')
            .setEmoji('🏠')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('sp_close')
            .setLabel('Kapat')
            .setEmoji(`${EMOJIS.ERROR}`)
            .setStyle(ButtonStyle.Danger),
    );

    container.addActionRowComponents(bottomRow);

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

// ═══════════════════════════════════════════════════════
// SİSTEM KATEGORİ DETAY PANELİ (İNTERAKTİF)
// ═══════════════════════════════════════════════════════

function buildSystemCategoryPanel(guild: any, user: any, category: string) {
    const guildId = guild.id;
    const container = new ContainerBuilder();

    const catInfo = SYSTEM_CATEGORIES.find((c: any) => c.key === category);
    const catTitle = catInfo ? `${catInfo.emoji} ${catInfo.label}` : '❓ Bilinmeyen';

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${catTitle} Sistemi`)
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    const extraButtons = [];

    switch (category) {
        case 'genel': {
            const settings = db.getGuildSettings(guildId);
            const lines = [
                `${EMOJIS.EDIT} **Prefix:** ${settings.prefix_enabled ? `<:nc_success:1586389522743164950> Aktif — \`${settings.prefix_value || '.'}\`` : `${EMOJIS.ERROR} Deaktif`}`,
                `${EMOJIS.TARGET} **Üye Hedef:** ${settings.member_goal_enabled ? `<:nc_success:1586389522743164950> Aktif — \`${settings.member_goal_value}\`` : `${EMOJIS.ERROR} Deaktif`}`,
                `${EMOJIS.EDIT} **İsim Düzeltme:** ${settings.nickname_fix_enabled ? `${EMOJIS.SUCCESS} Aktif` : `${EMOJIS.ERROR} Deaktif`}`,
                `${EMOJIS.BOT} **Oto Rol:** ${settings.auto_role_enabled ? `<:nc_success:1586389522743164950> Aktif — ${settings.auto_role_id ? `<@&${settings.auto_role_id}>` : '\`Atanmamış\`'}` : `${EMOJIS.ERROR} Deaktif`}`,
            ];
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lines.join('\n'))
            );
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent('> <:nc_idea:1586389468200308737> *Bu ayarlar ana ayarlar panelinden yönetilebilir.*')
            );
            break;
        }

        case 'mod': {
            let muteRoleId = null, muteLogId = null, jailRoleId = null;
            try {
                const muteSettings = db.getMuteSettings(guildId);
                if (muteSettings) {
                    muteRoleId = muteSettings.mute_role_id;
                    muteLogId = muteSettings.log_channel_id;
                }
            } catch (e) {}
            try {
                const jailRole = db.getJailRole(guildId);
                if (jailRole) jailRoleId = jailRole.role_id;
            } catch (e) {}

            let activeMutes = 0, activeJails = 0;
            try { activeMutes = db.db.prepare(`SELECT COUNT(*) as c FROM mute_infractions WHERE guild_id = ? AND active = 1`).get(guildId)?.c || 0; } catch (e) {}
            try { activeJails = db.db.prepare(`SELECT COUNT(*) as c FROM jail WHERE guild_id = ? AND active = 1`).get(guildId)?.c || 0; } catch (e) {}

            const lines = [
                `${EMOJIS.MUTE} **Mute Rolü:** ${muteRoleId ? `<@&${muteRoleId}>` : '\`Ayarlanmamış\`'}`,
                `${EMOJIS.LIST} **Mute Log:** ${muteLogId ? `<#${muteLogId}>` : '\`Ayarlanmamış\`'}`,
                `⛓️ **Jail Rolü:** ${jailRoleId ? `<@&${jailRoleId}>` : '\`Ayarlanmamış\`'}`,
                `${EMOJIS.CHART} **Aktif Cezalar:** ${EMOJIS.MUTE} Mute: **${activeMutes}** | ⛓️ Jail: **${activeJails}**`,
            ];
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lines.join('\n'))
            );

            container.addSeparatorComponents(
                new SeparatorBuilder().setDivider(true)
            );

            // Mute rolü seçme
            const muteRoleSelect = new RoleSelectMenuBuilder()
                .setCustomId('sp_sys_mod_mute_role')
                .setPlaceholder('🔇 Mute rolünü seçin...');
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(muteRoleSelect)
            );

            // Mute log kanalı seçme
            const muteChannelSelect = new ChannelSelectMenuBuilder()
                .setCustomId('sp_sys_mod_mute_channel')
                .setPlaceholder('📋 Mute log kanalını seçin...')
                .addChannelTypes(ChannelType.GuildText);
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(muteChannelSelect)
            );

            // Jail rolü seçme
            const jailRoleSelect = new RoleSelectMenuBuilder()
                .setCustomId('sp_sys_mod_jail_role')
                .setPlaceholder('⛓️ Jail rolünü seçin...');
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(jailRoleSelect)
            );
            break;
        }

        case 'koruma': {
            let korumaEnabled = false, korumaLog = null, whitelistCount = 0;
            try {
                const korumaSettings = db.getKorumaSettings(guildId);
                if (korumaSettings) {
                    korumaEnabled = !!korumaSettings.enabled;
                    korumaLog = korumaSettings.log_channel_id;
                }
                whitelistCount = db.db.prepare(`SELECT COUNT(*) as c FROM koruma_izinli WHERE guild_id = ?`).get(guildId)?.c || 0;
            } catch (e) {}

            const lines = [
                `🔐 **Durum:** ${korumaEnabled ? `${EMOJIS.SUCCESS} Aktif` : `${EMOJIS.ERROR} Deaktif`}`,
                `${EMOJIS.LIST} **Log Kanalı:** ${korumaLog ? `<#${korumaLog}>` : '\`Atanmamış\`'}`,
                `${EMOJIS.EDIT} **İzinli Liste:** **${whitelistCount}** kayıt`,
            ];
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lines.join('\n'))
            );

            container.addSeparatorComponents(
                new SeparatorBuilder().setDivider(true)
            );

            // Log kanalı seçme
            const korumaChannelSelect = new ChannelSelectMenuBuilder()
                .setCustomId('sp_sys_koruma_channel')
                .setPlaceholder('📋 Koruma log kanalını seçin...')
                .addChannelTypes(ChannelType.GuildText);
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(korumaChannelSelect)
            );

            extraButtons.push(
                new ButtonBuilder()
                    .setCustomId('sp_sys_toggle_koruma')
                    .setLabel(korumaEnabled ? 'Korumayı Kapat' : 'Korumayı Aç')
                    .setEmoji(korumaEnabled ? `${EMOJIS.ERROR}` : `${EMOJIS.SUCCESS}`)
                    .setStyle(korumaEnabled ? ButtonStyle.Danger : ButtonStyle.Success)
            );
            break;
        }

        case 'level': {
            const levelSettings = db.getLevelSettings(guildId);
            const levelRoles = db.getLevelRoles(guildId);
            const isEnabled = !!(levelSettings?.enabled);
            const announceChannel = levelSettings?.announce_channel_id;

            const statusLines = [
                `🔌 **Durum:** ${isEnabled ? `${EMOJIS.SUCCESS} Aktif` : `${EMOJIS.ERROR} Pasif`}`,
                `📢 **Duyuru Kanalı:** ${announceChannel ? `<#${announceChannel}>` : '\`Ayarlanmamış\`'}`,
            ];
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(statusLines.join('\n'))
            );

            // Level rolleri listesi
            const roleEntries = Object.entries(levelRoles).sort((a, b) => parseInt(a[0]) - parseInt(b[0]));
            let rolesText = '### 🏅 Level Rolleri\n';
            if (roleEntries.length > 0) {
                rolesText += roleEntries.map(([level, roleId]) => `Level **${level}** → <@&${roleId}>`).join('\n');
            } else {
                rolesText += '> *Henüz level rolü ayarlanmamış*';
            }
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(rolesText)
            );

            container.addSeparatorComponents(
                new SeparatorBuilder().setDivider(true)
            );

            // Duyuru kanalı seçme
            const levelChannelSelect = new ChannelSelectMenuBuilder()
                .setCustomId('sp_sys_level_channel')
                .setPlaceholder('📢 Level duyuru kanalını seçin...')
                .addChannelTypes(ChannelType.GuildText);
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(levelChannelSelect)
            );

            // Mevcut rolleri silme menüsü
            if (roleEntries.length > 0) {
                const roleDeleteSelect = new StringSelectMenuBuilder()
                    .setCustomId('sp_sys_level_role_select')
                    .setPlaceholder('🗑️ Silmek istediğiniz level rolünü seçin...')
                    .addOptions(
                        roleEntries.slice(0, 25).map(([level, roleId]) => ({
                            label: `Level ${level}`,
                            value: level,
                            description: `Level ${level} rolünü kaldır`,
                            emoji: `${EMOJIS.TROPHY}`
                        }))
                    );
                container.addActionRowComponents(
                    new ActionRowBuilder<any>().addComponents(roleDeleteSelect)
                );
            }

            // Rol Ekleme için Rol Seçimi
            const roleAddSelect = new RoleSelectMenuBuilder()
                .setCustomId('sp_sys_level_add_role_select')
                .setPlaceholder('➕ Yeni bir level rolü eklemek için seçin...');
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(roleAddSelect)
            );

            extraButtons.push(
                new ButtonBuilder()
                    .setCustomId('sp_sys_toggle_level')
                    .setLabel(isEnabled ? 'Sistemi Kapat' : 'Sistemi Aç')
                    .setEmoji(isEnabled ? `${EMOJIS.ERROR}` : `${EMOJIS.SUCCESS}`)
                    .setStyle(isEnabled ? ButtonStyle.Danger : ButtonStyle.Success)
            );
            break;
        }

        case 'ticket': {
            const ticketDb = require('../../handlers/ticketHandler');
            const panels = ticketDb.getPanels(guildId);
            const firstPanel = panels.length > 0 ? panels[0] : null;
            
            const ticketLog = firstPanel?.log_channel_id || null;
            const ticketTranscript = firstPanel?.transcript_channel_id || null;

            const lines = [
                `${EMOJIS.LIST} **Log Kanalı:** ${ticketLog ? `<#${ticketLog}>` : '\`Atanmamış\`'}`,
                `📄 **Transcript Kanalı:** ${ticketTranscript ? `<#${ticketTranscript}>` : '\`Atanmamış\`'}`,
                `${EMOJIS.IDEA} **Panel Yönetimi:** \`/ticket-setup\` komutu ile paneli yapılandırabilirsiniz.`,
            ];
            if (panels.length === 0) {
                lines.push(`\n> ${EMOJIS.WARN} *Şu an sunucuda kurulu bir ticket paneli yok. Önce komut ile panel kurun!*`);
            }
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lines.join('\n'))
            );

            container.addSeparatorComponents(
                new SeparatorBuilder().setDivider(true)
            );

            // Ticket log kanalı seçme
            const ticketChannelSelect = new ChannelSelectMenuBuilder()
                .setCustomId('sp_sys_ticket_channel')
                .setPlaceholder('📋 Ticket log kanalını seçin...')
                .addChannelTypes(ChannelType.GuildText);
            
            // Ticket transcript kanalı seçme
            const ticketTranscriptSelect = new ChannelSelectMenuBuilder()
                .setCustomId('sp_sys_ticket_transcript')
                .setPlaceholder('📄 Ticket transcript kanalını seçin...')
                .addChannelTypes(ChannelType.GuildText);

            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(ticketChannelSelect)
            );
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(ticketTranscriptSelect)
            );
            break;
        }

        case 'tepki_rol': {
            let tepkiRolCount = 0;
            try {
                tepkiRolCount = db.db.prepare(`SELECT COUNT(*) as c FROM tepki_rol_mesajlar WHERE guild_id = ?`).get(guildId)?.c || 0;
            } catch (e) {}

            const lines = [
                `${EMOJIS.EDIT} **Aktif Mesaj:** **${tepkiRolCount}** tepki rol mesajı`,
                `${EMOJIS.IDEA} **Ayar:** \`/tepki-rol\` komutu ile yapılandırın.`,
            ];
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lines.join('\n'))
            );
            break;
        }

        case 'otorol': {
            let otorolRoleId = null;
            try {
                const otorolData = db.getOtoRol(guildId);
                if (otorolData) otorolRoleId = otorolData.role_id;
            } catch (e) {}

            const settings = db.getGuildSettings(guildId);
            const isEnabled = !!(settings?.auto_role_enabled);

            const lines = [
                `🔌 **Durum:** ${isEnabled ? `${EMOJIS.SUCCESS} Aktif` : `${EMOJIS.ERROR} Deaktif`}`,
                `${EMOJIS.MASK} **Rol:** ${otorolRoleId ? `<@&${otorolRoleId}>` : '\`Atanmamış\`'}`,
            ];
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lines.join('\n'))
            );

            container.addSeparatorComponents(
                new SeparatorBuilder().setDivider(true)
            );

            // Otorol rolü seçme
            const otorolRoleSelect = new RoleSelectMenuBuilder()
                .setCustomId('sp_sys_otorol_role')
                .setPlaceholder('🎭 Otorol rolünü seçin...');
            container.addActionRowComponents(
                new ActionRowBuilder<any>().addComponents(otorolRoleSelect)
            );

            extraButtons.push(
                new ButtonBuilder()
                    .setCustomId('sp_sys_toggle_otorol')
                    .setLabel(isEnabled ? 'Sistemi Kapat' : 'Sistemi Aç')
                    .setEmoji(isEnabled ? `${EMOJIS.ERROR}` : `${EMOJIS.SUCCESS}`)
                    .setStyle(isEnabled ? ButtonStyle.Danger : ButtonStyle.Success)
            );
            break;
        }

        case 'istatistik': {
            let statsInfo = '`Yapılandırılmamış`';
            try {
                const statsData = db.db.prepare(`SELECT * FROM server_stats WHERE guild_id = ?`).get(guildId);
                if (statsData) {
                    const parts = [];
                    if (statsData.member_channel_id) parts.push(`${EMOJIS.USERS} Üye: <#${statsData.member_channel_id}>`);
                    if (statsData.status_channel_id) parts.push(`${EMOJIS.DOT_GREEN} Durum: <#${statsData.status_channel_id}>`);
                    statsInfo = parts.length > 0 ? parts.join('\n') : '`Kanallar ayarlanmamış`';
                }
            } catch (e) {}

            const lines = [
                `${EMOJIS.TREND} **Kanallar:**\n${statsInfo}`,
                `${EMOJIS.IDEA} **Ayar:** \`/istatistik\` komutu ile yapılandırın.`,
            ];
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lines.join('\n'))
            );
            break;
        }

        default: {
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent('> Bu kategori henüz yapılandırılmamış.')
            );
        }
    }

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    // ─── ALT BUTONLAR ───
    const bottomRow = new ActionRowBuilder<any>().addComponents(
        ...extraButtons,
        new ButtonBuilder()
            .setCustomId('sp_back')
            .setLabel('Ayarlara Dön')
            .setEmoji('↩️')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('sp_home')
            .setLabel('Ana Panel')
            .setEmoji('🏠')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('sp_close')
            .setLabel('Kapat')
            .setEmoji(`${EMOJIS.ERROR}`)
            .setStyle(ButtonStyle.Danger),
    );

    container.addActionRowComponents(bottomRow);

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

// ═══════════════════════════════════════════════════════
// YASAKLI SİSTEMLER DETAY PANELİ
// ═══════════════════════════════════════════════════════

function buildBannedListPanel(guild: any, user: any, type: string, selectedCmdName: string | null = null) {
    const guildId = guild.id;
    const settings = db.getGuildSettings(guildId);
    
    const container = new ContainerBuilder();
    
    let isEnabled = false;
    let list = [];
    let title = '';
    
    if (type === 'channels') {
        isEnabled = settings.banned_channels_enabled;
        title = '<:nc_block:1586817930530652272> Yasaklı Kanallar';
        try { list = JSON.parse(settings.banned_channel_ids || '[]'); } catch (e) {}
    } else {
        isEnabled = settings.banned_commands_enabled;
        title = '<:nc_block:1586817930530652272> Yasaklı Komutlar';
        // /komut-ayarla sistemi ile entegrasyon: Yasaklı komutlar artık command_settings tablosunda enabled=0 olanlardır.
        const commandSettings = db.getAllCommandSettings(guildId);
        list = commandSettings.filter((cmd: any) => cmd.enabled === 0).map((cmd: any) => ({
            name: cmd.command_name,
            mode: 'blacklist',
            channels: []
        }));
    }

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${title}`)
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );
    // Kanallar için toggle hâlâ geçerli, komutlar artık her zaman aktif (command_settings üzerinden)
    let statusText;
    if (type === 'channels') {
        statusText = isEnabled ? `${EMOJIS.SUCCESS} **Durum:** Aktif` : `${EMOJIS.ERROR} **Durum:** Kapalı (Etkisiz)`;
    } else {
        statusText = `${EMOJIS.SUCCESS} **Durum:** Aktif\n> Yasaklı komutlar \`/komut-ayarla\` sistemi ile entegre çalışır.`;
    }
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(statusText)
    );
    
    if (type === 'cmds' && selectedCmdName) {
        const cmdData = list.find((c: any) => c.name === selectedCmdName);
        if (!cmdData) return buildBannedListPanel(guild, user, 'cmds');
        
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### <:nc_settings:1586389513272295495> \`/${selectedCmdName}\` Komutu\n**Durum:** <:nc_block:1586817930530652272> Yasaklı (Devre Dışı)\n\n> Bu komutu yasaklılar listesinden kaldırmak için aşağıdaki butonu kullanabilirsiniz.\n> Daha detaylı kanal/rol ayarları için \`/komut-ayarla\` komutunu kullanabilirsiniz.`)
        );
        
        const bottomRow = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder()
                .setCustomId(`sp_bcmd_del_${selectedCmdName}`)
                .setLabel('Yasağı Kaldır')
                .setEmoji(`${EMOJIS.SUCCESS}`)
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`sp_manage_banned_commands`)
                .setLabel('Geri')
                .setEmoji('↩️')
                .setStyle(ButtonStyle.Secondary)
        );
        container.addActionRowComponents(bottomRow);
        
        return {
            components: [container],
            flags: MessageFlags.IsComponentsV2,
        };
    }
    
    let listText = '';
    let exemptRolesText = '';
    
    if (list.length === 0) {
        listText = '> *Bu listeye henüz bir öğe eklenmemiş.*';
    } else {
        if (type === 'channels') {
            listText = list.map((id: any) => `<#${id}>`).join('\n');
            let exemptRoles = [];
            try { exemptRoles = JSON.parse(settings.banned_channel_exempt_roles || '[]'); } catch (e) {}
            if (exemptRoles.length > 0) {
                exemptRolesText = `\n\n### <:nc_shield:1586389516501909554> Muaf Roller:\n` + exemptRoles.map((id: any) => `<@&${id}>`).join('\n');
            } else {
                exemptRolesText = `\n\n### <:nc_shield:1586389516501909554> Muaf Roller:\n> *Muaf rol ayarlanmamış.*`;
            }
        } else {
            listText = list.map((cmd: any) => `<:nc_block:1586817930530652272> \`/${cmd.name}\` — Devre Dışı`).join('\n');
        }
    }
    
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`### Güncel Liste:\n${listText}${exemptRolesText}`)
    );
    
    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    if (type === 'channels') {
        const channelSelect = new ChannelSelectMenuBuilder()
            .setCustomId('sp_banned_channel_select')
            .setPlaceholder('Eklemek/Çıkarmak için kanal seçin (Toggle)')
            .setMinValues(1)
            .setMaxValues(15)
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildAnnouncement);
            
        const roleSelect = new RoleSelectMenuBuilder()
            .setCustomId('sp_banned_role_select')
            .setPlaceholder('Yasaklardan muaf olacak rolleri seçin (Toggle)')
            .setMinValues(1)
            .setMaxValues(10);
            
        container.addActionRowComponents(
            new ActionRowBuilder<any>().addComponents(channelSelect)
        );
        container.addActionRowComponents(
            new ActionRowBuilder<any>().addComponents(roleSelect)
        );
    } else if (type === 'cmds' && list.length > 0) {
        const cmdSelect = new StringSelectMenuBuilder()
            .setCustomId('sp_bcmd_select')
            .setPlaceholder('Düzenlemek için bir komut seçin')
            .addOptions(
                list.slice(0, 25).map((cmd: any) => ({
                    label: `/${cmd.name}`,
                    value: cmd.name,
                    description: `${cmd.mode === 'whitelist' ? 'Whitelist' : 'Blacklist'} | ${(cmd.channels || []).length} kanal`
                }))
            );
        container.addActionRowComponents(
            new ActionRowBuilder<any>().addComponents(cmdSelect)
        );
    }

    const toggleKey = type === 'channels' ? 'banned_channels_enabled' : 'banned_commands_enabled';
    const bottomRow = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId(`sp_toggle_${toggleKey}`)
            .setLabel(isEnabled ? 'Sistemi Kapat' : 'Sistemi Aç')
            .setEmoji(isEnabled ? `${EMOJIS.ERROR}` : `${EMOJIS.SUCCESS}`)
            .setStyle(isEnabled ? ButtonStyle.Danger : ButtonStyle.Success)
    );
    
    if (type === 'cmds') {
        bottomRow.addComponents(
            new ButtonBuilder()
                .setCustomId('sp_manage_cmds_modal')
                .setLabel('Yeni Komut Ekle/Çıkar')
                .setEmoji('➕')
                .setStyle(ButtonStyle.Primary)
        );
    }
    
    bottomRow.addComponents(
        new ButtonBuilder()
            .setCustomId('sp_back')
            .setLabel('Ayarlara Dön')
            .setEmoji('↩️')
            .setStyle(ButtonStyle.Secondary)
    );
    
    container.addActionRowComponents(bottomRow);

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

// ═══════════════════════════════════════════════════════
// İSİM DÜZELTME DETAY PANELİ
// ═══════════════════════════════════════════════════════

function buildNicknameFixPanel(guild: any, user: any, selectedUsers: string[] = []) {
    const guildId = guild.id;
    const settings = db.getGuildSettings(guildId);
    
    const container = new ContainerBuilder();
    
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## <:nc_edit:1586389441751031899> İsim Düzeltme (Takma Ad Sıfırlama)`)
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    const nicknameCount = guild.members.cache.filter((m: any) => m.nickname !== null && !m.user.bot).size;

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`Şu anda sunucuda **${nicknameCount}** kişinin özel takma adı (nickname) bulunuyor.\n\nAşağıdan özel olarak isimlerini sıfırlamak istediğiniz kullanıcıları seçebilir veya tüm sunucudaki isimleri tek tıkla orijinal Discord kullanıcı adına çevirebilirsiniz.`)
    );

    // Kullanıcı seçme menüsü
    const userSelect = new UserSelectMenuBuilder()
        .setCustomId('sp_nick_select_users')
        .setPlaceholder('Düzeltilecek kullanıcıları seçin...')
        .setMinValues(1)
        .setMaxValues(25);

    // Seçilenler bilgisi
    if (selectedUsers && selectedUsers.length > 0) {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`\n> <:nc_target:1586389526111330527> Seçilen kullanıcı sayısı: **${selectedUsers.length}**`)
        );
    }

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    container.addActionRowComponents(
        new ActionRowBuilder<any>().addComponents(userSelect)
    );

    // Alt Butonlar
    const bottomRow1 = new ActionRowBuilder<any>();
    
    if (selectedUsers && selectedUsers.length > 0) {
        bottomRow1.addComponents(
            new ButtonBuilder()
                .setCustomId('sp_nick_reset_selected')
                .setLabel('Seçili Kullanıcıları Düzelt')
                .setEmoji(`${EMOJIS.SUCCESS}`)
                .setStyle(ButtonStyle.Success)
        );
    }

    bottomRow1.addComponents(
        new ButtonBuilder()
            .setCustomId('sp_nick_reset_all')
            .setLabel('Tüm Sunucuyu Düzelt')
            .setEmoji(`${EMOJIS.WARN}`)
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId('sp_back')
            .setLabel('Ayarlara Dön')
            .setEmoji('↩️')
            .setStyle(ButtonStyle.Secondary)
    );

    container.addActionRowComponents(bottomRow1);

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

export = {
    buildSettingsPanel,
    buildSystemCategoryPanel,
    buildBannedListPanel,
    buildNicknameFixPanel,
    SETTINGS_DEFS,
    CATEGORIES,
    SYSTEM_CATEGORIES,
};
