import { AttachmentBuilder, ContainerBuilder, TextDisplayBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags } from 'discord.js';
import { createCanvas } from '@napi-rs/canvas';
import { loadImageCached } from '../../../utils/canvasRenderer';
import nexusCore = require('../../../utils/nexusCore');
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'aşk-ölçer',
    description: 'İki kişi arasındaki aşkı ölçer',
    category: 'Eğlence',

    async execute(message: any, args: any) {
        const target = message.mentions.users.first();

        if (!target) {
            return message.reply(`${EMOJIS.ERROR} Lütfen bir kullanıcı etiketleyin! Örnek: \`.aşk-ölçer @kullanıcı\``);
        }

        if (target.id === message.author.id) {
            return message.reply(`${EMOJIS.ERROR} Kendinle aşkını ölçemezsin!`);
        }

        const loadingMessage = await message.reply(`${EMOJIS.LOADING} Aşk ölçülüyor, GIF hazırlanıyor...`);

        try {
            const lovePercentage = Math.floor(Math.random() * 101);

            let theme, loveMsg, accentColor;
            if (lovePercentage <= 25) {
                accentColor = 0x64748B;
                theme = { bg1: '#232946', bg2: '#121629', bar1: '#64748B', bar2: '#94A3B8', glow: '#64748B', heart: '#94A3B8', sparkle: '#CBD5E1', ring: '#475569' };
                loveMsg = lovePercentage <= 10
                    ? 'Aranızda pek bir kıvılcım yok gibi görünüyor...'
                    : 'Küçük bir bağ var, zamanla gelişebilir!';
            } else if (lovePercentage <= 55) {
                accentColor = 0xF472B6;
                theme = { bg1: '#5B1A3A', bg2: '#1F0714', bar1: '#EC4899', bar2: '#F9A8D4', glow: '#EC4899', heart: '#F472B6', sparkle: '#FBCFE8', ring: '#DB2777' };
                loveMsg = lovePercentage <= 40
                    ? 'Biraz daha çaba göstermek gerekiyor!'
                    : 'Fena değil! Uyum artmaya başlıyor.';
            } else if (lovePercentage <= 85) {
                accentColor = 0xE11D48;
                theme = { bg1: '#881337', bg2: '#2B0612', bar1: '#F43F5E', bar2: '#FDA4AF', glow: '#FF2D55', heart: '#FF3366', sparkle: '#FFE4E6', ring: '#E11D48' };
                loveMsg = lovePercentage <= 70
                    ? 'Güçlü bir bağ var! Birbirinize çok yaklaşıyorsunuz.'
                    : 'Harika bir uyum! Birbiriniz için yaratılmış gibisiniz.';
            } else {
                accentColor = 0xF59E0B;
                theme = { bg1: '#9F1239', bg2: '#3B0712', bar1: '#F59E0B', bar2: '#FF3366', glow: '#FBBF24', heart: '#FF1744', sparkle: '#FDE68A', ring: '#F59E0B' };
                loveMsg = lovePercentage <= 95
                    ? 'Muhteşem! Bu aşk gerçek aşk!'
                    : 'Kusursuz uyum! Tam bir ruh eşi eşleşmesi!';
            }

            const W = 640, H = 320;
            const canvas = createCanvas(W, H);
            const ctx = canvas.getContext('2d');

            const [avatar1, avatar2] = await Promise.all([
                loadImageCached(message.author.displayAvatarURL({ extension: 'png', size: 256 })),
                loadImageCached(target.displayAvatarURL({ extension: 'png', size: 256 }))
            ]);

            const name1 = (message.author.displayName || message.author.username).slice(0, 18);
            const name2 = (target.displayName || target.username).slice(0, 18);

            const roundRect = (x: any, y: any, w: any, h: any, r: any) => {
                ctx.beginPath();
                ctx.moveTo(x + r, y);
                ctx.lineTo(x + w - r, y);
                ctx.quadraticCurveTo(x + w, y, x + w, y + r);
                ctx.lineTo(x + w, y + h - r);
                ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
                ctx.lineTo(x + r, y + h);
                ctx.quadraticCurveTo(x, y + h, x, y + h - r);
                ctx.lineTo(x, y + r);
                ctx.quadraticCurveTo(x, y, x + r, y);
                ctx.closePath();
            };

            const drawHeart = (cx: any, cy: any, size: any, color: any, alpha = 1) => {
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = color;
                ctx.beginPath();
                const d = size / 2;
                ctx.moveTo(cx, cy + size * 0.35);
                ctx.bezierCurveTo(cx, cy, cx - d, cy, cx - d, cy + size * 0.25);
                ctx.bezierCurveTo(cx - d, cy + size * 0.55, cx, cy + size * 0.72, cx, cy + size);
                ctx.bezierCurveTo(cx, cy + size * 0.72, cx + d, cy + size * 0.55, cx + d, cy + size * 0.25);
                ctx.bezierCurveTo(cx + d, cy, cx, cy, cx, cy + size * 0.35);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            };

            const particles = Array.from({ length: 14 }, (_, idx) => ({
                x: (idx * 47 + 28) % (W - 40) + 20,
                baseY: (idx * 61) % H,
                speed: 10 + (idx % 4) * 5,
                size: 8 + (idx % 3) * 4,
                phase: idx * 0.7
            }));

            const framesRgba = [];
            const delaysCs = [];

            const totalFrames = 18;
            const avSize = 156;
            const av1X = 48, av1Y = 82;
            const av2X = W - 48 - avSize, av2Y = 82;
            const meterX = W / 2 - 34, meterY = 82, meterW = 68, meterH = avSize;

            for (let f = 0; f < totalFrames; f++) {
                // Smooth ease-out fill in first 12 frames, hold + pulse in last 6
                const progress = f < 12 ? 1 - Math.pow(1 - (f + 1) / 12, 3) : 1;
                const currentPct = Math.round(lovePercentage * progress);
                const pulse = Math.sin((f / totalFrames) * Math.PI * 2) * 0.5 + 0.5;

                // Background gradient
                const bg = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * 0.7);
                bg.addColorStop(0, theme.bg1);
                bg.addColorStop(1, theme.bg2);
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, W, H);

                // Floating hearts / particles
                for (const p of particles) {
                    const y = ((p.baseY - f * p.speed) % H + H) % H;
                    const alpha = lovePercentage <= 25 ? 0.16 + pulse * 0.12 : 0.25 + pulse * 0.25;
                    drawHeart(p.x + Math.sin(f * 0.5 + p.phase) * 6, y, p.size, p.size > 11 ? theme.sparkle : theme.heart, alpha);
                }

                // Header pulsing heart
                const topHeartSize = 26 + pulse * 7;
                drawHeart(W / 2, 14 - (topHeartSize - 26) / 2, topHeartSize, theme.heart, 0.95);

                // Names
                ctx.textAlign = 'center';
                ctx.font = 'bold 21px sans-serif';
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fillText(name1, av1X + avSize / 2 + 1, 67);
                ctx.fillText(name2, av2X + avSize / 2 + 1, 67);
                ctx.fillStyle = '#FFFFFF';
                ctx.fillText(name1, av1X + avSize / 2, 66);
                ctx.fillText(name2, av2X + avSize / 2, 66);

                // Avatars with pulsing ring
                const drawAvatar = (img: any, x: any, y: any) => {
                    ctx.save();
                    ctx.shadowColor = theme.glow;
                    ctx.shadowBlur = 10 + pulse * 14;
                    ctx.fillStyle = 'rgba(255,255,255,0.08)';
                    roundRect(x - 3, y - 3, avSize + 6, avSize + 6, 20);
                    ctx.fill();
                    ctx.restore();

                    ctx.save();
                    roundRect(x, y, avSize, avSize, 18);
                    ctx.clip();
                    ctx.drawImage(img, x, y, avSize, avSize);
                    ctx.restore();

                    ctx.strokeStyle = theme.ring;
                    ctx.lineWidth = 3.5;
                    roundRect(x, y, avSize, avSize, 18);
                    ctx.stroke();
                };
                drawAvatar(avatar1, av1X, av1Y);
                drawAvatar(avatar2, av2X, av2Y);

                // Love meter frame
                ctx.fillStyle = 'rgba(15, 10, 20, 0.78)';
                roundRect(meterX, meterY, meterW, meterH, 16);
                ctx.fill();

                // Animated liquid fill
                const fillH = Math.max(4, (currentPct / 100) * meterH);
                const fillY = meterY + meterH - fillH;
                ctx.save();
                roundRect(meterX, meterY, meterW, meterH, 16);
                ctx.clip();
                const barGrad = ctx.createLinearGradient(0, fillY, 0, meterY + meterH);
                barGrad.addColorStop(0, theme.bar2);
                barGrad.addColorStop(1, theme.bar1);
                ctx.fillStyle = barGrad;
                ctx.fillRect(meterX, fillY, meterW, fillH);
                ctx.restore();

                ctx.strokeStyle = theme.ring;
                ctx.lineWidth = 3;
                roundRect(meterX, meterY, meterW, meterH, 16);
                ctx.stroke();

                // Live percentage inside meter
                ctx.textAlign = 'center';
                ctx.font = 'bold 24px sans-serif';
                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                ctx.fillText(`${currentPct}%`, W / 2 + 1, meterY + meterH / 2 + 9);
                ctx.fillStyle = '#FFFFFF';
                ctx.fillText(`${currentPct}%`, W / 2, meterY + meterH / 2 + 8);

                // Bottom caption bar
                ctx.font = 'bold 17px sans-serif';
                ctx.fillStyle = 'rgba(255,255,255,0.92)';
                ctx.fillText(`%${lovePercentage}  •  ${loveMsg}`, W / 2, H - 28);

                const imgData = ctx.getImageData(0, 0, W, H);
                framesRgba.push(Buffer.from(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength));
                delaysCs.push(f >= 12 ? 22 : 9);
            }

            const buffer = nexusCore.encodeGifFromRGBA(W, H, delaysCs, framesRgba);
            const attachment = new AttachmentBuilder(buffer, { name: 'ask-olcer.gif' });

            const container = new ContainerBuilder()
                .setAccentColor(accentColor)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `### ${lovePercentage >= 80 ? EMOJIS.FIRE : lovePercentage >= 50 ? EMOJIS.SPARKLE : EMOJIS.INFO} Aşk Ölçer — **%${lovePercentage}**\n` +
                        `${EMOJIS.USER} ${message.author}  ×  ${target}\n` +
                        `${loveMsg}`
                    )
                )
                .addMediaGalleryComponents(
                    new MediaGalleryBuilder().addItems(
                        new MediaGalleryItemBuilder().setURL('attachment://ask-olcer.gif')
                    )
                );

            await loadingMessage.edit({
                content: null,
                embeds: [],
                components: [container],
                files: [attachment],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error('Aşk ölçer hata:', error);
            await loadingMessage.edit(`${EMOJIS.ERROR} Aşk ölçülürken bir hata oluştu.`);
        }
    }
};
