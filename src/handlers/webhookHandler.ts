import { WebhookClient } from 'discord.js';
import path = require('path');
import fs = require('fs');
import db = require('./databaseHandler');
import { convertToV2 } from '../utils/v2Components';

/**
 * WebhookHandler - Discord webhook tabanlı log sistemi
 * 
 * Her log kategorisi için ayrı webhook kimliği (isim + avatar) kullanır.
 * Webhook'lar veritabanında saklanır ve otomatik oluşturulur.
 * Rate limit koruması ve hata yönetimi içerir.
 */
class WebhookHandler {
    client!: any;
    webhookCache!: any;
    rateLimitQueues!: any;
    RATE_LIMIT_INTERVAL!: any;
    MAX_RETRIES!: any;
    RETRY_DELAY_BASE!: any;
    avatarCache!: any;
    constructor(client: any) {
        this.client = client;

        // Webhook client cache (channelId_category → WebhookClient)
        this.webhookCache = new Map();

        // Rate limit queue (channelId → { queue, processing, lastSend })
        this.rateLimitQueues = new Map();

        // Rate limit ayarları
        this.RATE_LIMIT_INTERVAL = 2000;  // Mesajlar arası minimum 2 saniye
        this.MAX_RETRIES = 3;             // Maksimum yeniden deneme
        this.RETRY_DELAY_BASE = 1000;     // Başlangıç bekleme süresi (ms)

        // Avatar dosyalarını yükle
        this.avatarCache = new Map();
        this._loadAvatars();

        console.log('✅ WebhookHandler başlatıldı');
    }

    /**
     * Webhook kategori kimlikleri
     * Her kategorinin benzersiz ismi ve avatar dosyası var
     */
    static get IDENTITIES() {
        return {
            mesaj:  { name: 'NexusConner 💬 Mesaj Logger',      avatarFile: 'mesaj.png',  color: '#3498DB' },
            kanal:  { name: 'NexusConner 📁 Kanal Logger',      avatarFile: 'kanal.png',  color: '#2ECC71' },
            ses:    { name: 'NexusConner 🔊 Ses Logger',        avatarFile: 'ses.png',    color: '#9B59B6' },
            uye:    { name: 'NexusConner 👤 Üye Logger',        avatarFile: 'uye.png',    color: '#E67E22' },
            ban:    { name: 'NexusConner 🔨 Ban Logger',        avatarFile: 'ban.png',    color: '#C0392B' },
            kick:   { name: 'NexusConner 👢 Kick Logger',       avatarFile: 'kick.png',   color: '#E67E22' },
            rol:    { name: 'NexusConner 🎭 Rol Logger',        avatarFile: 'rol.png',    color: '#1ABC9C' },
            profil: { name: 'NexusConner 🔄 Profil Logger',     avatarFile: 'profil.png', color: '#8E44AD' },
            mod:    { name: 'NexusConner 🛡️ Moderasyon Logger', avatarFile: 'mod.png',    color: '#2C3E50' },
            uyari:  { name: 'NexusConner ⚠️ Uyarı Logger',      avatarFile: 'uyari.png',  color: '#F39C12' },
            jail:   { name: 'NexusConner 🔒 Jail Logger',       avatarFile: 'jail.png',   color: '#7F8C8D' },
            ticket: { name: 'NexusConner 🎫 Ticket Logger',     avatarFile: 'ticket.png', color: '#00BCD4' },
            komut:  { name: 'NexusConner ⚙️ Komut Logger',      avatarFile: 'komut.png',  color: '#34495E' },
            durum:  { name: 'NexusConner 🟢 Durum Logger',      avatarFile: 'durum.png',  color: '#2ECC71' }
        };
    }

