import Database = require('better-sqlite3');
import path = require('path');
import EMOJIS = require('../utils/emojis');

/**
 * Bot tarafı ayar cache sistemi.
 * Dashboard bir ayarı güncellediğinde cache_signals tablosuna sinyal yazar.
 * Bu sınıf 5 saniyede bir o tabloyu kontrol eder ve ilgili guild cache'ini temizler.
 */
class SettingsCache {
    client!: any;
    cache!: any;
    TTL!: any;
    checkInterval!: any;
    lastSignalCheck!: any;
    db!: any;
    constructor(client: any) {
        this.client = client;
        this.cache = new Map(); // guild_id -> { data, timestamp }
        this.TTL = 60000; // 60 saniye
        this.checkInterval = null;
        this.lastSignalCheck = Date.now();
        
        // Bot'un mevcut DB'sini kullan
        const db = require('./databaseHandler');
        this.db = db.db;
    }

    /**
     * Guild ayarlarını cache'den veya DB'den al
     */
    get(guildId: any) {
        const cached = this.cache.get(guildId);
        if (cached && (Date.now() - cached.timestamp) < this.TTL) {
            return cached.data;
        }

        try {
            const data = this.db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId);
            if (data) {
                this.cache.set(guildId, { data, timestamp: Date.now() });
            }
            return data || null;
        } catch (error: any) {
            console.error(`[SettingsCache] Get hatası (${guildId}):`, error.message);
            return null;
        }
    }

    /**
     * Belirli bir guild'in cache'ini temizle
     */
    invalidate(guildId: any) {
        this.cache.delete(guildId);
    }

    /**
     * Tüm cache'i temizle
     */
    invalidateAll() {
        this.cache.clear();
    }

    /**
     * Dashboard'dan gelen cache sinyallerini kontrol et
     */
    checkSignals() {
        try {
            const signals = this.db.prepare(
                'SELECT guild_id, signal_time FROM cache_signals WHERE signal_time > ?'
            ).all(this.lastSignalCheck);

            if (signals.length > 0) {
                for (const signal of signals) {
                    this.invalidate(signal.guild_id);
                    console.log(`[SettingsCache] Dashboard sinyali: ${signal.guild_id} cache temizlendi`);
                    
                    // Dashboard'dan herhangi bir ayar değiştiğinde istatistikleri de anında güncelle (5 dk beklememek için)
                    if (this.client.statsHandler) {
                        this.client.statsHandler.updateGuildStats(signal.guild_id).catch(() => {});
                    }
                }
                this.lastSignalCheck = Date.now();

                // İşlenmiş sinyalleri temizle
                this.db.prepare('DELETE FROM cache_signals WHERE signal_time <= ?').run(this.lastSignalCheck);
            }
        } catch (error: any) {
            // cache_signals tablosu henüz yoksa sessizce geç
            if (!error.message.includes('no such table')) {
                console.error('[SettingsCache] Sinyal kontrol hatası:', error.message);
            }
        }
    }

    /**
     * Dashboard'dan gelen işlemleri (aksiyonları) kontrol et
     */
    async checkDashboardActions() {
        try {
            const actions = this.db.prepare('SELECT * FROM dashboard_actions WHERE processed = 0 ORDER BY created_at ASC').all();
            if (!actions || actions.length === 0) return;

            for (const action of actions) {
                try {
                    if (action.action === 'start_hg') {
                        // Açlık oyunlarını başlat
                        if (this.client.hungerGamesManager) {
                            const guild = this.client.guilds.cache.get(action.guild_id);
                            if (guild) {
                                const channel = guild.channels.cache.get(action.channel_id);
                                if (channel) {
                                    const res = await this.client.hungerGamesManager.startJoinPhase(channel, action.user_id);
                                    if (res?.error) {
                                        console.warn(`[Dashboard Actions] start_hg hatası (${channel.id}): ${res.error}`);
                                        await channel.send({ content: `${EMOJIS.getEmoji('WARN')} ${res.error}` }).catch(() => {});
                                    }
                                } else {
                                    console.warn(`[Dashboard Actions] start_hg kanal bulunamadı: ${action.channel_id}`);
                                }
                            } else {
                                console.warn(`[Dashboard Actions] start_hg sunucu bulunamadı: ${action.guild_id}`);
                            }
                        }
                    } else if (action.action === 'remove_role_everyone') {
                        // Herkesten rol alma işlemi (yavaş işlem)
                        const guild = this.client.guilds.cache.get(action.guild_id);
                        if (guild) {
                            const data = JSON.parse(action.data);
                            const role = guild.roles.cache.get(data.roleId);
                            if (role) {
                                // Asenkron olarak herkesin rolünü al
                                guild.members.fetch().then((members: any) => {
                                    const membersWithRole = members.filter((m: any) => m.roles.cache.has(role.id));
                                    let delay = 0;
                                    membersWithRole.forEach((member: any) => {
                                        setTimeout(() => {
                                            member.roles.remove(role).catch(() => {});
                                        }, delay);
                                        delay += 1000; // API limitini aşmamak için 1 saniye ara
                                    });
                                }).catch(() => {});
                            }
                        }
                    }

                    // İşlemi tamamlandı olarak işaretle
                    this.db.prepare('UPDATE dashboard_actions SET processed = 1 WHERE id = ?').run(action.id);
                } catch (e: any) {
                    console.error('[Dashboard Actions] İşlem hatası:', e);
                }
            }
        } catch (error: any) {
            if (!error.message.includes('no such table')) {
                console.error('[Dashboard Actions] Kontrol hatası:', error.message);
            }
        }
    }

    /**
     * Periyodik sinyal kontrolünü başlat
     */
    startSignalChecker(intervalMs = 5000) {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }

        this.checkInterval = setInterval(() => {
            this.checkSignals();
            this.checkDashboardActions();
        }, intervalMs);

        console.log(`✅ SettingsCache sinyal kontrolü başlatıldı (${intervalMs / 1000}s aralıkla)`);
    }

    /**
     * Temizlik
     */
    cleanup() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
        this.cache.clear();
        console.log('✅ SettingsCache temizlendi');
    }
}

export = SettingsCache;
