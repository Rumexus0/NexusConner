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
async function send(guild, channelId, category, payload) {
    try {
        // client.webhookHandler mevcut mu?
        const webhookHandler = guild.client?.webhookHandler;
        
        if (!webhookHandler) {
            // WebhookHandler henüz başlatılmamış → fallback: bot hesabından gönder
            const channel = guild.channels.cache.get(channelId);
            if (channel) {
                await channel.send(payload).catch(() => {});
                return true;
            }
            return false;
        }

        return await webhookHandler.send(guild, channelId, category, payload);

    } catch (error) {
        console.error(`❌ [webhookLogger] Gönderim hatası (${category}):`, error.message);
        
        // Son çare: bot hesabından gönder
        try {
            const channel = guild.channels.cache.get(channelId);
            if (channel) {
                await channel.send(payload).catch(() => {});
                return true;
            }
        } catch (e) {}
        
        return false;
    }
}

module.exports = { send };
