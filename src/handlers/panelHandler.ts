import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, ChannelSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits, MessageFlags } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('./databaseHandler');
import buildInfoEmbed = require('../utils/panel/buildInfoEmbed');
import buildSettingsEmbed = require('../utils/panel/buildSettingsEmbed');
import { buildLogSettingsEmbed, LOG_TYPES } from '../utils/panel/buildLogSettingsEmbed';
import { buildSystemMenuEmbed, buildSystemCategoryEmbed } from '../utils/panel/buildSystemMenuEmbed';
import { 
    buildSettingsPanel, 
    buildSystemCategoryPanel,
    buildBannedListPanel,
    buildNicknameFixPanel
} from '../utils/panel/buildSettingsPanelV2';

const nicknameSelectionCache = new Map();
import checkPanelPermission = require('../utils/panel/checkPanelPermission');

/**
 * Merkezi Panel Etkileşim Yöneticisi
 * Tüm panel_, settings_, log_panel_, sys_ prefix'li etkileşimleri yönetir
 */

async function safeUpdate(interaction: any, data: any) {
    try {
        await interaction.update(data);
    } catch (error: any) {
        // Hata kodunu gevşek olarak kontrol ediyoruz (bazı durumlarda string gelebilir)
        if (error.code == 50035 || error.code == 50006 || error.code == 10008) {
            try {
                // Eski mesajı sil
                await interaction.message.delete().catch(() => {});
                
                // Eğer etkileşime henüz yanıt verilmediyse
                if (!interaction.replied && !interaction.deferred) {
                    // Normal interaction.reply() kullanırsak, Discord silinmiş mesaja yanıt vermeye çalışır 
                    // ve "Mesaj yüklenemedi" görsel hatası oluşturur. 
                    // Bunu aşmak için doğrudan webhook ile yeni bir mesaj oluşturuyoruz.
                    
                    await interaction.deferUpdate().catch(() => {}); // Önce etkileşimi başarılı göster
                    
                    const { Routes } = require('discord.js');
                    const rawData = {
                        components: data.components,
                        flags: data.flags,
                        content: data.content,
                        embeds: data.embeds
                    };
                    
                    // Webhook üzerinden mesaj gönder (orijinal mesaja bağlı olmayan bağımsız mesaj)
                    await interaction.client.rest.post(
                        Routes.webhook(interaction.applicationId, interaction.token),
                        {
                            body: rawData,
                            auth: false
                        }
                    );
                } else {
                    await interaction.channel.send(data);
                }
            } catch (fallbackError: any) {
                console.error('safeUpdate fallback failed:', fallbackError);
            }
        } else {
            console.error('safeUpdate error:', error);
            try {
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.deferUpdate().catch(() => {});
                }
            } catch (e: any) {}
        }
    }
}

async function handleInteraction(interaction: any) {
    const customId = interaction.customId || '';

    // ═══════════════════════════════════════════════════════
    // MODAL SUBMIT İŞLEMLERİ
    // ═══════════════════════════════════════════════════════
    if (interaction.isModalSubmit()) {
        return handleModalSubmit(interaction, customId);
    }

    // ═══════════════════════════════════════════════════════
    // CHANNEL SELECT MENU İŞLEMLERİ
    // ═══════════════════════════════════════════════════════
    if (interaction.isChannelSelectMenu()) {
        return handleChannelSelect(interaction, customId);
    }

    // ═══════════════════════════════════════════════════════
    // STRING SELECT MENU İŞLEMLERİ
    // ═══════════════════════════════════════════════════════
    if (interaction.isStringSelectMenu()) {
        return handleStringSelect(interaction, customId);
    }

    // ═══════════════════════════════════════════════════════
    // BUTON İŞLEMLERİ
    // ═══════════════════════════════════════════════════════
    if (interaction.isButton()) {
        return handleButton(interaction, customId);
    }

    // ═══════════════════════════════════════════════════════
    // ROLE SELECT MENU İŞLEMLERİ
    // ═══════════════════════════════════════════════════════
    if (interaction.isRoleSelectMenu()) {
        return handleRoleSelect(interaction, customId);
    }
}

