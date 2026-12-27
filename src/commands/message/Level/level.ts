import { AttachmentBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { loadImageCached as loadImage } from '../../../utils/canvasRenderer';
import { formatDuration, formatNumber } from '../../../utils/timeRangeHelper';

// Standart fontları yükle (Sistemde varsa)
GlobalFonts.registerFromPath('C:/Windows/Fonts/arialbd.ttf', 'Arial Bold');
GlobalFonts.registerFromPath('C:/Windows/Fonts/arial.ttf', 'Arial');

const cooldowns = new Map();
const activeCooldownWarnings = new Set();

export = {
    name: 'serverlevel',
    description: 'Level ve XP ilerlemenizi resim olarak gösterir',
    category: 'Kullanıcı',
    aliases: ['serverlvl', 'serverrank', 'serverxp'],

    async execute(message: any, args: any) {
        const cooldownTime = 5000;
        const now = Date.now();
        const userId = message.author.id;

        // --- COOLDOWN KONTROLÜ ---
        if (cooldowns.has(userId)) {
            const expirationTime = cooldowns.get(userId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(userId)) {
                    activeCooldownWarnings.add(userId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs);
                    });
                }
                return;
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => {
            cooldowns.delete(userId);
            activeCooldownWarnings.delete(userId);
        }, cooldownTime);

        // --- LEVEL KOMUTU ---
        try {
            const target = message.mentions.users.first() || message.author;
            const member = message.guild.members.cache.get(target.id);
            if (!member) return message.reply(`${EMOJIS.ERROR} Kullanıcı bulunamadı.`);

            const userData = db.getUserLevel(target.id, message.guild.id);
            const xpForLevel = (level: any) => level * level * 50 + level * 100;

            const currentLevel = userData?.level || 0;
            const totalXp = userData?.xp || 0;
            const rank = db.getUserRank(target.id, message.guild.id) || 1;

            const currentLevelXp = xpForLevel(currentLevel);
            const nextLevelXp = xpForLevel(currentLevel + 1);
            const progressInLevel = totalXp - currentLevelXp;
            const neededForNext = nextLevelXp - currentLevelXp;

            // Mesaj & ses istatistikleri
            const msgActivity = db.getMessageActivity(message.guild.id, target.id, null);
            const voiceActivity = db.getVoiceActivity(message.guild.id, target.id, null);
            const msgCount = msgActivity?.total_count || 0;
            const voiceSeconds = voiceActivity?.total_seconds || 0;

            // --- CANVAS OLUŞTURMA ---
            // Yüksekliği arttırdık — altta mesaj/ses bölümü için
            const canvas = createCanvas(934, 340);
            const ctx = canvas.getContext('2d');

            // 1. Arka plan
            ctx.fillStyle = '#23272A';
            ctx.beginPath();
            ctx.roundRect(0, 0, 934, 340, 15);
            ctx.fill();

            // 2. XP Çubuğu Arka Planı
            const barX = 260;
            const barY = 200;
            const barWidth = 634;
            const barHeight = 36;
            const barRadius = 18;

            ctx.fillStyle = '#484b4e';
            ctx.beginPath();
            ctx.roundRect(barX, barY, barWidth, barHeight, barRadius);
            ctx.fill();

            // 3. XP Çubuğu Dolgu
            const percentage = Math.min(progressInLevel / neededForNext, 1);
            if (percentage > 0) {
                ctx.fillStyle = '#FFD700';
                ctx.beginPath();
                ctx.roundRect(barX, barY, Math.max(barWidth * percentage, barRadius * 2), barHeight, barRadius);
                ctx.fill();
            }

            // 4. Metinler
            ctx.fillStyle = '#FFFFFF';
            
            // Kullanıcı adı
            ctx.font = 'bold 36px Arial';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(member.displayName, 260, 140);

            // Level ve Rank
            ctx.textAlign = 'right';
            
            // RANK değeri
            ctx.font = 'bold 45px Arial';
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(`#${rank}`, 894, 90);
            const rankWidth = ctx.measureText(`#${rank}`).width;
            
            ctx.font = '30px Arial';
            ctx.fillStyle = '#99aab5';
            ctx.fillText('RANK ', 894 - rankWidth, 90);
            const rankTextWidth = ctx.measureText('RANK ').width;

            // LEVEL değeri
            ctx.font = 'bold 45px Arial';
            ctx.fillStyle = '#FFD700';
            ctx.fillText(`${currentLevel}`, 894 - rankWidth - rankTextWidth - 20, 90);
            const levelWidth = ctx.measureText(`${currentLevel}`).width;

            ctx.font = '30px Arial';
            ctx.fillStyle = '#FFD700';
            ctx.fillText('LEVEL ', 894 - rankWidth - rankTextWidth - 20 - levelWidth, 90);

            // XP Metni (Sağ alt çubuğun üstü)
            ctx.font = '24px Arial';
            ctx.fillStyle = '#99aab5';
            ctx.fillText(`/ ${neededForNext} XP`, 894, 185);
            const totalXpWidth = ctx.measureText(`/ ${neededForNext} XP`).width;

            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(`${progressInLevel} `, 894 - totalXpWidth, 185);

            // ═══ YENİ: Mesaj & Ses İstatistikleri Bölümü ═══
            const statsY = 260;

            // Ayırıcı çizgi
            ctx.fillStyle = '#36393F';
            ctx.fillRect(260, statsY - 10, barWidth, 2);

            // Mesaj istatistiği
            ctx.textAlign = 'left';
            ctx.font = '18px Arial';
            ctx.fillStyle = '#5865F2';
            ctx.fillText('MESAJ', 270, statsY + 20);

            ctx.font = 'bold 22px Arial';
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(formatNumber(msgCount), 340, statsY + 20);

            // Ses istatistiği
            ctx.font = '18px Arial';
            ctx.fillStyle = '#9B59B6';
            ctx.fillText('SES', 540, statsY + 20);

            ctx.font = 'bold 22px Arial';
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(formatDuration(voiceSeconds), 590, statsY + 20);

            // 5. Avatar (Daire içine kırpma)
            const avatarUrl = target.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true });
            const avatar = await loadImage(avatarUrl);
            
            ctx.save();
            ctx.beginPath();
            ctx.arc(140, 141, 100, 0, Math.PI * 2, true);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(avatar, 40, 41, 200, 200);
            ctx.restore();

            // Status indicator (Online, Idle vs. Çizilebilir ama şimdilik çevrimiçi durum kapalı kabul edildi)
            // Çizmek istersen: (ctx.fillStyle = '#43B581'; vb., ctx.arc(205, 205, 25...))

            // Resmi Buffer'a çevir ve gönder
            const buffer = await canvas.encode('png');
            const attachment = new AttachmentBuilder(buffer, { name: `rank-${target.id}.png` });

            await message.reply({ files: [attachment] });

        } catch (error) {
            console.error('Level komutu (resim) hatası:', error);
            await message.reply(`${EMOJIS.ERROR} Level resmi oluşturulurken bir hata oluştu.`);
        }
    }
};
