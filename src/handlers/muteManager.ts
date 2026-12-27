import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import ms = require('ms');
import path = require('path');

class MuteManager {
    client!: any;
    muteTimers!: any;
    intervalId!: any;
    db!: any;
    constructor(client: any) {
        this.client = client;
        this.muteTimers = new Map();
        this.intervalId = null;
        
        try {
            this.db = require('./databaseHandler');
            console.log('✅ DatabaseHandler yüklendi.');
            
            // Database fonksiyonlarını kontrol et
            this.checkDatabaseFunctions();
        } catch (error: any) {
            console.error('❌ DatabaseHandler yüklenemedi:', error.message);
            console.error('❌ Hata detayı:', error.stack);
            this.db = this.createMockDB();
        }
    }

    /**
     * Database fonksiyonlarını kontrol et
     */
    checkDatabaseFunctions() {
        const requiredFunctions = [
            'getMuteSettings',
            'getActiveMute', 
            'getAllActiveMutes',
            'getMuteById',
            'endMute',
            'endMuteById',
            'addMuteInfraction'
        ];
        
        const missingFunctions = [];
        
        for (const funcName of requiredFunctions) {
            if (typeof this.db[funcName] !== 'function') {
                missingFunctions.push(funcName);
            }
        }
        
        if (missingFunctions.length > 0) {
            console.warn(`⚠️  Eksik database fonksiyonları: ${missingFunctions.join(', ')}`);
        } else {
            console.log('✅ Tüm gerekli database fonksiyonları mevcut.');
        }
    }

    /**
     * Mock database oluştur (geçici çözüm)
     */
    createMockDB() {
        console.log('⚠️  Mock Database oluşturuluyor...');
        return {
            getMuteSettings: (guildId: any) => {
                console.log(`📝 Mock: getMuteSettings(${guildId})`);
                return null;
            },
            getActiveMute: (guildId: any, userId: any) => {
                console.log(`📝 Mock: getActiveMute(${guildId}, ${userId})`);
                return null;
            },
            getAllActiveMutes: (guildId: any) => {
                console.log(`📝 Mock: getAllActiveMutes(${guildId})`);
                return [];
            },
            getMuteById: (id: any) => {
                console.log(`📝 Mock: getMuteById(${id})`);
                return null;
            },
            getAllActiveMutesGlobal: () => {
                console.log(`📝 Mock: getAllActiveMutesGlobal()`);
                return [];
            },
            endMute: (guildId: any, userId: any) => {
                console.log(`📝 Mock: endMute(${guildId}, ${userId})`);
                return true;
            },
            endMuteById: (muteId: any) => {
                console.log(`📝 Mock: endMuteById(${muteId})`);
                return true;
            },
            addMuteInfraction: (guildId: any, userId: any, moderatorId: any, reason: any, duration: any, startTime: any, endTime: any) => {
                console.log(`📝 Mock: addMuteInfraction(${guildId}, ${userId})`);
                return Date.now(); // random ID
            }
        };
    }

    /**
     * Mute timer başlatır
     */
    startMuteTimer(guildId: any, userId: any, endTime: any, muteId: any) {
        try {
            // Database kontrolü
            if (!this.db) {
                console.error('❌ Database bulunamadı, timer başlatılamadı.');
                return null;
            }

            const timeLeft = endTime - Date.now();
            
            if (timeLeft <= 0) {
                // Süresi zaten dolmuşsa hemen kaldır
                this.removeExpiredMute(guildId, userId, muteId);
                return null;
            }
            
            const timerKey = `${guildId}_${userId}`;
            
            // Eğer zaten bir timer varsa temizle
            if (this.muteTimers.has(timerKey)) {
                clearTimeout(this.muteTimers.get(timerKey));
                console.log(`♻️  Mevcut timer yeniden başlatılıyor: ${timerKey}`);
            }
            
            // Yeni timer oluştur
            // Node.js setTimeout taşma koruması (~24.8 gün = 2147483647 ms)
            const MAX_TIMEOUT = 2147483647;
            const delay = Math.min(timeLeft, MAX_TIMEOUT);

            const timer = setTimeout(async () => {
                try {
                    if (endTime - Date.now() > 1000) {
                        this.muteTimers.delete(timerKey);
                        this.startMuteTimer(guildId, userId, endTime, muteId);
                        return;
                    }
                    await this.removeExpiredMute(guildId, userId, muteId);
                } catch (error: any) {
                    console.error(`❌ Timer mute kaldırma hatası (${userId}):`, error);
                } finally {
                    // Timer'ı temizle
                    if (this.muteTimers.get(timerKey) === timer) {
                        this.muteTimers.delete(timerKey);
                    }
                }
            }, delay);
            
            this.muteTimers.set(timerKey, timer);
            console.log(`⏱️  Timer başlatıldı: ${timerKey} (${ms(timeLeft, { long: true })} sonra)`);
            
            return timerKey;
        } catch (error: any) {
            console.error(`❌ Timer başlatma hatası (${guildId}/${userId}):`, error);
            return null;
        }
    }