    /**
     * Avatar dosyalarını yükle ve base64'e çevir
     */
    _loadAvatars() {
        const avatarDir = path.join(__dirname, '../assets/webhook-avatars');

        for (const [category, identity] of Object.entries(WebhookHandler.IDENTITIES)) {
            const avatarPath = path.join(avatarDir, identity.avatarFile);
            try {
                if (fs.existsSync(avatarPath)) {
                    const avatarBuffer = fs.readFileSync(avatarPath);
                    const base64 = avatarBuffer.toString('base64');
                    const mimeType = 'image/png';
                    this.avatarCache.set(category, `data:${mimeType};base64,${base64}`);
                }
            } catch (error: any) {
                // Avatar yoksa sorun değil, onsuz devam eder
            }
        }
        console.log(`📸 ${this.avatarCache.size} webhook avatarı yüklendi`);
    }

    /**
     * Belirli bir kategori için avatar data URI'sini döndürür
     */
    _getAvatarDataUri(category: any) {
        return this.avatarCache.get(category) || null;
    }

    /**
     * Bir kanal için webhook al veya oluştur
     * 1. Veritabanında var mı? → Geçerliliğini kontrol et → Kullan
     * 2. Kanalda mevcut webhook var mı? → Kullan & kaydet
     * 3. Hiçbiri yok → Yeni oluştur & kaydet
     * 
     * @param {Guild} guild - Discord sunucu nesnesi
     * @param {TextChannel} channel - Hedef kanal
     * @param {string} category - Log kategorisi (mesaj, kanal, ses, vb.)
     * @returns {WebhookClient|null} Webhook client veya null
     */
    async getOrCreateWebhook(guild: any, channel: any, category: any) {
        const cacheKey = `${channel.id}_${category}`;

        // 1. Cache'de var mı?
        if (this.webhookCache.has(cacheKey)) {
            return this.webhookCache.get(cacheKey);
        }

        const identity = (WebhookHandler.IDENTITIES as Record<string, any>)[category];
        if (!identity) {
            console.error(`[WebhookHandler] Bilinmeyen kategori: ${category}`);
            return null;
        }

        try {
            // 2. Veritabanında var mı?
            const dbWebhook = db.getWebhook(guild.id, channel.id, category);
            if (dbWebhook) {
                try {
                    // Eski bozuk custom-emoji isimleri otomatik düzelt (cache'te yokken 1 kez çalışır)
                    const whInfo = await this.client.fetchWebhook(dbWebhook.webhook_id, dbWebhook.webhook_token).catch(() => null);
                    if (whInfo && whInfo.name !== identity.name) {
                        await whInfo.edit({ name: identity.name }).catch(() => {});
                    }

                    // Webhook hâlâ geçerli mi kontrol et
                    const webhookClient = new WebhookClient({
                        id: dbWebhook.webhook_id,
                        token: dbWebhook.webhook_token
                    });

                    // Test et - basit bir fetch
                    await webhookClient.fetchMessage('@original').catch(() => null);

                    this.webhookCache.set(cacheKey, webhookClient);
                    return webhookClient;
                } catch (fetchError: any) {
                    // Webhook artık geçerli değil, sil ve yeniden oluştur
                    db.deleteWebhook(guild.id, channel.id, category);
                    this.webhookCache.delete(cacheKey);
                }
            }

            // 3. Botun ManageWebhooks yetkisi var mı?
            const botMember = guild.members.me;
            if (!botMember) return null;

            const permissions = channel.permissionsFor(botMember);
            if (!permissions || !permissions.has('ManageWebhooks')) {
                return null;
            }

            // 4. Kanalda mevcut bot webhook'u var mı?
            const existingWebhooks = await channel.fetchWebhooks();
            const botWebhook = existingWebhooks.find(
                (wh: any) =>
                    wh.owner?.id === this.client.user.id &&
                    (wh.name === identity.name || wh.name.includes('<:nc_'))
            );

            if (botWebhook) {
                if (botWebhook.name !== identity.name) {
                    await botWebhook.edit({ name: identity.name }).catch(() => {});
                }
                // Mevcut webhook'u kaydet ve kullan
                db.setWebhook(
                    guild.id,
                    channel.id,
                    botWebhook.id,
                    botWebhook.token,
                    botWebhook.url,
                    category
                );

                const webhookClient = new WebhookClient({
                    id: botWebhook.id,
                    token: botWebhook.token
                });
                this.webhookCache.set(cacheKey, webhookClient);
                return webhookClient;
            }

            // 5. Yeni webhook oluştur
            const avatarData = this._getAvatarDataUri(category);
            const createOptions: any = {
                name: identity.name,
                reason: `${identity.name} - Otomatik log webhook'u`
            };
            if (avatarData) {
                createOptions.avatar = avatarData;
            }

            const newWebhook = await channel.createWebhook(createOptions);

            // Veritabanına kaydet
            db.setWebhook(
                guild.id,
                channel.id,
                newWebhook.id,
                newWebhook.token,
                newWebhook.url,
                category
            );

            const webhookClient = new WebhookClient({
                id: newWebhook.id,
                token: newWebhook.token
            });
            this.webhookCache.set(cacheKey, webhookClient);

            console.log(`✅ [WebhookHandler] Yeni webhook oluşturuldu: ${identity.name} → #${channel.name} (${guild.name})`);
            return webhookClient;

        } catch (error: any) {
            if (error.code === 10003) {
                // Kanal silinmiş ama cache'de kalmış olabilir
                return null;
            }
            console.error(`❌ [WebhookHandler] Webhook alma/oluşturma hatası (${category}):`, error.message);
            return null;
        }
    }

