const { AttachmentBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

module.exports = {
    name: 'aşk-ölçer',
    description: 'İki kişi arasındaki aşkı ölçer',
    category: 'Eğlence',
    
    async execute(message, args) {
        const target = message.mentions.users.first();
        
        if (!target) {
            return message.reply(`${EMOJIS.ERROR} Lütfen bir kullanıcı etiketleyin! Örnek: \`.aşk-ölçer @kullanıcı\``);
        }

        if (target.id === message.author.id) {
            return message.reply(`${EMOJIS.ERROR} Kendinle aşkını ölçemezsin!`);
        }

        const loadingMessage = await message.reply('💖 Aşk ölçülüyor...');

        try {
            const lovePercentage = Math.floor(Math.random() * 101);

            const W = 900, H = 450;
            const canvas = createCanvas(W, H);
            const ctx = canvas.getContext('2d');

            // ── Helpers ──
            function roundRect(x, y, w, h, r) {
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
            }

            function heartPath(cx, cy, size) {
                ctx.beginPath();
                const x = cx, y = cy;
                const w = size, h = size;
                const d = w / 2;
                ctx.moveTo(x, y + h * 0.35);
                ctx.bezierCurveTo(x, y, x - d, y, x - d, y + h * 0.25);
                ctx.bezierCurveTo(x - d, y + h * 0.55, x, y + h * 0.7, x, y + h);
                ctx.bezierCurveTo(x, y + h * 0.7, x + d, y + h * 0.55, x + d, y + h * 0.25);
                ctx.bezierCurveTo(x + d, y, x, y, x, y + h * 0.35);
                ctx.closePath();
            }

            function drawHeart(cx, cy, size, color) {
                ctx.save();
                ctx.fillStyle = color || '#ff3366';
                heartPath(cx, cy, size);
                ctx.fill();
                ctx.restore();
            }

            function fitText(text, maxWidth, startSize) {
                let fontSize = startSize;
                do {
                    ctx.font = `bold ${fontSize}px sans-serif`;
                    fontSize--;
                } while (ctx.measureText(text).width > maxWidth && fontSize > 14);
                return ctx.font;
            }

            // ── Background ──
            const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W * 0.7);
            bgGrad.addColorStop(0, '#8b1a1a');
            bgGrad.addColorStop(0.6, '#5c0a0a');
            bgGrad.addColorStop(1, '#2a0303');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, W, H);

            // ── Top curtain ──
            ctx.fillStyle = '#a01010';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(W, 0);
            ctx.lineTo(W, 35);
            ctx.quadraticCurveTo(W * 0.75, 60, W / 2, 50);
            ctx.quadraticCurveTo(W * 0.25, 40, 0, 55);
            ctx.closePath();
            ctx.fill();

            // ── Bottom bar ──
            ctx.fillStyle = '#a01010';
            ctx.fillRect(0, H - 14, W, 14);

            // ── Heart borders (alternating colors) ──
            const borderColors = ['#ff3366', '#ff6699', '#ff99b3', '#ff4d80', '#cc2952'];
            for (let i = 0; i < W; i += 36) {
                const c = borderColors[Math.floor(i / 36) % borderColors.length];
                drawHeart(i + 18, -2, 12, c);
                drawHeart(i + 18, H - 22, 12, c);
            }

            // ── Side hearts ──
            const sideColors = ['rgba(255,80,80,0.3)', 'rgba(255,140,180,0.25)', 'rgba(255,60,100,0.2)'];
            for (let i = 0; i < H; i += 42) {
                const c = sideColors[Math.floor(i / 42) % sideColors.length];
                drawHeart(6, i, 9, c);
                drawHeart(W - 6, i, 9, c);
            }

            // ── Top center hearts ──
            drawHeart(W / 2, 8, 38, '#ff2255');
            drawHeart(W / 2 - 48, 18, 18, '#ff6699');
            drawHeart(W / 2 + 48, 18, 18, '#ff99cc');
            drawHeart(W / 2 - 82, 14, 11, '#ffccdd');
            drawHeart(W / 2 + 82, 14, 11, '#ffccdd');

            // ── Avatars ──
            const [avatar1, avatar2] = await Promise.all([
                loadImage(message.author.displayAvatarURL({ extension: 'png', size: 512 })),
                loadImage(target.displayAvatarURL({ extension: 'png', size: 512 }))
            ]);

            // ── Usernames (auto-sized) ──
            let name1 = message.author.displayName || message.author.username;
            let name2 = target.displayName || target.username;

            ctx.textAlign = 'center';

            // Name 1
            fitText(name1, 260, 36);
            ctx.fillStyle = '#000000';
            ctx.fillText(name1, 182, 92);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(name1, 180, 90);

            // Name 2
            fitText(name2, 260, 36);
            ctx.fillStyle = '#000000';
            ctx.fillText(name2, W - 182, 92);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(name2, W - 180, 90);

            // ── Avatar frames ──
            const avSize = 240;
            const av1X = 60, av1Y = 110;
            const av2X = W - 60 - avSize, av2Y = 110;

            // Glow
            ctx.shadowColor = '#ff3366';
            ctx.shadowBlur = 20;
            ctx.fillStyle = 'rgba(255, 51, 102, 0.3)';
            roundRect(av1X - 4, av1Y - 4, avSize + 8, avSize + 8, 22);
            ctx.fill();
            roundRect(av2X - 4, av2Y - 4, avSize + 8, avSize + 8, 22);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Avatar 1
            ctx.save();
            roundRect(av1X, av1Y, avSize, avSize, 18);
            ctx.clip();
            ctx.drawImage(avatar1, av1X, av1Y, avSize, avSize);
            ctx.restore();
            ctx.strokeStyle = '#ff4d4d';
            ctx.lineWidth = 4;
            roundRect(av1X, av1Y, avSize, avSize, 18);
            ctx.stroke();

            // Avatar 2
            ctx.save();
            roundRect(av2X, av2Y, avSize, avSize, 18);
            ctx.clip();
            ctx.drawImage(avatar2, av2X, av2Y, avSize, avSize);
            ctx.restore();
            ctx.strokeStyle = '#ff4d4d';
            ctx.lineWidth = 4;
            roundRect(av2X, av2Y, avSize, avSize, 18);
            ctx.stroke();

            // ── Love Meter ──
            const meterX = W / 2 - 42;
            const meterY = 110;
            const meterW = 84;
            const meterH = avSize;

            // Glow
            ctx.shadowColor = '#ff3366';
            ctx.shadowBlur = 15;
            ctx.fillStyle = 'rgba(255, 51, 102, 0.2)';
            roundRect(meterX - 3, meterY - 3, meterW + 6, meterH + 6, 18);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Background
            ctx.fillStyle = '#2a0303';
            roundRect(meterX, meterY, meterW, meterH, 15);
            ctx.fill();
            ctx.strokeStyle = '#cc3333';
            ctx.lineWidth = 3;
            roundRect(meterX, meterY, meterW, meterH, 15);
            ctx.stroke();

            // Fill
            const fillH = (lovePercentage / 100) * meterH;
            const fillY = meterY + meterH - fillH;

            ctx.save();
            roundRect(meterX, meterY, meterW, meterH, 15);
            ctx.clip();
            const fillGrad = ctx.createLinearGradient(0, fillY, 0, meterY + meterH);
            fillGrad.addColorStop(0, '#ffcccc');
            fillGrad.addColorStop(1, '#ff6688');
            ctx.fillStyle = fillGrad;
            ctx.fillRect(meterX, fillY, meterW, fillH);
            ctx.restore();

            // Percentage text
            ctx.textAlign = 'center';
            ctx.font = 'bold 32px sans-serif';
            const textY = fillY > meterY + 45 ? fillY - 10 : fillY + 35;
            ctx.fillStyle = '#000000';
            ctx.fillText(`${lovePercentage}%`, W / 2 + 1, textY + 1);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(`${lovePercentage}%`, W / 2, textY);

            // Heart ticks (filled when reached, outlined when not)
            const tickData = [
                { level: 20, activeColor: '#ff3366' },
                { level: 40, activeColor: '#ff2255' },
                { level: 60, activeColor: '#ff1144' },
                { level: 80, activeColor: '#ee0033' },
                { level: 100, activeColor: '#dd0022' }
            ];
            for (const tick of tickData) {
                const y = meterY + meterH - (meterH * (tick.level / 100));
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(meterX + meterW + 8, y);
                ctx.lineTo(meterX + meterW + 25, y);
                ctx.stroke();

                const hx = meterX + meterW + 40, hy = y - 8, hs = 14;
                if (lovePercentage >= tick.level) {
                    // Dolu kalp
                    drawHeart(hx, hy, hs, tick.activeColor);
                } else {
                    // Boş kalp (sadece kenar çizgisi)
                    ctx.save();
                    ctx.strokeStyle = 'rgba(255, 180, 200, 0.6)';
                    ctx.lineWidth = 2;
                    heartPath(hx, hy, hs);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // ── Love message ──
            let loveMsg = '';
            if (lovePercentage <= 10) loveMsg = '💔 Aranızda hiçbir şey yok gibi görünüyor...';
            else if (lovePercentage <= 25) loveMsg = '🌧️ Çok az bir bağ var, ama umut her zaman vardır!';
            else if (lovePercentage <= 40) loveMsg = '🤔 İlişkide biraz daha çaba göstermek gerek!';
            else if (lovePercentage <= 55) loveMsg = '😊 Fena değil! Uyum artmaya başlıyor.';
            else if (lovePercentage <= 70) loveMsg = '🥰 Güçlü bir bağ var! Birbirinize yaklaşıyorsunuz.';
            else if (lovePercentage <= 85) loveMsg = '💖 Harika bir uyum! Birbiriniz için yaratılmışsınız.';
            else if (lovePercentage <= 95) loveMsg = '🔥 Muhteşem! Bu aşk gerçek aşk!';
            else loveMsg = '💍 Kusursuz uyum! Ruh eşleriniz birbiriniz!';

            // ── Encode & Send ──
            const buffer = await canvas.encode('png');
            const attachment = new AttachmentBuilder(buffer, { name: 'ask-olcer.png' });

            const finalContent = loveMsg;

            await loadingMessage.edit({ content: finalContent, files: [attachment] });
        } catch (error) {
            console.error('Aşk ölçer hata:', error);
            await loadingMessage.edit(`${EMOJIS.ERROR} Aşk ölçülürken bir hata oluştu.`);
        }
    }
};