// ═══════════════════════════════════════════════════════
// ROLE SELECT MENU HANDLER
// ═══════════════════════════════════════════════════════
async function handleRoleSelect(interaction: any, customId: any) {
    const guild = interaction.guild;
    const user = interaction.user;

    // --- SİSTEM AYARLARI ROL SEÇİMLERİ ---
    if (customId === 'sp_sys_mod_mute_role' || customId === 'sp_sys_mod_jail_role' || customId === 'sp_sys_otorol_role') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const guildId = guild.id;
        const roleId = interaction.values[0];
        const db = require('./databaseHandler');

        if (customId === 'sp_sys_mod_mute_role') {
            db.setMuteRole(guildId, roleId);
        } else if (customId === 'sp_sys_mod_jail_role') {
            db.setJailRole(guildId, roleId);
        } else if (customId === 'sp_sys_otorol_role') {
            db.setOtoRol(guildId, roleId);
        }

        const category = customId === 'sp_sys_otorol_role' ? 'otorol' : 'mod';
        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, category);
        
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Rol ayarı kaydedildi.`, flags: 64 });
        return;
    }

    // --- LEVEL SİSTEMİ ROL SEÇME (sp_sys_level_add_role_select) ---
    if (customId === 'sp_sys_level_add_role_select') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const roleId = interaction.values[0];
        
        const modal = new ModalBuilder()
            .setCustomId(`sp_modal_lvlrole_${roleId}`)
            .setTitle('🏅 Level Seçimi');

        const levelInput = new TextInputBuilder()
            .setCustomId('level_input')
            .setLabel('Hangi level için verilecek?')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Örn: 10, 20, 30...')
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder<any>().addComponents(levelInput)
        );

        return interaction.showModal(modal);
    }

    // --- V2 YASAKLI KANAL MUAF ROL SEÇİMİ (sp_banned_role_select) ---
    if (customId === 'sp_banned_role_select') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const guildId = guild.id;
        const db = require('./databaseHandler');
        const settings = db.getGuildSettings(guildId);
        
        let currentRoles = [];
        try {
            currentRoles = JSON.parse(settings.banned_channel_exempt_roles || '[]');
        } catch (e: any) {}

        const selectedRoles = interaction.values;
        
        // Seçilen her rol için: listede varsa çıkar, yoksa ekle (toggle)
        for (const roleId of selectedRoles) {
            if (currentRoles.includes(roleId)) {
                currentRoles = currentRoles.filter((id: any) => id !== roleId);
            } else {
                currentRoles.push(roleId);
            }
        }
        
        db.updateGuildSettingValue(guildId, 'banned_channel_exempt_roles', JSON.stringify(currentRoles), user.id);
        
        const { buildBannedListPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildBannedListPanel(guild, user, 'channels');
        
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Muaf roller güncellendi.`, flags: 64 });
        return;
    }

    // --- SİSTEM AYARLARI ROL SEÇİMLERİ ---
    if (customId === 'sp_sys_mod_mute_role' || customId === 'sp_sys_mod_jail_role' || customId === 'sp_sys_otorol_role') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const guildId = guild.id;
        const roleId = interaction.values[0];
        const db = require('./databaseHandler');

        if (customId === 'sp_sys_mod_mute_role') {
            db.setMuteRole(guildId, roleId);
        } else if (customId === 'sp_sys_mod_jail_role') {
            db.setJailRole(guildId, roleId);
        } else if (customId === 'sp_sys_otorol_role') {
            db.setOtoRol(guildId, roleId);
        }

        const category = customId === 'sp_sys_otorol_role' ? 'otorol' : 'mod';
        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, category);
        
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Rol ayarı kaydedildi.`, flags: MessageFlags.Ephemeral });
        return;
    }
}

// ═══════════════════════════════════════════════════════
// STRING SELECT MENU HANDLER
// ═══════════════════════════════════════════════════════
async function handleStringSelect(interaction: any, customId: any) {
    const guild = interaction.guild;
    const user = interaction.user;

    // --- SİSTEM AYARLARI KATEGORİ SEÇİMİ (sp_syscat) ---
    if (customId === 'sp_syscat') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const category = interaction.values[0];
        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, category);
        
        await safeUpdate(interaction, data);
        return;
    }

    // --- LEVEL ROLÜ SİLME SEÇİMİ (sp_sys_level_role_select) ---
    if (customId === 'sp_sys_level_role_select') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const level = interaction.values[0];
        const guildId = guild.id;
        const db = require('./databaseHandler');
        
        const levelRoles = db.getLevelRoles(guildId);
        if (levelRoles[level]) {
            delete levelRoles[level];
            db.setLevelRoles(guildId, levelRoles);
        }

        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, 'level');
        
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Level **${level}** rolü silindi.`, flags: 64 });
        return;
    }

    // --- GENEL DROPDOWN (panel_genel_{guildId}) ---
    if (customId.startsWith('panel_genel_')) {
        const guildId = customId.replace('panel_genel_', '');
        if (guild.id !== guildId) return;

        const value = interaction.values[0];

        switch (value) {
            case 'ayarlar': {
                if (!(await checkPanelPermission(interaction))) return;
                const data = buildSettingsPanel(guild, user, 'all');
                return safeUpdate(interaction, data);
            }
            case 'ban_affi': {
                if (!(await checkPanelPermission(interaction))) return;
                return handleBanAffi(interaction, guild);
            }
            case 'takma_ad_sifirla': {
                if (!(await checkPanelPermission(interaction))) return;
                return (handleNicknameResetAll as any)(interaction, guild);
            }
            case 'uye_girisleri': {
                return handleMemberJoins(interaction, guild, 0);
            }
            case 'sil': {
                await interaction.deferUpdate();
                return interaction.message.delete().catch(() => {});
            }
        }
    }

    // --- SİSTEM AYARLARI MENÜSÜ (sys_menu_{guildId}) ---
    if (customId.startsWith('sys_menu_')) {
        const guildId = customId.replace('sys_menu_', '');
        if (guild.id !== guildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const category = interaction.values[0];
        const data = buildSystemCategoryEmbed(guild, user, category);
        return safeUpdate(interaction, data);
    }

    // --- V2 AYAR FİLTRE (sp_filter) ---
    if (customId === 'sp_filter') {
        if (!(await checkPanelPermission(interaction))) return;
        const filter = interaction.values[0];
        const data = buildSettingsPanel(guild, user, filter);
        return safeUpdate(interaction, data);
    }

    // --- V2 SİSTEM KATEGORİ (sp_syscat) ---
    if (customId === 'sp_syscat') {
        if (!(await checkPanelPermission(interaction))) return;
        const category = interaction.values[0];
        const data = buildSystemCategoryPanel(guild, user, category);
        return safeUpdate(interaction, data);
    }

    // --- YASAKLI KOMUT SEÇİMİ (sp_bcmd_select) ---
    if (customId === 'sp_bcmd_select') {
        if (!(await checkPanelPermission(interaction))) return;
        const selectedCmd = interaction.values[0];
        const { buildBannedListPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildBannedListPanel(guild, user, 'cmds', selectedCmd);
        return safeUpdate(interaction, data);
    }

    // --- LOG TÜR SEÇİMİ (log_panel_type_{guildId}) ---
    if (customId.startsWith('log_panel_type_')) {
        const guildId = customId.replace('log_panel_type_', '');
        if (guild.id !== guildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const selectedKey = interaction.values[0];
        const logData = LOG_TYPES[selectedKey];
        if (!logData) return;

        // Kanal seçim menüsü göster
        const channelSelect = new ActionRowBuilder<any>().addComponents(
            new ChannelSelectMenuBuilder()
                .setCustomId(`log_panel_channel_${guildId}_${selectedKey}`)
                .setPlaceholder(`# ${logData.name} kanalını seçin...`)
                .addChannelTypes(0) // GuildText
        );

        const buttons = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder()
                .setCustomId(`log_panel_disable_${guildId}_${selectedKey}`)
                .setLabel('Deaktif Et')
                .setStyle(ButtonStyle.Danger)
                .setEmoji(`${EMOJIS.TRASH}`),
            new ButtonBuilder()
                .setCustomId(`log_panel_back_${guildId}`)
                .setLabel('Geri Dön')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('↩️')
        );

        const setupEmbed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle(`⚙️ ${logData.emoji} ${logData.name} Ayarı`)
            .setDescription(`Lütfen aşağıdaki menüden **${logData.name}** için bir kanal seçin.\n\nKapatmak isterseniz **Deaktif Et** butonuna basabilirsiniz.`)
            .setFooter({ text: `Ayar: ${logData.name}` });

        return safeUpdate(interaction, { embeds: [setupEmbed], components: [channelSelect, buttons] });
    }

    // --- LOG KALDIRMA SEÇİMİ (log_panel_remove_select_{guildId}) ---
    if (customId.startsWith('log_panel_remove_select_')) {
        const guildId = customId.replace('log_panel_remove_select_', '');
        if (guild.id !== guildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const selectedKey = interaction.values[0];

        try {
            await safeUpdate(interaction, { content: `${EMOJIS.LOADING} İşlem yapılıyor...`, embeds: [], components: [] });

            if (selectedKey === 'all_logs') {
                const activeLogs = Object.keys(LOG_TYPES).filter(k => LOG_TYPES[k].get(guildId));
                let deletedCount = 0;
                for (const key of activeLogs) {
                    const channelId = LOG_TYPES[key].get(guildId);
                    if (channelId) {
                        const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
                        if (channel) await channel.delete().catch(() => {});
                        deletedCount++;
                    }
                    LOG_TYPES[key].del(guildId);
                }
                await interaction.followUp({ content: `${EMOJIS.SUCCESS} **Tüm loglar** deaktif edildi ve **${deletedCount}** kanal silindi.`, flags: MessageFlags.Ephemeral });
            } else {
                const logData = LOG_TYPES[selectedKey];
                const channelId = logData.get(guildId);
                if (channelId) {
                    const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
                    if (channel) await channel.delete().catch(() => {});
                }
                logData.del(guildId);
                await interaction.followUp({ content: `${EMOJIS.SUCCESS} **${logData.name}** kanalı silindi ve sistemden kaldırıldı.`, flags: MessageFlags.Ephemeral });
            }

            // Log panelini yeniden göster
            const logPanelData = buildLogSettingsEmbed(guild, user);
            await interaction.message.edit({ content: '', ...logPanelData });
        } catch (error: any) {
            console.error('Log kaldırma hatası:', error);
            await interaction.followUp({ content: `${EMOJIS.ERROR} Log silinirken bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
        return;
    }

    // --- BAN LİSTESİ SEÇİMİ (panel_ban_select_{guildId}) ---
    if (customId.startsWith('panel_ban_select_')) {
        const guildId = customId.replace('panel_ban_select_', '');
        if (guild.id !== guildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const userId = interaction.values[0];
        try {
            await guild.members.unban(userId);
            await interaction.reply({ content: `${EMOJIS.SUCCESS} <@${userId}> (\`${userId}\`) kullanıcısının banı başarıyla kaldırıldı.`, flags: MessageFlags.Ephemeral });
        } catch (error: any) {
            await interaction.reply({ content: `${EMOJIS.ERROR} Ban kaldırılırken hata oluştu: ${error.message}`, flags: MessageFlags.Ephemeral });
        }
        return;
    }
}

// ═══════════════════════════════════════════════════════
// CHANNEL SELECT MENU HANDLER
// ═══════════════════════════════════════════════════════
async function handleChannelSelect(interaction: any, customId: any) {
    const guild = interaction.guild;
    const user = interaction.user;

    // --- SİSTEM AYARLARI KANAL SEÇİMLERİ ---
    if (customId === 'sp_sys_mod_mute_channel' || customId === 'sp_sys_koruma_channel' || customId === 'sp_sys_level_channel' || customId === 'sp_sys_ticket_channel' || customId === 'sp_sys_ticket_transcript') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const guildId = guild.id;
        const channelId = interaction.values[0];
        const db = require('./databaseHandler');

        let category = '';
        if (customId === 'sp_sys_mod_mute_channel') {
            db.setMuteLogChannel(guildId, channelId);
            category = 'mod';
        } else if (customId === 'sp_sys_koruma_channel') {
            db.setKorumaLogChannel(guildId, channelId);
            db.setKorumaEnabled(guildId, true);
            category = 'koruma';
        } else if (customId === 'sp_sys_level_channel') {
            db.setLevelSettings(guildId, channelId);
            category = 'level';
        } else if (customId === 'sp_sys_ticket_channel' || customId === 'sp_sys_ticket_transcript') {
            const ticketDb = require('./ticketHandler');
            const panels = ticketDb.getPanels(guildId);
            const field = customId === 'sp_sys_ticket_channel' ? 'log_channel_id' : 'transcript_channel_id';
            
            for (const panel of panels) {
                ticketDb.updatePanel(panel.id, field, channelId);
            }
            category = 'ticket';
        }

        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, category);
        
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Kanal ayarı kaydedildi.`, flags: 64 });
        return;
    }

    // --- LOG KANAL SEÇİMİ (log_panel_channel_{guildId}_{logType}) ---
    if (customId.startsWith('log_panel_channel_')) {
        const parts = customId.replace('log_panel_channel_', '').split('_');
        const guildId = parts[0];
        const logKey = parts.slice(1).join('_');
        if (guild.id !== guildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const channelId = interaction.values[0];
        const logData = LOG_TYPES[logKey];
        if (!logData) return;

        try {
            logData.set(guildId, channelId);
            const data = buildLogSettingsEmbed(guild, user);
            await safeUpdate(interaction, data);
            await interaction.followUp({ content: `${EMOJIS.SUCCESS} **${logData.name}** başarıyla <#${channelId}> olarak ayarlandı.`, flags: MessageFlags.Ephemeral });
        } catch (error: any) {
            console.error('Log kanal ayarlama hatası:', error);
            await interaction.followUp({ content: `${EMOJIS.ERROR} Ayar kaydedilirken bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
        return;
    }

    // --- AYAR KANAL SEÇİMİ (settings_channel_{guildId}_{settingKey}) ---
    if (customId.startsWith('settings_channel_')) {
        const parts = customId.replace('settings_channel_', '').split('_');
        const guildId = parts[0];
        const settingKey = parts.slice(1).join('_');
        if (guild.id !== guildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const channelId = interaction.values[0];
        db.updateGuildSettingValue(guildId, settingKey, channelId, user.id);

        const data = buildSettingsPanel(guild, user, 'all');
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Kanal başarıyla <#${channelId}> olarak ayarlandı.`, flags: MessageFlags.Ephemeral });
        return;
    }

    // --- V2 YASAKLI KANAL SEÇİMİ (sp_banned_channel_select) ---
    if (customId === 'sp_banned_channel_select') {
        if (!(await checkPanelPermission(interaction))) return;
        const guildId = guild.id;
        const settings = db.getGuildSettings(guildId);
        
        let currentList = [];
        try {
            currentList = JSON.parse(settings.banned_channel_ids || '[]');
        } catch (e: any) {}

        const selectedChannels = interaction.values;
        
        // Seçilen her kanal için: listede varsa çıkar, yoksa ekle (toggle)
        for (const channelId of selectedChannels) {
            if (currentList.includes(channelId)) {
                currentList = currentList.filter((id: any) => id !== channelId);
            } else {
                currentList.push(channelId);
            }
        }
        
        db.updateGuildSettingValue(guildId, 'banned_channel_ids', JSON.stringify(currentList), user.id);
        
        const data = buildBannedListPanel(guild, user, 'channels');
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Yasaklı kanallar güncellendi.`, flags: MessageFlags.Ephemeral });
        return;
    }

    // --- YASAKLI KOMUT KANAL SEÇİMİ (sp_bcmd_chan_) ---
    // Not: Kanal bazlı yasaklama artık /komut-ayarla sistemi üzerinden yapılıyor.
    // Bu buton artık kullanılmıyor, geriye dönük uyumluluk için bırakıldı.
    if (customId.startsWith('sp_bcmd_chan_')) {
        if (!(await checkPanelPermission(interaction))) return;
        const cmdName = customId.replace('sp_bcmd_chan_', '');
        const { buildBannedListPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildBannedListPanel(guild, user, 'cmds', cmdName);
        await safeUpdate(interaction, data);
        return;
    }

    // --- SİSTEM AYARLARI KANAL SEÇİMLERİ ---
    if (customId === 'sp_sys_mod_mute_channel' || customId === 'sp_sys_koruma_channel' || customId === 'sp_sys_level_channel' || customId === 'sp_sys_ticket_channel') {
        if (!(await checkPanelPermission(interaction))) return;
        
        const guildId = guild.id;
        const channelId = interaction.values[0];
        const db = require('./databaseHandler');

        let category = '';
        if (customId === 'sp_sys_mod_mute_channel') {
            db.setMuteLogChannel(guildId, channelId);
            category = 'mod';
        } else if (customId === 'sp_sys_koruma_channel') {
            db.setKorumaLogChannel(guildId, channelId);
            db.setKorumaEnabled(guildId, true);
            category = 'koruma';
        } else if (customId === 'sp_sys_level_channel') {
            db.setLevelSettings(guildId, channelId);
            category = 'level';
        } else if (customId === 'sp_sys_ticket_channel') {
            db.setTicketLogChannel(guildId, channelId);
            category = 'ticket';
        }

        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, category);
        
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Kanal ayarı kaydedildi.`, flags: MessageFlags.Ephemeral });
        return;
    }
}