    /**
     * Süresi dolmuş mute'u kaldırır
     */
    async removeExpiredMute(guildId: any, userId: any, muteId = null) {
        try {
            // Database kontrolü
            if (!this.db) {
                console.error('❌ Database bulunamadı, mute kaldırılamadı.');
                return;
            }

            const guild = this.client.guilds.cache.get(guildId);
            if (!guild) {
                console.log(`❌ ${guildId} sunucusu bulunamadı, mute veritabanından temizleniyor...`);
                if (muteId && this.db.endMuteById) {
                    this.db.endMuteById(muteId);
                } else if (this.db.endMute) {
                    this.db.endMute(guildId, userId);
                }
                return;
            }

            const settings = this.db.getMuteSettings(guildId);
            if (!settings) {
                console.log(`❌ ${guild.name}: Mute ayarları bulunamadı.`);
                return;
            }

            const muteRole = guild.roles.cache.get(settings.mute_role_id);
            if (!muteRole) {
                console.log(`❌ ${guild.name}: Mute rolü bulunamadı (ID: ${settings.mute_role_id})`);
                return;
            }

            const member = await guild.members.fetch(userId).catch(() => null);
            
            // Mute verilerini al
            let muteData = null;
            try {
                if (muteId && this.db.getMuteById) {
                    // ID'ye göre mute'u getir
                    muteData = this.db.getMuteById(muteId);
                } else if (this.db.getActiveMute) {
                    // Aktif mute'u getir
                    muteData = this.db.getActiveMute(guildId, userId);
                }
            } catch (dbError: any) {
                console.error(`❌ Mute verisi alma hatası:`, dbError);
            }
            
            // Mute rolünü kaldır
            if (member && member.roles.cache.has(muteRole.id)) {
                await member.roles.remove(muteRole);
                console.log(`✅ ${member.user.tag} kullanıcısından mute rolü kaldırıldı.`);
            }

            // Veritabanında mute'u sonlandır
            let ended = false;
            try {
                if (muteId && this.db.endMuteById) {
                    ended = this.db.endMuteById(muteId);
                } else if (this.db.endMute) {
                    ended = this.db.endMute(guildId, userId);
                }
                
                if (ended) {
                    console.log(`✅ ${member ? member.user.tag : userId} kullanıcısının mute verisi temizlendi.`);
                }
            } catch (endError: any) {
                console.error(`❌ Mute sonlandırma hatası:`, endError);
            }

            // Log kanalına bildir
            if (settings.log_channel_id && muteData) {
                await this.sendMuteExpiredLog(guild, settings.log_channel_id, member, muteData);
            }

            // Kullanıcıya DM gönder (sadece üye bulunabilirse)
            if (member && muteData) {
                await this.sendMuteExpiredDM(member, guild.name, muteData);
            }

        } catch (error: any) {
            console.error(`❌ Mute kaldırma hatası (${guildId}/${userId}):`, error);
            
            // Timer'ı temizle
            const timerKey = `${guildId}_${userId}`;
            if (this.muteTimers.has(timerKey)) {
                this.muteTimers.delete(timerKey);
            }
        }
    }

