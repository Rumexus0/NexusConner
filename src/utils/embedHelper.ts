import { EmbedBuilder } from 'discord.js';
import db = require('../handlers/databaseHandler');

/**
 * Sunucuya özel embed ayarlarını içeren bir EmbedBuilder döndürür.
 * @param {string} guildId - Sunucu ID
 * @returns {EmbedBuilder}
 */
function getBaseEmbed(guildId?: string | null): EmbedBuilder {
    const embed = new EmbedBuilder();
    
    if (guildId) {
        try {
            const settings = db.getGuildSettings(guildId);
            if (settings) {
                if (settings.embed_color) {
                    embed.setColor(settings.embed_color);
                } else {
                    embed.setColor('#5865F2'); // Varsayılan discord mavi/mor
                }
                
                if (settings.footer_text) {
                    embed.setFooter({ text: settings.footer_text });
                }
            } else {
                embed.setColor('#5865F2');
            }
        } catch (e) {
            embed.setColor('#5865F2');
        }
    } else {
        embed.setColor('#5865F2');
    }
    
    return embed;
}

export = { getBaseEmbed };
