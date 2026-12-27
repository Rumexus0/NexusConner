import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('./databaseHandler');

class LevelHandler {
    XP_MIN!: any;
    XP_MAX!: any;
    XP_COOLDOWN!: any;
    LEVEL_MILESTONES!: any;
    constructor() {
        // XP ayarları
        this.XP_MIN = 15;           // Mesaj başına minimum XP
        this.XP_MAX = 25;           // Mesaj başına maksimum XP
        this.XP_COOLDOWN = 60000;   // XP kazanma bekleme süresi (60 saniye - spam XP engeli)

        // Level milestone'ları ve gerekli toplam XP
        // Her 10 level'da milestone var
        this.LEVEL_MILESTONES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

        // Veritabanı tablolarını oluştur
        db.initLevelTables();
    }

    /**
     * Belirli bir level için gereken toplam XP'yi hesaplar
     * Formül: level * level * 50 + level * 100
     * Level 1 = 150 XP, Level 10 = 6000 XP, Level 50 = 130000 XP, Level 100 = 510000 XP
     */
    xpForLevel(level: any) {
        return level * level * 50 + level * 100;
    }

    /**
     * Toplam XP'den mevcut level'ı hesaplar
     */
    calculateLevel(totalXp: any) {
        let level = 0;
        while (this.xpForLevel(level + 1) <= totalXp) {
            level++;
        }
        return level;
    }

    /**
     * Rastgele XP miktarı üretir
     */
    getRandomXp() {
        return Math.floor(Math.random() * (this.XP_MAX - this.XP_MIN + 1)) + this.XP_MIN;
    }

    /**
     * İlerleme çubuğu oluşturur
     */
    createProgressBar(current: any, total: any, length = 12) {
        const percentage = Math.min(current / total, 1);
        const filled = Math.round(length * percentage);
        const empty = length - filled;
        const filledBar = '█'.repeat(filled);
        const emptyBar = '░'.repeat(empty);
        return `${filledBar}${emptyBar}`;
    }

    /**
     * Mesaj gönderildiğinde XP kazandırır ve level atlama kontrolü yapar
     * @returns {Object|null} Level atladıysa { oldLevel, newLevel, totalXp } döner
     */
    async handleMessage(message: any) {
        if (!message.guild || message.author.bot) return null;

        const userId = message.author.id;
        const guildId = message.guild.id;

        // XP cooldown kontrolü (spam engeli)
        const lastXpTime = db.getLastXpTime(userId, guildId);
        if (Date.now() - lastXpTime < this.XP_COOLDOWN) {
            return null; // Henüz XP kazanamaz
        }

        // Max Level (100) Kontrolü
        const currentUserData = db.getUserLevel(userId, guildId);
        if (currentUserData && currentUserData.level >= 100) {
            return null; // Kullanıcı Max Level'a ulaştıysa artık XP kazanamaz
        }

        // Rastgele XP ver
        const xpAmount = this.getRandomXp();
        const userData = db.addXp(userId, guildId, xpAmount);

        if (!userData) return null;

        // Level hesapla
        const oldLevel = userData.level;
        const newLevel = this.calculateLevel(userData.xp);

        // Level atladı mı?
        if (newLevel > oldLevel) {
            // Veritabanında güncelle
            db.setUserLevel(userId, guildId, newLevel);

            // Level-up duyurusu gönder
            await this.sendLevelUpAnnouncement(message, oldLevel, newLevel);

            // Milestone rolü ver (10, 20, 30, ... , 100)
            await this.checkAndAssignRoles(message, newLevel);

            return { oldLevel, newLevel, totalXp: userData.xp };
        }

        return null;
    }

    /**
     * Level atlama duyurusu gönderir
     */
    async sendLevelUpAnnouncement(message: any, oldLevel: any, newLevel: any) {
        try {
            let channel = null;
            const settings = db.getLevelSettings(message.guild.id);
            
            if (settings && settings.announce_channel_id) {
                channel = message.guild.channels.cache.get(settings.announce_channel_id);
            }

            // Fallback: level-log adında bir kanal varsa onu kullan
            if (!channel) {
                channel = message.guild.channels.cache.find((c: any) => c.name === 'level-log');
            }

            if (!channel) return;

            const member = message.member;
            const userData = db.getUserLevel(message.author.id, message.guild.id);
            const nextLevelXp = this.xpForLevel(newLevel + 1);
            const currentLevelXp = this.xpForLevel(newLevel);
            const progressInLevel = userData.xp - currentLevelXp;
            const neededForNext = nextLevelXp - currentLevelXp;

            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setAuthor({
                    name: `${member.displayName} leveled up!`,
                    iconURL: message.author.displayAvatarURL({ dynamic: true })
                })
                .setDescription(
                    `<@${message.author.id}> Tebrikler! **Level ${newLevel}**'e ulaştın! 🥳`
                )
                .setThumbnail(message.author.displayAvatarURL({ dynamic: true, size: 128 }))
                .setFooter({
                    text: `${message.guild.name}`,
                    iconURL: message.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            // Kazanılan rolleri bul
            const levelRoles = db.getLevelRoles(message.guild.id);
            const gainedRoles = [];
            for (let i = oldLevel + 1; i <= newLevel; i++) {
                const roleId = levelRoles[i.toString()];
                if (roleId) {
                    gainedRoles.push(`<@&${roleId}>`);
                }
            }

            if (gainedRoles.length > 0) {
                embed.addFields({
                    name: `${EMOJIS.TROPHY} Yeni Rol(ler) Kazanıldı!`,
                    value: gainedRoles.join('\n'),
                    inline: false
                });
            }

            await channel.send({ embeds: [embed] });
        } catch (error) {
            console.error('Level duyurusu hatası:', error);
        }
    }

    /**
     * Ulaşılan seviyedeki (ve altındaki) rolleri verir
     */
    async checkAndAssignRoles(message: any, newLevel: any) {
        try {
            const levelRoles = db.getLevelRoles(message.guild.id);
            if (!levelRoles || Object.keys(levelRoles).length === 0) return;

            const member = message.member;
            if (!member) return;

            // 1'den ulaşılan seviyeye kadar tüm rolleri kontrol et
            for (let level = 1; level <= newLevel; level++) {
                const roleId = levelRoles[level.toString()];
                if (roleId) {
                    const role = message.guild.roles.cache.get(roleId);
                    if (role && !member.roles.cache.has(roleId)) {
                        await member.roles.add(role, `Level ${level} rolü`);
                    }
                }
            }
        } catch (error) {
            console.error('Level rolü verme hatası:', error);
        }
    }
}

export = LevelHandler;
