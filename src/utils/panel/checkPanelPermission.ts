import { PermissionFlagsBits, type Interaction, type PermissionsBitField } from 'discord.js';
import EMOJIS = require('../emojis');

/**
 * Panel yetki kontrolü — Administrator izni gerektirir
 * @param {import('discord.js').Interaction} interaction
 * @returns {boolean} Yetkili ise true, değilse ephemeral hata gönderir ve false döner
 */
async function checkPanelPermission(interaction: Interaction): Promise<boolean> {
    // Bot sahipleri her zaman yetkili
    const owners = interaction.client.config?.bot?.owners || [];
    if (owners.includes(interaction.user.id)) return true;

    // Administrator izni kontrolü
    const memberPerms = interaction.member?.permissions as PermissionsBitField | undefined;
    if (memberPerms && typeof memberPerms.has === 'function' && memberPerms.has(PermissionFlagsBits.Administrator)) return true;

    // Yetkisiz
    const reply = { content: `${EMOJIS.ERROR} Bu işlemi yapma yetkin yok! **Yönetici** iznine sahip olmalısın.`, flags: 64 as const };
    try {
        if (interaction.isRepliable()) {
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(reply);
            } else {
                await interaction.reply(reply);
            }
        }
    } catch (e) {}
    return false;
}

export = checkPanelPermission;