    /**
     * Webhook üzerinden log gönder
     * Rate limit korumalı, hata yönetimli, fallback destekli
     * 
     * @param {Guild} guild - Discord sunucu nesnesi
     * @param {string} channelId - Hedef kanal ID
     * @param {string} category - Log kategorisi
     * @param {Object} payload - Gönderilecek mesaj payload'u ({ embeds, content, ... })
     * @returns {boolean} Başarılı mı?
     */
    async send(guild: any, channelId: any, category: any, payload: any) {
        try {
            const channel = guild.channels.cache.get(channelId);
            if (!channel) return false;

            // Rate limit queue'ya ekle
            return await this._enqueue(guild, channel, category, payload);

        } catch (error: any) {
            console.error(`❌ [WebhookHandler] Log gönderme hatası (${category}):`, error.message);
            return false;
        }
    }

    /**
     * Rate limit queue'ya mesaj ekle ve işle
     */
    async _enqueue(guild: any, channel: any, category: any, payload: any) {
        const queueKey = `${channel.id}_${category}`;

        if (!this.rateLimitQueues.has(queueKey)) {
            this.rateLimitQueues.set(queueKey, {
                queue: [],
                processing: false,
                lastSend: 0
            });
        }

        const queueData = this.rateLimitQueues.get(queueKey);

        return new Promise((resolve) => {
            queueData.queue.push({ guild, channel, category, payload, resolve });

            if (!queueData.processing) {
                this._processQueue(queueKey);
            }
        });
    }

    /**
     * Queue'daki mesajları sırayla işle
     */
    async _processQueue(queueKey: any) {
        const queueData = this.rateLimitQueues.get(queueKey);
        if (!queueData || queueData.processing) return;

        queueData.processing = true;

        while (queueData.queue.length > 0) {
            const item = queueData.queue.shift();

            // Rate limit beklemesi
            const now = Date.now();
            const timeSinceLastSend = now - queueData.lastSend;
            if (timeSinceLastSend < this.RATE_LIMIT_INTERVAL) {
                await this._sleep(this.RATE_LIMIT_INTERVAL - timeSinceLastSend);
            }

            const success = await this._sendWithRetry(
                item.guild, item.channel, item.category, item.payload
            );

            queueData.lastSend = Date.now();
            item.resolve(success);
        }

        queueData.processing = false;

        // Queue boşsa temizle
        if (queueData.queue.length === 0) {
            this.rateLimitQueues.delete(queueKey);
        }
    }

