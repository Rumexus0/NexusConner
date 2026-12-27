import type { Guild, MessageCreateOptions, MessagePayload } from 'discord.js';
/**
 * webhookLogger - Event dosyalarından kolayca kullanılan webhook log API'si
 * 
 * Kullanım:
 *   const webhookLogger = require('../utils/webhookLogger');
 *   await webhookLogger.send(guild, channelId, 'mesaj', { embeds: [embed] });
 * 
 * Bu modül, webhookHandler'a basit bir arayüz sağlar.
 * Event dosyalarında minimum değişiklik gerektirir.
 */

/**
 * Webhook üzerinden log gönder
 * 
 * @param {Guild} guild - Discord sunucu nesnesi
 * @param {string} channelId - Hedef kanal ID
 * @param {string} category - Log kategorisi (mesaj, kanal, ses, uye, ban, kick, rol, profil, mod, uyari, jail, ticket)
 * @param {Object} payload - Gönderilecek mesaj payload'u ({ embeds: [...], content: '...' })
 * @returns {Promise<boolean>} Başarılı mı?
 */
async function send(guild: Guild, channelId: string, category: string, payload: string | MessagePayload | MessageCreateOptions): Promise<boolean> {
    try {
        // client.webhookHandler mevcut mu?
        const webhookHandler = guild.client?.webhookHandler;
        
        if (!webhookHandler) {
            // WebhookHandler henüz başlatılmamış → fallback: bot hesabından gönder
            const channel = guild.channels.cache.get(channelId);
            if (channel && channel.isTextBased() && 'send' in channel) {
                await (channel as { send: (p: typeof payload) => Promise<unknown> }).send(payload).catch(() => {});
                return true;
            }
            return false;
        }

        return await webhookHandler.send(guild, channelId, category, payload);

    } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error(`❌ [webhookLogger] Gönderim hatası (${category}):`, msg);
        
        // Son çare: bot hesabından gönder
        try {
            const channel = guild.channels.cache.get(channelId);
            if (channel && channel.isTextBased() && 'send' in channel) {
                await (channel as { send: (p: typeof payload) => Promise<unknown> }).send(payload).catch(() => {});
                return true;
            }
        } catch (e) {}
        
        return false;
    }
}

export = { send };
