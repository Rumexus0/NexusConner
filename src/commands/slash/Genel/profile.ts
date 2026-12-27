import { SlashCommandBuilder, AttachmentBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { createCanvas } from '@napi-rs/canvas';
import { loadImageCached as loadImage } from '../../../utils/canvasRenderer';
import moment = require('moment');
require('moment/locale/tr');
moment.locale('tr');

export = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('Kullanıcının profil kartını oluşturur.')
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .addUserOption(option => 
            option.setName('kullanici')
                .setDescription('Profiline bakmak istediğiniz kullanıcı')
                .setRequired(false)
        ),
        
    async execute(interaction: any) {
        let targetUser = interaction.options.getUser('kullanici') || interaction.user;
        let targetMember = null;
        
        if (interaction.guild) {
            try {
                targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
            } catch (e) {}
        }
        
        await interaction.deferReply();

        try {
            const fetchedUser = await targetUser.fetch(true);
            const bannerUrl = fetchedUser.bannerURL({ extension: 'png', size: 1024 });
            const hasBanner = !!bannerUrl;

            let bgColor = fetchedUser.hexAccentColor;
            if (!bgColor && fetchedUser.accentColor) {
                bgColor = `#${fetchedUser.accentColor.toString(16).padStart(6, '0')}`;
            }

            if (!bgColor) {
                try {
                    const avatarUrl = targetUser.displayAvatarURL({ extension: 'png', size: 64 });
                    const avatarForColor = await loadImage(avatarUrl);
                    const tempCanvas = createCanvas(64, 64);
                    const tempCtx = tempCanvas.getContext('2d');
                    tempCtx.drawImage(avatarForColor, 0, 0, 64, 64);
                    const imgData = tempCtx.getImageData(0, 0, 64, 64).data;
                    let r = 0, g = 0, b = 0, count = 0;
                    for (let i = 0; i < imgData.length; i += 4) {
                        if (imgData[i + 3] > 127) {
                            r += imgData[i];
                            g += imgData[i + 1];
                            b += imgData[i + 2];
                            count++;
                        }
                    }
                    if (count > 0) {
                        r = Math.floor(r / count);
                        g = Math.floor(g / count);
                        b = Math.floor(b / count);
                        bgColor = `#${(1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1)}`;
                    } else {
                        bgColor = '#1e1f22';
                    }
                } catch (e) {
                    bgColor = '#1e1f22';
                }
            }

            const canvasWidth = 1200;
            const canvasHeight = 900;
            const canvas = createCanvas(canvasWidth, canvasHeight);
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);

            if (hasBanner) {
                try {
                    const bannerImg = await loadImage(bannerUrl);
                    const scale = Math.max(canvasWidth / bannerImg.width, canvasHeight / bannerImg.height);
                    const bw = bannerImg.width * scale;
                    const bh = bannerImg.height * scale;
                    const bx = (canvasWidth - bw) / 2;
                    const by = (canvasHeight - bh) / 2;
                    ctx.drawImage(bannerImg, bx, by, bw, bh);

                    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
                    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
                } catch (e) {}
            } else {
                const gradient = ctx.createLinearGradient(0, 0, 0, canvasHeight);
                gradient.addColorStop(0, 'rgba(0, 0, 0, 0.1)');
                gradient.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
                ctx.fillStyle = gradient;
                ctx.fillRect(0, 0, canvasWidth, canvasHeight);
            }

            const username = targetMember?.nickname || targetUser.displayName || targetUser.username;
            const userId = targetUser.id;
            const accountDate = moment(targetUser.createdAt).format('DD MMMM YYYY HH:mm');
            const serverDate = targetMember ? moment(targetMember.joinedAt).format('DD MMMM YYYY HH:mm') : 'Sunucuda değil';
            const boostDate = targetMember?.premiumSince ? moment(targetMember.premiumSince).format('DD MMMM YYYY HH:mm') : 'Aktif değil';

            let rawStatus = targetMember?.presence?.status || 'offline';
            let statusText = 'Çevrimdışı';
            let statusColor = '#747F8D';

            if (rawStatus === 'online') { statusText = 'Çevrimiçi'; statusColor = '#43B581'; }
            else if (rawStatus === 'idle') { statusText = 'Boşta'; statusColor = '#FAA61A'; }
            else if (rawStatus === 'dnd') { statusText = 'Rahatsız Etmeyin'; statusColor = '#F04747'; }

            const customStatusActivity = targetMember?.presence?.activities.find((a: any) => a.type === 4);
            const customStatusText = customStatusActivity ? (customStatusActivity.state || '') : 'Özel durum yok.';
            const spotifyActivity = targetMember?.presence?.activities.find((a: any) => a.name === 'Spotify' && a.type === 2);

            const textStartX = 380;
            let currentY;

            try {
                const avatarUrl = targetUser.displayAvatarURL({ extension: 'png', size: 512, forceStatic: true });
                const avatarImage = await loadImage(avatarUrl);
                const avatarRadius = 105;
                const avatarX = 100;
                const avatarY = 60;
                ctx.save();
                ctx.beginPath();
                ctx.arc(avatarX + avatarRadius, avatarY + avatarRadius, avatarRadius, 0, Math.PI * 2, true);
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(avatarImage, avatarX, avatarY, avatarRadius * 2, avatarRadius * 2);
                ctx.restore();

                ctx.beginPath();
                ctx.arc(avatarX + avatarRadius, avatarY + avatarRadius, avatarRadius, 0, Math.PI * 2, true);
                ctx.lineWidth = 4;
                ctx.strokeStyle = '#cccccc';
                ctx.stroke();
                ctx.closePath();
            } catch (e) {}

            currentY = hasBanner ? 100 : 90;
            ctx.font = 'bold 45px sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(username, textStartX, currentY);

            currentY += 40;
            ctx.font = '25px sans-serif';
            ctx.fillStyle = '#b9bbbe';
            ctx.fillText(`@${targetUser.username}`, textStartX, currentY);

            currentY += 45;
            const statusX = textStartX + 10;
            const statusY = currentY - 7;
            const statusRadius = 12;
            const stCanvas = createCanvas(30, 30);
            const stCtx = stCanvas.getContext('2d');
            const stX = 15;
            const stY = 15;

            if (rawStatus === 'online') {
                stCtx.fillStyle = '#43B581';
                stCtx.beginPath(); stCtx.arc(stX, stY, statusRadius, 0, Math.PI * 2); stCtx.fill();
            } else if (rawStatus === 'idle') {
                stCtx.fillStyle = '#FAA61A';
                stCtx.beginPath(); stCtx.arc(stX, stY, statusRadius, 0, Math.PI * 2); stCtx.fill();
                stCtx.globalCompositeOperation = 'destination-out';
                stCtx.beginPath(); stCtx.arc(stX - 4, stY - 4, statusRadius - 2, 0, Math.PI * 2); stCtx.fill();
            } else if (rawStatus === 'dnd') {
                stCtx.fillStyle = '#F04747';
                stCtx.beginPath(); stCtx.arc(stX, stY, statusRadius, 0, Math.PI * 2); stCtx.fill();
                stCtx.globalCompositeOperation = 'destination-out';
                stCtx.beginPath(); stCtx.roundRect(stX - 7, stY - 2.5, 14, 5, 2.5); stCtx.fill();
            } else {
                stCtx.fillStyle = '#747F8D';
                stCtx.beginPath(); stCtx.arc(stX, stY, statusRadius, 0, Math.PI * 2); stCtx.fill();
                stCtx.globalCompositeOperation = 'destination-out';
                stCtx.beginPath(); stCtx.arc(stX, stY, statusRadius - 4, 0, Math.PI * 2); stCtx.fill();
            }
            ctx.drawImage(stCanvas, statusX - 15, statusY - 15);

            ctx.font = 'bold 24px sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(statusText, textStartX + 35, currentY);

            const customIcons = {
                name: 'https://cdn.discordapp.com/emojis/1507475021218713720.webp?size=96',
                id: 'https://cdn.discordapp.com/emojis/1507182040594776133.webp?size=96',
                account: 'https://cdn.discordapp.com/emojis/1507182200854941747.webp?size=96',
                server: 'https://cdn.discordapp.com/emojis/1507182358040674325.webp?size=96',
                boost: 'https://cdn.discordapp.com/emojis/1507182495815176252.webp?size=96',
                bio: 'https://cdn.discordapp.com/emojis/1507480313520062485.webp?size=96'
            };

            const bioText = targetUser.bio || (customStatusActivity ? customStatusText : null);
            if (bioText && bioText.trim().length > 0 && bioText !== 'Özel durum yok.') {
                currentY += 35;
                ctx.font = '22px sans-serif';
                ctx.fillStyle = '#dcddde';
                let bioX = textStartX;
                try {
                    const bioImg = await loadImage(customIcons.bio);
                    ctx.drawImage(bioImg, bioX, currentY - 20, 24, 24);
                    bioX += 35;
                } catch (e) { }
                const displayBio = bioText.length > 40 ? bioText.substring(0, 37) + '...' : bioText;
                ctx.fillText(displayBio, bioX, currentY);
            }

            currentY += 80;
            ctx.font = 'bold 32px sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('Bilgiler', textStartX, currentY);

            currentY += 45;
            ctx.font = '26px sans-serif';
            ctx.fillStyle = '#dcddde';

            const infoLines = [
                { iconUrl: customIcons.name, text: `İsim: ${username}` },
                { iconUrl: customIcons.id, text: `ID: ${userId}` },
                { iconUrl: customIcons.account, text: `Hesap: ${accountDate}` },
                { iconUrl: customIcons.server, text: `Sunucu: ${serverDate}` },
                { iconUrl: customIcons.boost, text: `Boost: ${boostDate}` }
            ];

            for (const line of infoLines) {
                try {
                    const iconImg = await loadImage(line.iconUrl);
                    ctx.drawImage(iconImg, textStartX, currentY - 24, 28, 28);
                } catch (e) { }
                ctx.fillText(line.text, textStartX + 40, currentY);
                currentY += 40;
            }

            if (spotifyActivity) {
                currentY += 45;
                ctx.font = 'bold 32px sans-serif';
                ctx.fillStyle = '#ffffff';
                ctx.fillText('Spotify', textStartX, currentY);
                currentY += 30;

                const albumArtUrl = spotifyActivity.assets?.largeImageURL({ size: 128 });
                if (albumArtUrl) {
                    try {
                        const albumImg = await loadImage(albumArtUrl);
                        ctx.drawImage(albumImg, textStartX, currentY, 128, 128);
                    } catch (e) { }
                }

                try {
                    const spotifyLogo = await loadImage('https://cdn-icons-png.flaticon.com/512/174/174872.png');
                    ctx.drawImage(spotifyLogo, textStartX + 505, currentY, 30, 30);
                } catch (e) {
                    ctx.fillStyle = '#1DB954';
                    ctx.beginPath();
                    ctx.arc(textStartX + 520, currentY + 15, 15, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.closePath();
                }

                const trackName = spotifyActivity.details || 'Bilinmeyen Şarkı';
                const artist = spotifyActivity.state || 'Bilinmeyen Sanatçı';
                const album = spotifyActivity.assets?.largeText || 'Bilinmeyen Albüm';

                let spotifyTextY = currentY + 30;
                ctx.font = 'bold 28px sans-serif';
                ctx.fillStyle = '#ffffff';
                ctx.fillText(trackName.length > 25 ? trackName.substring(0, 25) + '...' : trackName, textStartX + 150, spotifyTextY);

                spotifyTextY += 30;
                ctx.font = '22px sans-serif';
                ctx.fillStyle = '#dcddde';
                ctx.fillText(`Sanatçı: ${artist}`, textStartX + 150, spotifyTextY);

                spotifyTextY += 30;
                ctx.fillText(`Albüm: ${album}`, textStartX + 150, spotifyTextY);

                const start = spotifyActivity.timestamps?.start?.getTime() || Date.now();
                const end = spotifyActivity.timestamps?.end?.getTime() || start + 180000;
                const now = Date.now();
                const totalDur = end - start;
                const currentDur = now - start;
                const percentage = Math.min(Math.max(currentDur / totalDur, 0), 1);

                const barY = currentY + 145;
                const barWidth = 530;
                const barHeight = 8;

                ctx.fillStyle = '#535353';
                ctx.beginPath();
                ctx.roundRect(textStartX, barY, barWidth, barHeight, 4);
                ctx.fill();

                ctx.fillStyle = '#1DB954';
                ctx.beginPath();
                ctx.roundRect(textStartX, barY, barWidth * percentage, barHeight, 4);
                ctx.fill();

                ctx.font = '18px sans-serif';
                ctx.fillStyle = '#b3b3b3';

                const currentFmt = moment.utc(currentDur).format(totalDur >= 3600000 ? 'HH:mm:ss' : 'mm:ss');
                const totalFmt = moment.utc(totalDur).format(totalDur >= 3600000 ? 'HH:mm:ss' : 'mm:ss');

                ctx.fillText(currentFmt, textStartX, barY + 25);
                ctx.fillText(totalFmt, textStartX + barWidth - ctx.measureText(totalFmt).width, barY + 25);
            }

            const buffer = await canvas.encode('png');
            const attachment = new AttachmentBuilder(buffer, { name: 'profile.png' });

            await interaction.editReply({ files: [attachment] });

        } catch (error) {
            console.error('Profil oluşturma hatası:', error);
            await interaction.editReply(`${EMOJIS.ERROR} Profil kartı oluşturulurken bir hata meydana geldi!`).catch(() => { });
        }
    }
};
