import { EmbedBuilder } from 'discord.js';
import * as pgDb from '../../../handlers/pgClient';

// AFK verilerini global Map + PostgreSQL (fallback SQLite) ile senkron tut
function getAfkStore(): Map<string, any> {
    if (!global.afkUsers) {
        global.afkUsers = new Map();
    }
    return global.afkUsers as Map<string, any>;
}
const afkTimers = new Map();

export = {
    name: 'afk',
    aliases: ['away', 'brb'],
    description: 'AFK moduna geçer',
    category: 'Kullanıcı',
    
    async execute(message: any, args: any) {
        const afkUsers = getAfkStore();
        const afkKey = `${message.guild.id}-${message.author.id}`;
        
        // ✅ SADECE REAKSİYON
        await message.react('✅');
        
        // AFK'dan çıkış
        if (afkUsers.has(afkKey)) {
            const afkData = afkUsers.get(afkKey);
            
            // Zamanlayıcıyı durdur
            if (afkTimers.has(afkKey)) {
                clearInterval(afkTimers.get(afkKey));
                afkTimers.delete(afkKey);
            }
            
            // İsmi eski haline döndür
            if (afkData.nicknameChanged) {
                try {
                    await message.member.setNickname(afkData.originalNickname);
                } catch (err) {}
            }
            
            // AFK listesinden çıkar (RAM + PostgreSQL)
            afkUsers.delete(afkKey);
            await pgDb.deleteAfkUser(afkKey);
            
        } else {
            // AFK'ya giriş
            const reason = args.join(' ') || 'Sebep belirtilmedi';
            const originalNickname = message.member.nickname || message.author.username;
            
            // AFK verisini kaydet
            const afkData = {
                reason: reason,
                time: Date.now(),
                originalNickname: originalNickname,
                nicknameChanged: false,
                userId: message.author.id,
                guildId: message.guild.id,
                username: message.author.username
            };
            
            // İsmi değiştirmeyi dene
            try {
                const newNickname = `[AFK] ${originalNickname}`.substring(0, 32);
                await message.member.setNickname(newNickname);
                afkData.nicknameChanged = true;
            } catch (err) {}
            
            // AFK listesine ekle (RAM + PostgreSQL)
            afkUsers.set(afkKey, afkData);
            await pgDb.setAfkUser(afkKey, afkData);
            
            // AFK durum mesajını başlat
            startAFKStatusUpdate(message, afkKey, afkData);
        }
        
        // Komut mesajını 2 saniye sonra sil
        setTimeout(() => {
            message.delete().catch(() => {});
        }, 2000);
    }
};

// Sürekli güncellenen AFK durum mesajı
function startAFKStatusUpdate(message: any, afkKey: any, afkData: any) {
    const sendInitialMessage = async () => {
        try {
            const timeStr = calculateTime(afkData.time);
            const statusMsg = await message.channel.send(`⏸️ **${message.author}** AFK modunda (${timeStr}) - Sebep: ${afkData.reason}`);
            
            // Her 5 saniyede bir güncelle
            const timer = setInterval(async () => {
                try {
                    if (!getAfkStore().has(afkKey)) {
                        clearInterval(timer);
                        afkTimers.delete(afkKey);
                        return;
                    }
                    
                    const msg = await message.channel.messages.fetch(statusMsg.id).catch(() => null);
                    if (msg) {
                        const updatedTime = calculateTime(afkData.time);
                        await msg.edit(`⏸️ **${message.author}** AFK modunda (${updatedTime}) - Sebep: ${afkData.reason}`);
                    } else {
                        clearInterval(timer);
                        afkTimers.delete(afkKey);
                    }
                } catch (error) {
                    clearInterval(timer);
                    afkTimers.delete(afkKey);
                }
            }, 5000);
            
            afkTimers.set(afkKey, timer);
            
            // 30 dakika sonra durdur
            setTimeout(() => {
                if (afkTimers.has(afkKey)) {
                    clearInterval(afkTimers.get(afkKey));
                    afkTimers.delete(afkKey);
                    statusMsg.delete().catch(() => {});
                }
            }, 30 * 60 * 1000);
            
        } catch (error) {
            console.log('AFK durum mesajı hatası:', error);
        }
    };
    
    sendInitialMessage();
}

// Zamanı hesapla fonksiyonu
function calculateTime(startTime: any) {
    const now = Date.now();
    const diff = now - startTime;
    
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    let timeString = '';
    
    if (days > 0) timeString += `${days} gün `;
    if (hours > 0) timeString += `${hours % 24} saat `;
    if (minutes > 0) timeString += `${minutes % 60} dakika `;
    timeString += `${seconds % 60} saniye`;
    
    return timeString.trim();
}

// Export
module.exports.afkUsers = getAfkStore();
module.exports.afkTimers = afkTimers;
module.exports.calculateTime = calculateTime;