// ═══════════════════════════════════════════════════════
// BUTON HANDLER
// ═══════════════════════════════════════════════════════
async function handleButton(interaction: any, customId: any) {
    const guild = interaction.guild;
    const user = interaction.user;

    // --- SİSTEM KATEGORİ TOGGLE'LARI ---
    if (customId === 'sp_sys_toggle_level' || customId === 'sp_sys_toggle_koruma' || customId === 'sp_sys_toggle_otorol') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const guildId = guild.id;
        const db = require('./databaseHandler');
        let category = '';

        if (customId === 'sp_sys_toggle_level') {
            const settings = db.getLevelSettings(guildId);
            const isEnabled = !!(settings?.enabled);
            db.setLevelEnabled(guildId, !isEnabled);
            category = 'level';
        } else if (customId === 'sp_sys_toggle_koruma') {
            const settings = db.getKorumaSettings(guildId);
            const isEnabled = !!(settings?.enabled);
            db.setKorumaEnabled(guildId, !isEnabled);
            category = 'koruma';
        } else if (customId === 'sp_sys_toggle_otorol') {
            const settings = db.getGuildSettings(guildId);
            const isEnabled = !!(settings?.auto_role_enabled);
            db.updateGuildSettingValue(guildId, 'auto_role_enabled', isEnabled ? 0 : 1, user.id);
            category = 'otorol';
        }

        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, category);
        await safeUpdate(interaction, data);
        return;
    }
    const guildId = guild.id;

    // --- PANEL ANA EKRAN BUTONLARI ---
    if (customId.startsWith('panel_banaffi_')) {
        const btnGuildId = customId.replace('panel_banaffi_', '');
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;
        return handleBanAffi(interaction, guild);
    }
    if (customId.startsWith('panel_takmaad_')) {
        const btnGuildId = customId.replace('panel_takmaad_', '');
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;
        return (handleNicknameResetAll as any)(interaction, guild);
    }
    if (customId.startsWith('panel_uyegiris_')) {
        const btnGuildId = customId.replace('panel_uyegiris_', '');
        if (guild.id !== btnGuildId) return;
        return handleMemberJoins(interaction, guild, 0);
    }
    if (customId.startsWith('panel_sil_')) {
        const btnGuildId = customId.replace('panel_sil_', '');
        if (guild.id !== btnGuildId) return;
        await interaction.deferUpdate();
        return interaction.message.delete().catch(() => {});
    }

    // --- V2 AYAR TOGGLE (sp_toggle_{settingKey}) ---
    if (customId.startsWith('sp_toggle_')) {
        const settingKey = customId.replace('sp_toggle_', '');
        if (!(await checkPanelPermission(interaction))) return;

        const allowedKeys = [
            'prefix_enabled', 'member_goal_enabled', 'nickname_fix_enabled',
            'auto_role_enabled', 'banned_channels_enabled', 'banned_commands_enabled'
        ];
        if (!allowedKeys.includes(settingKey)) return;

        // Prefix butonu: aktifleştirirken modal aç
        if (settingKey === 'prefix_enabled') {
            const settings = db.getGuildSettings(guildId);
            if (!settings.prefix_enabled) {
                const modal = new ModalBuilder()
                    .setCustomId(`modal_prefix_${guildId}`)
                    .setTitle('📝 Prefix Ayarla');

                const prefixInput = new TextInputBuilder()
                    .setCustomId('prefix_input')
                    .setLabel('Yeni prefix girin')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: . ! ? n+')
                    .setValue(settings.prefix_value || '.')
                    .setRequired(true)
                    .setMaxLength(5);

                modal.addComponents(new ActionRowBuilder<any>().addComponents(prefixInput));
                return interaction.showModal(modal);
            } else {
                db.toggleGuildSetting(guildId, settingKey, user.id);
                const data = buildSettingsPanel(guild, user, 'all');
                return safeUpdate(interaction, data);
            }
        }


        if (settingKey === 'member_goal_enabled') {
            const settings = db.getGuildSettings(guildId);
            if (!settings.member_goal_enabled) {
                const modal = new ModalBuilder()
                    .setCustomId(`modal_member_goal_${guildId}`)
                    .setTitle('🎯 Üye Hedef Ayarla');

                const goalInput = new TextInputBuilder()
                    .setCustomId('goal_input')
                    .setLabel('Hedef üye sayısı')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: 1000')
                    .setValue(settings.member_goal_value?.toString() || '100')
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder<any>().addComponents(goalInput));
                return interaction.showModal(modal);
            } else {
                db.toggleGuildSetting(guildId, settingKey, user.id);
                const data = buildSettingsPanel(guild, user, 'all');
                return safeUpdate(interaction, data);
            }
        }

        db.toggleGuildSetting(guildId, settingKey, user.id);
        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- ESKİ AYAR TOGGLE (settings_toggle_{guildId}_{settingKey}) — geri uyumluluk ---
    if (customId.startsWith('settings_toggle_')) {
        const rest = customId.replace('settings_toggle_', '');
        const firstUnderscore = rest.indexOf('_');
        const btnGuildId = rest.substring(0, firstUnderscore);
        const settingKey = rest.substring(firstUnderscore + 1);
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const allowedKeys = [
            'prefix_enabled', 'member_goal_enabled', 'nickname_fix_enabled',
            'auto_role_enabled', 'banned_channels_enabled', 'banned_commands_enabled'
        ];
        if (!allowedKeys.includes(settingKey)) return;

        if (settingKey === 'prefix_enabled') {
            const settings = db.getGuildSettings(btnGuildId);
            if (!settings.prefix_enabled) {
                const modal = new ModalBuilder()
                    .setCustomId(`modal_prefix_${btnGuildId}`)
                    .setTitle('📝 Prefix Ayarla');

                const prefixInput = new TextInputBuilder()
                    .setCustomId('prefix_input')
                    .setLabel('Yeni prefix girin')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: . ! ? n+')
                    .setValue(settings.prefix_value || '.')
                    .setRequired(true)
                    .setMaxLength(5);

                modal.addComponents(new ActionRowBuilder<any>().addComponents(prefixInput));
                return interaction.showModal(modal);
            } else {
                db.toggleGuildSetting(btnGuildId, settingKey, user.id);
                const data = buildSettingsPanel(guild, user, 'all');
                return safeUpdate(interaction, data);
            }
        }


        if (settingKey === 'member_goal_enabled') {
            const settings = db.getGuildSettings(btnGuildId);
            if (!settings.member_goal_enabled) {
                const modal = new ModalBuilder()
                    .setCustomId(`modal_member_goal_${btnGuildId}`)
                    .setTitle('🎯 Üye Hedef Ayarla');

                const goalInput = new TextInputBuilder()
                    .setCustomId('goal_input')
                    .setLabel('Hedef üye sayısı')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: 1000')
                    .setValue(settings.member_goal_value?.toString() || '100')
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder<any>().addComponents(goalInput));
                return interaction.showModal(modal);
            } else {
                db.toggleGuildSetting(btnGuildId, settingKey, user.id);
                const data = buildSettingsPanel(guild, user, 'all');
                return safeUpdate(interaction, data);
            }
        }

        db.toggleGuildSetting(btnGuildId, settingKey, user.id);
        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- V2 YASAKLI YÖNETİM VE DİĞER YÖNETİMLER (sp_manage_) ---
    if (customId === 'sp_manage_nicknames') {
        if (!(await checkPanelPermission(interaction))) return;
        nicknameSelectionCache.delete(guild.id);
        const data = buildNicknameFixPanel(guild, user);
        return safeUpdate(interaction, data);
    }

    if (customId === 'sp_nick_select_users') {
        if (!(await checkPanelPermission(interaction))) return;
        const selected = interaction.values;
        nicknameSelectionCache.set(guild.id, selected);
        const data = buildNicknameFixPanel(guild, user, selected);
        return safeUpdate(interaction, data);
    }

    if (customId === 'sp_nick_reset_selected') {
        if (!(await checkPanelPermission(interaction))) return;
        const selected = nicknameSelectionCache.get(guild.id);
        if (!selected || selected.length === 0) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Seçili kullanıcı bulunamadı.`, flags: MessageFlags.Ephemeral });
        }
        
        await safeUpdate(interaction, {
            embeds: [new EmbedBuilder().setColor(0xF39C12).setDescription(`${EMOJIS.LOADING} **${selected.length}** kullanıcının takma adı sıfırlanıyor...`)],
            components: []
        });

        let resetCount = 0;
        let failCount = 0;

        for (const userId of selected) {
            try {
                const member = await guild.members.fetch(userId).catch(() => null);
                if (member && member.manageable && member.nickname) {
                    await member.setNickname(null);
                    resetCount++;
                    if (resetCount % 5 === 0) await new Promise(r => setTimeout(r, 1000));
                } else {
                    failCount++;
                }
            } catch (e: any) {
                failCount++;
            }
        }

        nicknameSelectionCache.delete(guild.id);

        const resultEmbed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('✅ Seçili Takma Adlar Sıfırlandı')
            .setDescription(`**${resetCount}** kullanıcının ismi orijinaline döndürüldü.\n${failCount > 0 ? `<:nc_warn:1586389557107101698> **${failCount}** kullanıcı atlandı (Botun yetkisi yetmiyor veya ismi zaten yok).` : ''}`);

        const row = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder()
                .setCustomId('sp_manage_nicknames')
                .setLabel('Geri Dön')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('↩️')
        );

        return interaction.editReply({ embeds: [resultEmbed], components: [row] });
    }

    if (customId === 'sp_nick_reset_all') {
        if (!(await checkPanelPermission(interaction))) return;
        return handleNicknameResetAll(interaction, guild);
    }

    if (customId === 'sp_manage_banned_channels') {
        if (!(await checkPanelPermission(interaction))) return;
        const data = buildBannedListPanel(guild, user, 'channels');
        return safeUpdate(interaction, data);
    }
    
    if (customId === 'sp_manage_banned_commands') {
        if (!(await checkPanelPermission(interaction))) return;
        const data = buildBannedListPanel(guild, user, 'cmds');
        return safeUpdate(interaction, data);
    }
    
    // --- YASAKLI KOMUT MODU DEĞİŞTİR (sp_bcmd_mode_) ---
    // Not: Mod değiştirme artık gereksiz, komutlar sadece enabled/disabled.
    if (customId.startsWith('sp_bcmd_mode_')) {
        if (!(await checkPanelPermission(interaction))) return;
        const cmdName = customId.replace('sp_bcmd_mode_', '');
        const { buildBannedListPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildBannedListPanel(guild, user, 'cmds', cmdName);
        return safeUpdate(interaction, data);
    }

    // --- YASAKLI KOMUT SİL (sp_bcmd_del_) ---
    if (customId.startsWith('sp_bcmd_del_')) {
        if (!(await checkPanelPermission(interaction))) return;
        const cmdName = customId.replace('sp_bcmd_del_', '');
        const guildId = guild.id;

        // command_settings tablosundan komutu sil (veya enabled=1 yap)
        db.upsertCommandSetting(guildId, cmdName, { enabled: true, updated_by: user.id });
        
        const { buildBannedListPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildBannedListPanel(guild, user, 'cmds');
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} \`/${cmdName}\` yasaklı listesinden kaldırıldı.`, flags: MessageFlags.Ephemeral });
        return;
    }

    // --- V2 YASAKLI KOMUT MODAL AÇ (sp_manage_cmds_modal) ---
    if (customId === 'sp_manage_cmds_modal') {
        if (!(await checkPanelPermission(interaction))) return;
        // command_settings tablosundan disabled komutları oku
        const commandSettings = db.getAllCommandSettings(guildId);
        const currentCmds = commandSettings
            .filter((cmd: any) => cmd.enabled === 0)
            .map((cmd: any) => cmd.command_name)
            .join(', ');

        const modal = new ModalBuilder()
            .setCustomId(`modal_banned_cmds_${guildId}`)
            .setTitle('⛔ Yasaklı Komutları Yönet');

        const cmdsInput = new TextInputBuilder()
            .setCustomId('cmds_input')
            .setLabel('Komutları virgülle ayırarak girin')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Örn: avatar, afk, ping\nTemizlemek için boş bırakın.')
            .setValue(currentCmds)
            .setRequired(false);

        modal.addComponents(new ActionRowBuilder<any>().addComponents(cmdsInput));
        return interaction.showModal(modal);
    }

    // --- V2 ANA PANELE DÖN (sp_home) ---
    if (customId === 'sp_home') {
        const data = await buildInfoEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- V2 AYARLARA DÖN (sp_back) ---
    if (customId === 'sp_back') {
        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- V2 LOGLARA GEÇ (sp_logs) ---
    if (customId === 'sp_logs') {
        if (!(await checkPanelPermission(interaction))) return;
        const data = buildLogSettingsEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- V2 KAPAT (sp_close) ---
    if (customId === 'sp_close') {
        await interaction.deferUpdate();
        return interaction.message.delete().catch(() => {});
    }

    // --- AYARLAR REFRESH (settings_refresh_{guildId}) ---
    if (customId.startsWith('settings_refresh_')) {
        const btnGuildId = customId.replace('settings_refresh_', '');
        if (guild.id !== btnGuildId) return;
        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- AYARLAR SİL (settings_delete_{guildId}) ---
    if (customId.startsWith('settings_delete_')) {
        const btnGuildId = customId.replace('settings_delete_', '');
        if (guild.id !== btnGuildId) return;
        await interaction.deferUpdate();
        return interaction.message.delete().catch(() => {});
    }

    // --- LOGLARI AYARLA (settings_logs_{guildId}) ---
    if (customId.startsWith('settings_logs_')) {
        const btnGuildId = customId.replace('settings_logs_', '');
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const data = buildLogSettingsEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- V2 SİSTEM KATEGORİ BUTONU (sys_cat) — eski uyumluluk ---

    // --- SİSTEM KATEGORİ BUTONU (sys_cat_{guildId}_{category}) ---
    if (customId.startsWith('sys_cat_')) {
        const rest = customId.replace('sys_cat_', '');
        const firstUnderscore = rest.indexOf('_');
        const btnGuildId = rest.substring(0, firstUnderscore);
        const category = rest.substring(firstUnderscore + 1);
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const data = buildSystemCategoryEmbed(guild, user, category);
        return safeUpdate(interaction, data);
    }

    // --- SİSTEM GERİ (sys_back_{guildId}) → Ayarlar paneline dön ---
    if (customId.startsWith('sys_back_')) {
        const btnGuildId = customId.replace('sys_back_', '');
        if (guild.id !== btnGuildId) return;

        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- SİSTEM HOME (sys_home_{guildId}) → Ana Panele dön ---
    if (customId.startsWith('sys_home_')) {
        const btnGuildId = customId.replace('sys_home_', '');
        if (guild.id !== btnGuildId) return;

        const data = await buildInfoEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- LOG PANEL GERİ (log_panel_back_{guildId}) ---
    if (customId.startsWith('log_panel_back_')) {
        const btnGuildId = customId.replace('log_panel_back_', '');
        if (guild.id !== btnGuildId) return;

        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- LOG PANEL REFRESH (log_panel_refresh_{guildId}) ---
    if (customId.startsWith('log_panel_refresh_')) {
        const btnGuildId = customId.replace('log_panel_refresh_', '');
        if (guild.id !== btnGuildId) return;

        const data = buildLogSettingsEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- LOG PANEL OTOMATİK KURULUM (log_panel_auto_{guildId}) ---
    if (customId.startsWith('log_panel_auto_')) {
        const btnGuildId = customId.replace('log_panel_auto_', '');
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        await interaction.deferUpdate();
        try {
            const category = await guild.channels.create({
                name: '<:nc_list:1586389478086541334> Sunucu Logları',
                type: 4, // GuildCategory
                permissionOverwrites: [
                    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }
                ]
            });

            for (const key in LOG_TYPES) {
                const log = LOG_TYPES[key];
                const channel = await guild.channels.create({
                    name: log.name.toLowerCase().replace(/\s+/g, '-'),
                    type: 0, // GuildText
                    parent: category.id
                });
                log.set(guildId, channel.id);
            }

            const data = buildLogSettingsEmbed(guild, user);
            await interaction.message.edit(data);
            await interaction.followUp({ content: `${EMOJIS.SUCCESS} Tüm log kanalları özel bir kategori altında otomatik olarak kuruldu!`, flags: MessageFlags.Ephemeral });
        } catch (error: any) {
            console.error('Log otomatik kurulum hatası:', error);
            await interaction.followUp({ content: `${EMOJIS.ERROR} Log kanalları kurulurken bir hata oluştu. Botun "Kanalları Yönet" yetkisi olduğundan emin olun.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
        return;
    }

    // --- LOG PANEL REMOVE (log_panel_remove_{guildId}) ---
    if (customId.startsWith('log_panel_remove_')) {
        // log_panel_remove_select_ ile başlayanları atla (o selectMenu handler'da)
        if (customId.startsWith('log_panel_remove_select_')) return;

        const btnGuildId = customId.replace('log_panel_remove_', '');
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const activeLogs = Object.keys(LOG_TYPES).filter(k => LOG_TYPES[k].get(guildId));
        if (activeLogs.length === 0) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Şu anda aktif olan hiçbir log kanalı bulunmuyor.`, flags: MessageFlags.Ephemeral });
        }

        const removeOptions: any[] = activeLogs.map(k => ({
            label: LOG_TYPES[k].name,
            value: k,
            emoji: LOG_TYPES[k].emoji
        }));

        if (activeLogs.length > 1) {
            removeOptions.unshift({
                label: 'Tüm Log Kanallarını Sil',
                value: 'all_logs',
                emoji: '💥',
                description: 'Tüm logları deaktif eder ve kanallarını siler'
            });
        }

        const removeSelect = new ActionRowBuilder<any>().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`log_panel_remove_select_${guildId}`)
                .setPlaceholder('Kaldırmak istediğiniz logu seçin...')
                .addOptions(removeOptions)
        );

        const backButton = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder()
                .setCustomId(`log_panel_back_${guildId}`)
                .setLabel('Geri Dön')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('↩️')
        );

        const removeEmbed = new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle('🗑️ Log Kaldırma Menüsü')
            .setDescription('Sistemden tamamen kaldırmak istediğiniz log kanalını aşağıdaki menüden seçin.')
            .setFooter({ text: 'İptal etmek için Geri Dön butonuna basabilirsiniz.' });

        return safeUpdate(interaction, { embeds: [removeEmbed], components: [removeSelect, backButton] });
    }

    // --- LOG DEAKTİF ET (log_panel_disable_{guildId}_{logKey}) ---
    if (customId.startsWith('log_panel_disable_')) {
        const rest = customId.replace('log_panel_disable_', '');
        const firstUnderscore = rest.indexOf('_');
        const btnGuildId = rest.substring(0, firstUnderscore);
        const logKey = rest.substring(firstUnderscore + 1);
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        const logData = LOG_TYPES[logKey];
        if (!logData) return;

        try {
            logData.del(btnGuildId);
            const data = buildLogSettingsEmbed(guild, user);
            await safeUpdate(interaction, data);
            await interaction.followUp({ content: `${EMOJIS.TRASH} **${logData.name}** deaktif edildi.`, flags: MessageFlags.Ephemeral });
        } catch (error: any) {
            console.error('Log deaktif hatası:', error);
            await interaction.followUp({ content: `${EMOJIS.ERROR} Ayar silinirken bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
        return;
    }

    // --- SİSTEM KATEGORİ TOGGLE'LARI ---
    if (customId === 'sp_sys_toggle_level' || customId === 'sp_sys_toggle_koruma' || customId === 'sp_sys_toggle_otorol') {
        if (!(await checkPanelPermission(interaction))) return;
        
        const guildId = guild.id;
        const db = require('./databaseHandler');
        let category = '';

        if (customId === 'sp_sys_toggle_level') {
            const settings = db.getLevelSettings(guildId);
            const isEnabled = !!(settings?.enabled);
            db.setLevelEnabled(guildId, !isEnabled);
            category = 'level';
        } else if (customId === 'sp_sys_toggle_koruma') {
            const settings = db.getKorumaSettings(guildId);
            const isEnabled = !!(settings?.enabled);
            db.setKorumaEnabled(guildId, !isEnabled);
            category = 'koruma';
        } else if (customId === 'sp_sys_toggle_otorol') {
            const settings = db.getGuildSettings(guildId);
            const isEnabled = !!(settings?.auto_role_enabled);
            db.updateGuildSettingValue(guildId, 'auto_role_enabled', isEnabled ? 0 : 1, user.id);
            category = 'otorol';
        }

        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, category);
        await safeUpdate(interaction, data);
        return;
    }

    // --- LEVEL SİSTEMİ ROL EKLEME MODAL'I AÇMA ---
    if (customId === 'sp_sys_level_add_role') {
        if (!(await checkPanelPermission(interaction))) return;
        
        const modal = new ModalBuilder()
            .setCustomId(`modal_level_role_${guild.id}`)
            .setTitle('🏅 Level Rolü Ekle');

        const levelInput = new TextInputBuilder()
            .setCustomId('level_input')
            .setLabel('Kaçıncı level için rol verilecek?')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Örn: 10, 20, 30...')
            .setRequired(true);
            
        const roleInput = new TextInputBuilder()
            .setCustomId('role_id_input')
            .setLabel('Verilecek Rol ID\'si')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Rolün ID numarasını girin')
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder<any>().addComponents(levelInput),
            new ActionRowBuilder<any>().addComponents(roleInput)
        );

        return interaction.showModal(modal);
    }

    // --- NICKNAME SIFIRLAMA ONAY (panel_nick_confirm_{guildId}) ---
    if (customId.startsWith('panel_nick_confirm_')) {
        const btnGuildId = customId.replace('panel_nick_confirm_', '');
        if (guild.id !== btnGuildId) return;
        if (!(await checkPanelPermission(interaction))) return;

        await safeUpdate(interaction, {
            embeds: [new EmbedBuilder().setColor(0xF39C12).setDescription(`${EMOJIS.LOADING} Takma adlar sıfırlanıyor... Bu işlem uzun sürebilir.`)],
            components: []
        });

        let resetCount = 0;
        let failCount = 0;
        const membersWithNick = guild.members.cache.filter((m: any) => m.nickname !== null && !m.user.bot && m.manageable);

        for (const [, member] of membersWithNick) {
            try {
                await member.setNickname(null);
                resetCount++;
                // Rate limit koruması: her 5 işlemde 1 saniye bekle
                if (resetCount % 5 === 0) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            } catch (e: any) {
                failCount++;
            }
        }

        const resultEmbed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('✅ Takma Adlar Sıfırlandı')
            .setDescription(`**${resetCount}** üyenin takma adı sıfırlandı.${failCount > 0 ? `\n<:nc_error:1586389445400076321> **${failCount}** üye sıfırlanamadı (yetki eksikliği).` : ''}`)
            .setTimestamp();

        // Ana panele dön butonu
        const backRow = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder()
                .setCustomId(`panel_home_${guildId}`)
                .setLabel('Ana Panele Dön')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('🏠')
        );

        return interaction.message.edit({ embeds: [resultEmbed], components: [backRow] });
    }

    // --- NICKNAME SIFIRLAMA İPTAL (panel_nick_cancel_{guildId}) ---
    if (customId.startsWith('panel_nick_cancel_')) {
        const btnGuildId = customId.replace('panel_nick_cancel_', '');
        if (guild.id !== btnGuildId) return;

        const data = await buildInfoEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- ANA PANELE DÖN (panel_home_{guildId}) ---
    if (customId.startsWith('panel_home_')) {
        const btnGuildId = customId.replace('panel_home_', '');
        if (guild.id !== btnGuildId) return;

        const data = await buildInfoEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- BAN GERİ (panel_ban_back_{guildId}) ---
    if (customId.startsWith('panel_ban_back_')) {
        const btnGuildId = customId.replace('panel_ban_back_', '');
        if (guild.id !== btnGuildId) return;

        const data = await buildInfoEmbed(guild, user);
        return safeUpdate(interaction, data);
    }

    // --- ÜYE GİRİŞLERİ SAYFALAMA (panel_joins_prev/next_{guildId}_{page}) ---
    if (customId.startsWith('panel_joins_prev_') || customId.startsWith('panel_joins_next_')) {
        const isPrev = customId.startsWith('panel_joins_prev_');
        const rest = customId.replace(isPrev ? 'panel_joins_prev_' : 'panel_joins_next_', '');
        const parts = rest.split('_');
        const btnGuildId = parts[0];
        const currentPage = parseInt(parts[1]);
        if (guild.id !== btnGuildId) return;

        const newPage = isPrev ? currentPage - 1 : currentPage + 1;
        return handleMemberJoins(interaction, guild, Math.max(0, newPage));
    }

    // --- ÜYE GİRİŞLERİ GERİ (panel_joins_back_{guildId}) ---
    if (customId.startsWith('panel_joins_back_')) {
        const btnGuildId = customId.replace('panel_joins_back_', '');
        if (guild.id !== btnGuildId) return;

        const data = await buildInfoEmbed(guild, user);
        return safeUpdate(interaction, data);
    }
}

// ═══════════════════════════════════════════════════════
// MODAL SUBMIT HANDLER
// ═══════════════════════════════════════════════════════
async function handleModalSubmit(interaction: any, customId: any) {
    const guild = interaction.guild;
    const user = interaction.user;

    // --- LEVEL ROL EKLEME (sp_modal_lvlrole_) ---
    if (customId.startsWith('sp_modal_lvlrole_')) {
        const roleId = customId.replace('sp_modal_lvlrole_', '');
        
        const level = interaction.fields.getTextInputValue('level_input').trim();
        
        if (isNaN(level) || parseInt(level) <= 0) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Level pozitif bir tam sayı olmalıdır.`, flags: 64 });
        }
        
        const guildId = guild.id;
        const db = require('./databaseHandler');
        
        const levelRoles = db.getLevelRoles(guildId);
        levelRoles[level] = roleId;
        db.setLevelRoles(guildId, levelRoles);
        
        db.ensureLevelSettings(guildId);
        
        const { buildSystemCategoryPanel } = require('../utils/panel/buildSettingsPanelV2');
        const data = buildSystemCategoryPanel(guild, user, 'level');
        await safeUpdate(interaction, data);
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Level **${level}** için <@&${roleId}> rolü ayarlandı.`, flags: 64 });
        return;
    }

    // --- PREFIX MODAL (modal_prefix_{guildId}) ---
    if (customId.startsWith('modal_prefix_')) {
        const guildId = customId.replace('modal_prefix_', '');
        if (guild.id !== guildId) return;

        const newPrefix = interaction.fields.getTextInputValue('prefix_input');
        db.updateGuildSettingValue(guildId, 'prefix_value', newPrefix, user.id);
        db.updateGuildSettingValue(guildId, 'prefix_enabled', 1, user.id);

        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- ÜYE HEDEF MODAL (modal_member_goal_{guildId}) ---
    if (customId.startsWith('modal_member_goal_')) {
        const guildId = customId.replace('modal_member_goal_', '');
        if (guild.id !== guildId) return;

        const newGoal = parseInt(interaction.fields.getTextInputValue('goal_input'));
        if (isNaN(newGoal) || newGoal < 0) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Geçerli bir sayı girin.`, flags: MessageFlags.Ephemeral });
        }
        db.updateGuildSettingValue(guildId, 'member_goal_value', newGoal, user.id);

        const data = buildSettingsPanel(guild, user, 'all');
        return safeUpdate(interaction, data);
    }

    // --- YASAKLI KOMUTLAR MODAL (modal_banned_cmds_{guildId}) ---
    if (customId.startsWith('modal_banned_cmds_')) {
        const guildId = customId.replace('modal_banned_cmds_', '');
        if (guild.id !== guildId) return;

        const input = interaction.fields.getTextInputValue('cmds_input');
        const newCmdNames = input.split(',').map((c: any) => c.trim().toLowerCase().replace(/^\//, '')).filter((c: any) => c.length > 0);
        
        // Mevcut disabled komutları command_settings tablosundan oku
        const existingSettings = db.getAllCommandSettings(guildId);
        const currentlyDisabled = existingSettings.filter((cmd: any) => cmd.enabled === 0).map((cmd: any) => cmd.command_name);

        // Yeni listede olmayan eski yasaklı komutları aktif et
        for (const oldCmd of currentlyDisabled) {
            if (!newCmdNames.includes(oldCmd)) {
                db.upsertCommandSetting(guildId, oldCmd, { enabled: true, updated_by: user.id });
            }
        }

        // Yeni listedeki komutları yasakla (disabled yap)
        for (const cmdName of newCmdNames) {
            db.upsertCommandSetting(guildId, cmdName, { enabled: false, updated_by: user.id });
        }

        const data = buildBannedListPanel(guild, user, 'cmds');
        return safeUpdate(interaction, data);
    }
}

// ═══════════════════════════════════════════════════════
// YARDIMCI FONKSİYONLAR
// ═══════════════════════════════════════════════════════

/**
 * Ban Affı işlemi — ban listesini göster
 */
async function handleBanAffi(interaction: any, guild: any) {
    try {
        const bans = await guild.bans.fetch();
        if (bans.size === 0) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu sunucuda yasaklanmış kullanıcı bulunmuyor.`, flags: MessageFlags.Ephemeral });
        }

        // İlk 25 ban'ı göster (Discord select menu limiti)
        const banOptions = Array.from(bans.values() as Iterable<any>).slice(0, 25).map(ban => ({
            label: ban.user.tag || ban.user.username,
            value: ban.user.id,
            description: ban.reason ? ban.reason.substring(0, 100) : 'Sebep belirtilmemiş',
            emoji: `${EMOJIS.UNLOCK}`
        }));

        const selectMenu = new ActionRowBuilder<any>().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`panel_ban_select_${guild.id}`)
                .setPlaceholder('Banını kaldırmak istediğiniz kullanıcıyı seçin...')
                .addOptions(banOptions)
        );

        const backButton = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder()
                .setCustomId(`panel_ban_back_${guild.id}`)
                .setLabel('Geri Dön')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('↩️')
        );

        const embed = new EmbedBuilder()
            .setColor(0xE74C3C)
            .setTitle('🔓 Ban Affı')
            .setDescription(`**${bans.size}** yasaklı kullanıcı bulundu. Banını kaldırmak istediğiniz kullanıcıyı seçin.${bans.size > 25 ? `\n${EMOJIS.WARN} Sadece ilk 25 kullanıcı gösteriliyor.` : ''}`)
            .setFooter({ text: 'İptal etmek için Geri Dön butonuna basın.' });

        return safeUpdate(interaction, { embeds: [embed], components: [selectMenu, backButton] });
    } catch (error: any) {
        console.error('Ban affı hatası:', error);
        return interaction.reply({ content: `${EMOJIS.ERROR} Ban listesi alınırken bir hata oluştu.`, flags: MessageFlags.Ephemeral });
    }
}

/**
 * Takma Ad Sıfırlama — onay ekranı
 */
async function handleNicknameResetAll(interaction: any, guild: any) {
    const nicknameCount = guild.members.cache.filter((m: any) => m.nickname !== null && !m.user.bot).size;

    const embed = new EmbedBuilder()
        .setColor(0xF39C12)
        .setTitle('🏷️ Takma Adları Sıfırla')
        .setDescription(`Bu işlem **${nicknameCount}** üyenin takma adını sıfırlayacaktır.\n\n${EMOJIS.WARN} Bu işlem geri alınamaz ve sunucu büyüklüğüne göre uzun sürebilir.\n\n**Emin misiniz?**`)
        .setTimestamp();

    const row = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId(`panel_nick_confirm_${guild.id}`)
            .setLabel('Evet, Sıfırla')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(`${EMOJIS.SUCCESS}`),
        new ButtonBuilder()
            .setCustomId(`panel_nick_cancel_${guild.id}`)
            .setLabel('İptal')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(`${EMOJIS.ERROR}`)
    );

    return safeUpdate(interaction, { embeds: [embed], components: [row] });
}

/**
 * Üye Girişleri — sayfalanmış liste
 */
async function handleMemberJoins(interaction: any, guild: any, page: any) {
    const data = db.getRecentMemberJoins(guild.id, page);
    const { rows, total, totalPages } = data;

    let description = '';
    if (rows.length === 0) {
        description = 'Henüz üye giriş kaydı bulunmuyor.';
    } else {
        description = rows.map((row: any, i: any) => {
            const num = (page * 10) + i + 1;
            const timestamp = Math.floor(row.joined_at / 1000);
            return `**${num}.** <@${row.user_id}> — <t:${timestamp}:D> (<t:${timestamp}:R>)`;
        }).join('\n');
    }

    const embed = new EmbedBuilder()
        .setColor(0x3498DB)
        .setTitle('📥 Üye Girişleri')
        .setDescription(description)
        .setFooter({ text: `Sayfa ${page + 1}/${Math.max(1, totalPages)} • Toplam ${total} kayıt` })
        .setTimestamp();

    const row = new ActionRowBuilder<any>().addComponents(
        new ButtonBuilder()
            .setCustomId(`panel_joins_prev_${guild.id}_${page}`)
            .setLabel('◀ Önceki')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page === 0),
        new ButtonBuilder()
            .setCustomId(`panel_joins_next_${guild.id}_${page}`)
            .setLabel('Sonraki ▶')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page >= totalPages - 1),
        new ButtonBuilder()
            .setCustomId(`panel_joins_back_${guild.id}`)
            .setLabel('Geri')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('↩️')
    );

    return safeUpdate(interaction, { embeds: [embed], components: [row] });
}

export = { handleInteraction };
