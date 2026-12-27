import fs = require('fs');
import path = require('path');
import EMOJIS = require('../emojis');

const filePath = path.join(__dirname, '../../handlers/panelHandler.js');
let code = fs.readFileSync(filePath, 'utf-8');

// 1. Role Select Handler
const roleSelectPatch = `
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
        await interaction.followUp({ content: '${EMOJIS.getEmoji('SUCCESS')} Rol ayarı kaydedildi.', flags: 64 });
        return;
    }

    // --- LEVEL SİSTEMİ ROL SEÇME (sp_sys_level_add_role_select) ---
    if (customId === 'sp_sys_level_add_role_select') {
        const checkPanelPermission = require('../utils/panel/checkPanelPermission');
        if (!(await checkPanelPermission(interaction))) return;
        
        const roleId = interaction.values[0];
        
        const modal = new ModalBuilder()
            .setCustomId(\`modal_lvlrole_\${roleId}\`)
            .setTitle('🏅 Level Seçimi');

        const levelInput = new TextInputBuilder()
            .setCustomId('level_input')
            .setLabel('Hangi level için verilecek?')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Örn: 10, 20, 30...')
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(levelInput)
        );

        return interaction.showModal(modal);
    }
`;
code = code.replace("async function handleRoleSelect(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n", "async function handleRoleSelect(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n" + roleSelectPatch);


// 2. String Select Handler
const stringSelectPatch = `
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
        await interaction.followUp({ content: \`${EMOJIS.getEmoji('SUCCESS')} Level **\${level}** rolü silindi.\`, flags: 64 });
        return;
    }
`;
code = code.replace("async function handleStringSelect(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n", "async function handleStringSelect(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n" + stringSelectPatch);

// 3. Channel Select Handler
const channelSelectPatch = `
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
        await interaction.followUp({ content: '${EMOJIS.getEmoji('SUCCESS')} Kanal ayarı kaydedildi.', flags: 64 });
        return;
    }
`;
code = code.replace("async function handleChannelSelect(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n", "async function handleChannelSelect(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n" + channelSelectPatch);

// 4. Button Handler
const buttonPatch = `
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
`;
code = code.replace("async function handleButton(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n", "async function handleButton(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n" + buttonPatch);


// 5. Modal Submit Handler
const modalPatch = `
    // --- LEVEL ROL EKLEME (modal_lvlrole_) ---
    if (customId.startsWith('modal_lvlrole_')) {
        const roleId = customId.replace('modal_lvlrole_', '');
        
        const level = interaction.fields.getTextInputValue('level_input').trim();
        
        if (isNaN(level) || parseInt(level) <= 0) {
            return interaction.reply({ content: '${EMOJIS.getEmoji('ERROR')} Level pozitif bir tam sayı olmalıdır.', flags: 64 });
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
        await interaction.followUp({ content: \`${EMOJIS.getEmoji('SUCCESS')} Level **\${level}** için <@&\${roleId}> rolü ayarlandı.\`, flags: 64 });
        return;
    }
`;
code = code.replace("async function handleModalSubmit(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n", "async function handleModalSubmit(interaction, customId) {\n    const guild = interaction.guild;\n    const user = interaction.user;\n" + modalPatch);

fs.writeFileSync(filePath, code);
console.log("Panel handler başarıyla yamalandı!");