    /**
     * Retry mekanizmalı webhook gönderimi
     */
    async _sendWithRetry(guild: any, channel: any, category: any, payload: any) {
        let lastError: any = null;

        for (let attempt = 0; attempt < this.MAX_RETRIES; attempt++) {
            try {
                const webhookClient = await this.getOrCreateWebhook(guild, channel, category);

                if (webhookClient) {
                    const v2Payload = convertToV2(payload);
                    if (v2Payload && v2Payload.flags && (v2Payload.flags & 32768) === 32768) {
                        v2Payload.withComponents = true;
                    }
                    await webhookClient.send(v2Payload);
                    return true;
                } else {
                    // Webhook oluşturulamadı → Fallback: bot hesabından gönder
                    return await this._fallbackSend(channel, payload);
                }

            } catch (error: any) {
                lastError = error;

                // 10003 = Unknown Webhook → Webhook silinmiş, cache'den temizle
                if (error.code === 10015 || error.code === 10003) {
                    const cacheKey = `${channel.id}_${category}`;
                    this.webhookCache.delete(cacheKey);
                    db.deleteWebhook(guild.id, channel.id, category);
                    // Sonraki denemede yeniden oluşturulacak
                    continue;
                }

                // 429 = Rate Limited
                if (error.status === 429 || error.code === 429) {
                    const retryAfter = error.retryAfter || (this.RETRY_DELAY_BASE * Math.pow(2, attempt));
                    console.warn(`⚠️ [WebhookHandler] Rate limit! ${retryAfter}ms bekleniyor...`);
                    await this._sleep(retryAfter);
                    continue;
                }

                // Diğer hatalar → Exponential backoff
                if (attempt < this.MAX_RETRIES - 1) {
                    const delay = this.RETRY_DELAY_BASE * Math.pow(2, attempt);
                    await this._sleep(delay);
                }
            }
        }

        // Tüm denemeler başarısız → Fallback
        console.error(`❌ [WebhookHandler] ${this.MAX_RETRIES} deneme başarısız (${category}):`, lastError?.message);
        return await this._fallbackSend(channel, payload);
    }

    /**
     * Fallback: Webhook başarısız olduğunda bot hesabından gönder
     * Loglar hiçbir zaman kaybolmaz.
     */
    async _fallbackSend(channel: any, payload: any) {
        try {
            const permissions = channel.permissionsFor(channel.guild.members.me);
            if (!permissions || !permissions.has('SendMessages') || !permissions.has('EmbedLinks')) {
                return false;
            }

            await channel.send(payload);
            return true;
        } catch (fallbackError: any) {
            if (fallbackError.code === 10003) {
                return false; // Unknown Channel hatasını sessizce yoksay
            }
            console.error(`❌ [WebhookHandler] Fallback gönderimi de başarısız:`, fallbackError.message);
            return false;
        }
    }

    /**
     * Yardımcı: Promise tabanlı sleep
     */
    _sleep(ms: any) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Bir sunucunun tüm webhook cache'ini temizle
     */
    clearGuildCache(guildId: any) {
        for (const [key, webhookClient] of this.webhookCache.entries()) {
            // Key formatı: channelId_category
            // Guild ID'yi key'den bulamayız ama destroy edebiliriz
            try {
                webhookClient.destroy();
            } catch (e: any) {}
        }
        this.webhookCache.clear();
    }

    /**
     * Belirli bir kanal+kategori için cache temizle
     */
    clearCacheEntry(channelId: any, category: any) {
        const cacheKey = `${channelId}_${category}`;
        const webhookClient = this.webhookCache.get(cacheKey);
        if (webhookClient) {
            try { webhookClient.destroy(); } catch (e: any) {}
            this.webhookCache.delete(cacheKey);
        }
    }

    /**
     * Handler'ı temizle (bot kapanırken çağrılır)
     */
    cleanup() {
        for (const [, webhookClient] of this.webhookCache) {
            try { webhookClient.destroy(); } catch (e: any) {}
        }
        this.webhookCache.clear();
        this.rateLimitQueues.clear();
        console.log('✅ WebhookHandler temizlendi');
    }
}

export = WebhookHandler;