    /**
     * Süresi dolan mute için log gönderir
     */
    async sendMuteExpiredLog(guild: any, logChannelId: any, member: any, muteData: any) {
        try {
            const logChannel = guild.channels.cache.get(logChannelId);
            if (!logChannel) {
                console.log(`❌ ${guild.name}: Log kanalı bulunamadı (ID: ${logChannelId})`);
                return;
            }

            // Mute atan moderatörü bul
            let moderatorTag = 'Bilinmiyor';
            try {
                const moderator = await this.client.users.fetch(muteData.moderator_id).catch(() => null);
                if (moderator) moderatorTag = moderator.tag;
            } catch (error: any) {
                // Moderator bulunamazsa varsayılan değer kullan
            }

            const embed = new EmbedBuilder()
                .setColor(0x57F287) // Yeşil
                .setTitle('🔊 Mute Süresi Doldu')
                .addFields(
                    { name: `${EMOJIS.USER} Kullanıcı`, value: member ? `${member} (${member.user.tag})` : `ID: ${muteData.user_id}`, inline: true },
                    { name: `${EMOJIS.CLOCK} Süre`, value: ms(muteData.duration, { long: true }), inline: true },
                    { name: '👮‍♂️ Mute Atan', value: moderatorTag, inline: true },
                    { name: `${EMOJIS.EDIT} Sebep`, value: muteData.reason || 'Belirtilmemiş', inline: false }
                )
                .setFooter({ 
                    text: `Mute ID: #${muteData.id} • Otomatik Kaldırıldı`,
                    iconURL: guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await logChannel.send({ embeds: [embed] }).catch((error: any) => {
                console.error(`❌ ${guild.name}: Log kanalına gönderilemedi:`, error.message);
            });
        } catch (error: any) {
            console.error('❌ Mute log gönderme hatası:', error);
        }
    }

    /**
     * Süresi dolan mute için DM gönderir
     */
    async sendMuteExpiredDM(member: any, guildName: any, muteData: any) {
        try {
            const dmEmbed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle(`🔊 ${guildName} Sunucusunda Mute'unuz Bitti`)
                .setDescription('Mute süreniz dolduğu için susturulma durumunuz kaldırıldı.')
                .addFields(
                    { name: `${EMOJIS.CLOCK} Süre`, value: ms(muteData.duration, { long: true }) },
                    { name: `${EMOJIS.EDIT} Sebep`, value: muteData.reason || 'Belirtilmemiş' }
                )
                .setFooter({ text: 'Tekrar hoş geldiniz!' });

            await member.send({ embeds: [dmEmbed] }).catch(() => {
                // DM gönderilemezse sessizce geç
            });
        } catch (error: any) {
            // DM gönderilemezse sorun değil
        }
    }

    /**
     * Tüm süresi dolmuş mute'ları kontrol eder
     */
    async checkExpiredMutes() {
        try {
            // Database kontrolü
            if (!this.db) {
                console.error('❌ Database bulunamadığı için mute kontrolü yapılamadı.');
                return;
            }

            const allGuilds = this.client.guilds.cache;
            if (allGuilds.size === 0) {
                console.log('ℹ️  Mute kontrolü: Aktif sunucu yok.');
                return;
            }

            console.log(`🔍 Mute kontrolü başlatılıyor... (${allGuilds.size} sunucu)`);

            let totalChecked = 0;
            let totalExpired = 0;

            for (const [guildId, guild] of allGuilds) {
                try {
                    const settings = this.db.getMuteSettings(guildId);
                    if (!settings || !settings.mute_role_id) continue;

                    const activeMutes = this.db.getAllActiveMutes(guildId);
                    if (!activeMutes || activeMutes.length === 0) continue;

                    console.log(`📊 ${guild.name}: ${activeMutes.length} aktif mute kontrol ediliyor...`);

                    for (const mute of activeMutes) {
                        totalChecked++;

                        // Süresi dolmuş mu kontrol et
                        if (Date.now() >= mute.end_time) {
                            totalExpired++;
                            await this.removeExpiredMute(guildId, mute.user_id, mute.id);
                        }
                    }

                } catch (error: any) {
                    console.error(`❌ ${guildId} sunucusu mute kontrolü hatası:`, error.message);
                }
            }

            if (totalChecked > 0) {
                console.log(`✅ Mute kontrolü tamamlandı: ${totalChecked} mute kontrol edildi, ${totalExpired} süresi doldu.`);
            } else {
                console.log('✅ Aktif mute bulunamadı.');
            }

        } catch (error: any) {
            console.error('❌ Mute kontrol fonksiyonu hatası:', error);
        }
    }

    /**
     * Bot başladığında aktif mute'lar için timer kurar
     */
    async initializeMuteTimers() {
        console.log('⏱️  Aktif mute timerları kuruluyor...');
        
        // Database kontrolü
        if (!this.db) {
            console.error('❌ Database bulunamadığı için timer kurulamadı.');
            return;
        }

        const allGuilds = this.client.guilds.cache;
        if (allGuilds.size === 0) {
            console.log('ℹ️  Timer kurulumu: Aktif sunucu yok.');
            return;
        }

        let totalTimers = 0;
        let totalMutes = 0;

        for (const [guildId, guild] of allGuilds) {
            try {
                const settings = this.db.getMuteSettings(guildId);
                if (!settings) continue;

                const activeMutes = this.db.getAllActiveMutes(guildId);
                if (!activeMutes || activeMutes.length === 0) continue;

                totalMutes += activeMutes.length;
                console.log(`🔍 ${guild.name}: ${activeMutes.length} aktif mute için timer kuruluyor...`);

                for (const mute of activeMutes) {
                    // Süresi dolmamış mute'lar için timer başlat
                    if (Date.now() < mute.end_time) {
                        this.startMuteTimer(guildId, mute.user_id, mute.end_time, mute.id);
                        totalTimers++;
                    } else {
                        // Süresi dolmuşsa hemen kaldır
                        await this.removeExpiredMute(guildId, mute.user_id, mute.id);
                    }
                }

            } catch (error: any) {
                console.error(`❌ ${guildId} sunucusu timer kurulumu hatası:`, error.message);
            }
        }

        if (totalMutes > 0) {
            console.log(`✅ ${totalMutes} mute kontrol edildi, ${totalTimers} adet timer kuruldu.`);
        } else {
            console.log('✅ Aktif mute bulunamadı.');
        }
    }

    /**
     * Periyodik mute kontrolünü başlatır
     */
    startPeriodicCheck(intervalMinutes = 5) {
        // Eğer zaten bir interval varsa temizle
        if (this.intervalId) {
            clearInterval(this.intervalId);
            console.log('♻️  Eski periyodik kontrol temizlendi.');
        }

        const intervalMs = intervalMinutes * 60 * 1000;
        this.intervalId = setInterval(() => {
            this.checkExpiredMutes();
        }, intervalMs);

        console.log(`🔄 Periyodik mute kontrolü başlatıldı (${intervalMinutes} dakika).`);
        
        return this.intervalId;
    }

    /**
     * Tüm timer'ları temizler
     */
    cleanupTimers() {
        console.log('🔴 Mute timerları temizleniyor...');
        
        let clearedCount = 0;
        
        // Tüm timerları temizle
        for (const [key, timer] of this.muteTimers) {
            clearTimeout(timer);
            clearedCount++;
        }
        
        this.muteTimers.clear();
        
        // Interval'ı temizle
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
            clearedCount++;
        }
        
        console.log(`✅ ${clearedCount} adet timer temizlendi.`);
    }

    /**
     * Belirli bir kullanıcının timer'ını durdurur
     */
    stopUserTimer(guildId: any, userId: any) {
        const timerKey = `${guildId}_${userId}`;
        if (this.muteTimers.has(timerKey)) {
            clearTimeout(this.muteTimers.get(timerKey));
            this.muteTimers.delete(timerKey);
            console.log(`⏹️  ${timerKey} için timer durduruldu.`);
            return true;
        }
        return false;
    }

    /**
     * Mute bilgilerini getirir
     */
    getMuteInfo(guildId: any, userId: any) {
        // Database kontrolü
        if (!this.db || !this.db.getActiveMute) {
            console.error('❌ Database veya getActiveMute fonksiyonu bulunamadı.');
            return null;
        }

        const muteData = this.db.getActiveMute(guildId, userId);
        if (!muteData) return null;

        const timeLeft = muteData.end_time - Date.now();
        return {
            ...muteData,
            timeLeft,
            timeLeftFormatted: timeLeft > 0 ? ms(timeLeft, { long: true }) : 'Süresi dolmuş',
            endTimeFormatted: `<t:${Math.floor(muteData.end_time / 1000)}:R>`,
            isExpired: timeLeft <= 0
        };
    }

    /**
     * Tüm aktif timer'ların listesini getirir
     */
    getActiveTimers() {
        const timers = [];
        for (const [key, timer] of this.muteTimers) {
            const [guildId, userId] = key.split('_');
            const muteInfo = this.getMuteInfo(guildId, userId);
            
            timers.push({
                key,
                guildId,
                userId,
                hasDatabaseRecord: muteInfo !== null,
                info: muteInfo
            });
        }
        return timers;
    }

    /**
     * Timer'ın durumunu kontrol eder
     */
    getTimerStatus(guildId: any, userId: any) {
        const timerKey = `${guildId}_${userId}`;
        const hasTimer = this.muteTimers.has(timerKey);
        const muteInfo = this.getMuteInfo(guildId, userId);
        
        return {
            hasTimer,
            timerKey,
            muteInfo,
            hasDatabaseRecord: muteInfo !== null,
            isActive: hasTimer && muteInfo && !muteInfo.isExpired
        };
    }

    /**
     * Kullanıcının mute durumunu kontrol eder
     */
    async checkUserMuteStatus(guildId: any, userId: any) {
        try {
            const guild = this.client.guilds.cache.get(guildId);
            if (!guild) return { error: 'Sunucu bulunamadı' };

            const settings = this.db.getMuteSettings(guildId);
            if (!settings) return { error: 'Mute ayarları bulunamadı' };

            const muteRole = guild.roles.cache.get(settings.mute_role_id);
            if (!muteRole) return { error: 'Mute rolü bulunamadı' };

            const member = await guild.members.fetch(userId).catch(() => null);
            const hasMuteRole = member ? member.roles.cache.has(muteRole.id) : false;
            const muteInfo = this.getMuteInfo(guildId, userId);

            return {
                hasMuteRole,
                hasActiveMute: !!muteInfo,
                muteInfo,
                memberExists: !!member,
                roleExists: !!muteRole
            };
        } catch (error: any) {
            console.error(`❌ Kullanıcı mute durumu kontrol hatası:`, error);
            return { error: error.message };
        }
    }

    /**
     * Force unmute - Zorla mute'u kaldırır
     */
    async forceUnmute(guildId: any, userId: any, reason = 'Zorla kaldırıldı') {
        try {
            const guild = this.client.guilds.cache.get(guildId);
            if (!guild) return { success: false, error: 'Sunucu bulunamadı' };

            const settings = this.db.getMuteSettings(guildId);
            if (!settings) return { success: false, error: 'Mute ayarları bulunamadı' };

            const muteRole = guild.roles.cache.get(settings.mute_role_id);
            if (!muteRole) return { success: false, error: 'Mute rolü bulunamadı' };

            const member = await guild.members.fetch(userId).catch(() => null);
            
            // Mute rolünü kaldır
            if (member && member.roles.cache.has(muteRole.id)) {
                await member.roles.remove(muteRole);
            }

            // Veritabanında mute'u sonlandır
            let dbResult = false;
            if (this.db.endMute) {
                dbResult = this.db.endMute(guildId, userId);
            }

            // Timer'ı durdur
            this.stopUserTimer(guildId, userId);

            console.log(`🔧 Force unmute: ${member ? member.user.tag : userId} (${reason})`);

            return {
                success: true,
                memberRemovedRole: !!member && member.roles.cache.has(muteRole.id),
                dbCleared: dbResult,
                timerStopped: true
            };
        } catch (error: any) {
            console.error(`❌ Force unmute hatası:`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Tüm mute timer'larını yeniden başlatır
     */
    async restartAllTimers() {
        console.log('🔄 Tüm mute timerları yeniden başlatılıyor...');
        
        // Önce tüm timer'ları temizle
        this.cleanupTimers();
        
        // Yeni timer'ları kur
        await this.initializeMuteTimers();
        
        // Periyodik kontrolü yeniden başlat
        this.startPeriodicCheck(5);
        
        console.log('✅ Tüm timerlar yeniden başlatıldı.');
    }

    /**
     * Sistem durumunu getirir
     */
    getSystemStatus() {
        const timers = this.getActiveTimers();
        const dbStatus = this.db ? '<:nc_success:1586389522743164950> Bağlı' : '<:nc_error:1586389445400076321> Bağlı Değil';
        
        return {
            database: dbStatus,
            activeTimers: timers.length,
            totalTimers: this.muteTimers.size,
            intervalActive: !!this.intervalId,
            clientReady: this.client.isReady(),
            clientGuilds: this.client.guilds.cache.size
        };
    }

    /**
     * Debug bilgilerini getirir
     */
    getDebugInfo() {
        return {
            version: '1.0.0',
            timers: {
                total: this.muteTimers.size,
                active: this.getActiveTimers().length,
                list: this.getActiveTimers().map(t => t.key)
            },
            database: {
                connected: !!this.db,
                functions: this.db ? Object.keys(this.db).filter(k => typeof this.db[k] === 'function') : []
            },
            system: this.getSystemStatus()
        };
    }
}

export = MuteManager;