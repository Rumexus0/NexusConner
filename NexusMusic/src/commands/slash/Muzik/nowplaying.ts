import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ComponentType, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { AudioPlayerStatus } from '@discordjs/voice';
import { createNowPlayingBannerAttachment, createLyricsBannerAttachment, parseLrc, createEstimatedLrc, formatLiveLyricsEmbed, calculateAutoSyncOffset, parseDurationMs } from '../../../utils/lyricsRenderer';
import dbHandler = require('../../../handlers/databaseHandler');

/**
 * Nowplaying üzerinden özel isimli yeni playlist oluşturtan modal fonksiyonu
 */
async function showNowplayingPlaylistModal(interaction: any, userId: any, track: any) {
    const modalId = `modal_np_pl_${Date.now()}`;
    const modal = new ModalBuilder()
        .setCustomId(modalId)
        .setTitle('✨ Yeni Playlist Oluştur');

    const nameInput = new TextInputBuilder()
        .setCustomId('txt_pl_name')
        .setLabel('Playlistinizin Adı Nedir?')
        .setPlaceholder('Örn: Türkçe Rap, Gece Şarkıları, Favoriler...')
        .setStyle(TextInputStyle.Short)
        .setMinLength(1)
        .setMaxLength(32)
        .setRequired(true);

    modal.addComponents(new ActionRowBuilder<any>().addComponents(nameInput));

    await interaction.showModal(modal);

    const submitted = await interaction.awaitModalSubmit({
        filter: (mi: any) => mi.customId === modalId && mi.user.id === userId,
        time: 120000
    }).catch(() => null);

    if (!submitted) return null;

    const newName = submitted.fields.getTextInputValue('txt_pl_name').trim();
    if (!newName) {
        return submitted.reply({ content: `${EMOJIS.ERROR} Geçersiz playlist adı!`, flags: MessageFlags.Ephemeral });
    }

    const db = dbHandler.db;
    db.prepare(
        'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
        userId, 
        newName, 
        track.title, 
        track.author || 'Bilinmiyor', 
        track.url || track.query || track.title, 
        track.duration || 'Canlı', 
        track.thumbnail || null, 
        Date.now()
    );

    const newEmbed = new EmbedBuilder()
        .setColor(0x1DB954)
        .setTitle('✨ Yeni Playlist Oluşturuldu!')
        .setDescription(`**${track.title}** şarkısı yeni oluşturulan **"${newName}"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Dinlemek için: \`/playlist cal liste_adi:${newName}\` veya \`/playlist liste\``)
        .setFooter({ text: 'NexusMusic • Kişisel Playlist' })
        .setTimestamp();

    if (track.thumbnail) newEmbed.setThumbnail(track.thumbnail);

    return submitted.reply({ embeds: [newEmbed], flags: MessageFlags.Ephemeral });
}

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('nowplaying')
        .setDescription('Şu anda çalan şarkının detaylarını ve oynatma durumunu gösterir.'),
    async execute(interaction: any) {
        if (!interaction.guild) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu komut yalnızca bir sunucuda kullanılabilir!`, flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const musicHandler = interaction.client.musicHandler;
        const queue = musicHandler?.getQueue(interaction.guild.id);

        if (!queue || !queue.isPlaying || !queue.current) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda çalan bir şarkı yok!` });
        }

        const track = queue.current;

        // Şimdi Çalıyor Banner GIF oluştur
        let bannerAttachment = null;
        try {
            bannerAttachment = await createNowPlayingBannerAttachment(track.title, track.author, track.duration, track.fromPlaylist, track.thumbnail, track.requestedBy?.username);
        } catch (e) {
            console.error('Nowplaying banner GIF hatası:', e);
        }

        const isPaused = queue.audioPlayer?.state?.status === 'paused' || queue.audioPlayer?.state?.status === AudioPlayerStatus?.Paused;

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setAuthor({ name: track.fromPlaylist ? `NexusMusic  •  Playlistten Çalınıyor (${track.fromPlaylist})` : 'NexusMusic  •  Şimdi Çalıyor', iconURL: interaction.client.user.displayAvatarURL() })
            .setTitle(`🎶 ${track.title}`)
            .setFooter({ text: track.fromPlaylist ? `NexusMusic Studio  •  📁 ${track.fromPlaylist}` : 'NexusMusic Studio ✨' })
            .setTimestamp();

        if (track.url && (track.url.startsWith('http://') || track.url.startsWith('https://'))) {
            embed.setURL(track.url);
        }

        if (bannerAttachment) {
            embed.setImage('attachment://nowplaying_banner.gif');
        } else if (track.thumbnail) {
            embed.setThumbnail(track.thumbnail);
        }

        // Duraklat/Devam, Beğen, Şarkı Sözleri ve Playliste Ekle Butonları
        const pauseResumeBtn = new ButtonBuilder()
            .setCustomId('btn_np_pause_resume')
            .setLabel(isPaused ? 'Devam Et' : 'Duraklat')
            .setEmoji(isPaused ? `${EMOJIS.PLAY}` : `${EMOJIS.PAUSE}`)
            .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Secondary);

        // Beğenilen Şarkılar (Spotify Kalp Butonu)
        const isLiked = dbHandler.isSongLiked(interaction.user.id, track);
        const likeBtn = new ButtonBuilder()
            .setCustomId('btn_np_like')
            .setLabel(isLiked ? 'Beğenildi' : 'Beğen')
            .setEmoji(isLiked ? `${EMOJIS.HEART}` : '🤍')
            .setStyle(isLiked ? ButtonStyle.Success : ButtonStyle.Secondary);

        const lyricsBtn = new ButtonBuilder()
            .setCustomId('btn_np_lyrics')
            .setLabel('Şarkı Sözleri')
            .setEmoji(`${EMOJIS.LYRICS}`)
            .setStyle(ButtonStyle.Secondary);

        // Playliste Ekle Butonu (Eğer şarkı kullanıcının playlistinde zaten varsa butonu gösterme)
        const db = dbHandler.db;
        const isAlreadySaved = !!db.prepare(`
            SELECT id FROM user_playlists 
            WHERE user_id = ? AND (
                (title = ? AND (author = ? OR author IS NULL OR author = 'Bilinmiyor')) OR 
                (url = ? AND url IS NOT NULL AND url != '')
            ) LIMIT 1
        `).get(interaction.user.id, track.title, track.author || 'Bilinmiyor', track.url);

        const controlComponents = [pauseResumeBtn, likeBtn, lyricsBtn];

        if (!isAlreadySaved) {
            const addToPlaylistBtn = new ButtonBuilder()
                .setCustomId('btn_np_add_playlist')
                .setLabel('Playliste Ekle')
                .setEmoji(`${EMOJIS.SAVE}`)
                .setStyle(ButtonStyle.Secondary);
            controlComponents.push(addToPlaylistBtn);
        }

        const row = new ActionRowBuilder<any>().addComponents(controlComponents);

        const replyPayload: any = { embeds: [embed], components: [row] };
        if (bannerAttachment) replyPayload.files = [bannerAttachment];

        const replyMsg = await interaction.editReply(replyPayload);

        const collector = replyMsg.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 120000
        });

        const totalDurationMs = parseDurationMs(track.duration, track.durationMs);

        collector.on('collect', async (i: any) => {
            const requesterId = track.requestedBy?.id;

            // Beğenilen Şarkılar Kalp Butonu
            if (i.customId === 'btn_np_like') {
                const res = dbHandler.toggleLikeSong(i.user.id, track);
                if (i.user.id === interaction.user.id) {
                    likeBtn.setLabel(res.liked ? 'Beğenildi' : 'Beğen')
                           .setEmoji(res.liked ? `${EMOJIS.HEART}` : '🤍')
                           .setStyle(res.liked ? ButtonStyle.Success : ButtonStyle.Secondary);
                    await i.update({ components: [row] }).catch(() => {});
                } else {
                    await i.deferUpdate().catch(() => {});
                }

                return await i.followUp({
                    content: res.liked 
                        ? `💚 **"${track.title}"** Beğenilen Şarkılar listenize eklendi! (Toplam: ${res.count} şarkı)` 
                        : `💔 **"${track.title}"** Beğenilen Şarkılar listenizden kaldırıldı.`,
                    flags: MessageFlags.Ephemeral
                });
            }

            if (requesterId && i.user.id !== requesterId && i.customId !== 'btn_np_lyrics' && i.customId !== 'btn_np_add_playlist' && i.customId !== 'btn_np_like') {
                return i.reply({ content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca şarkıyı açan kişi (<@${requesterId}>) duraklatabilir!`, flags: MessageFlags.Ephemeral });
            }

            const q = musicHandler.getQueue(interaction.guild.id);

            // Playliste Ekle
            if (i.customId === 'btn_np_add_playlist') {
                const db = dbHandler.db;
                const userId = i.user.id;

                const existingPlaylists = db.prepare(
                    'SELECT DISTINCT playlist_name FROM user_playlists WHERE user_id = ? ORDER BY playlist_name ASC'
                ).all(userId);

                const playlistNames = existingPlaylists.map((p: any) => p.playlist_name);

                // Kullanıcının bu şarkıyı halihazırda içeren listelerini kontrol et
                const alreadyInLists = db.prepare(`
                    SELECT DISTINCT playlist_name FROM user_playlists 
                    WHERE user_id = ? AND (
                        (title = ? AND (author = ? OR author IS NULL OR author = 'Bilinmiyor')) OR 
                        (url = ? AND url IS NOT NULL AND url != '')
                    )
                `).all(userId, track.title, track.author || 'Bilinmiyor', track.url);

                if (playlistNames.length > 0 && alreadyInLists.length >= playlistNames.length) {
                    return i.reply({
                        content: `${EMOJIS.WARN} **"${track.title}"** zaten tüm oynatma listelerinizde (${alreadyInLists.map((l: any) => '`' + l.playlist_name + '`').join(', ')}) kayıtlı!`,
                        flags: MessageFlags.Ephemeral
                    });
                }

                const createBtn = new ButtonBuilder()
                    .setCustomId('btn_open_np_modal')
                    .setLabel('Özel İsimli Playlist Oluştur')
                    .setEmoji(`${EMOJIS.SPARKLE}`)
                    .setStyle(ButtonStyle.Success);

                if (playlistNames.length === 0) {
                    const favBtn = new ButtonBuilder()
                        .setCustomId('btn_add_fav_np_direct')
                        .setLabel('"Favoriler" Listesine Ekle')
                        .setEmoji('⭐')
                        .setStyle(ButtonStyle.Primary);

                    const btnRow = new ActionRowBuilder<any>().addComponents(favBtn, createBtn);

                    await i.reply({
                        content: `${EMOJIS.QUEUE} **"${track.title}"** şarkısını kaydetmek için bir seçenek belirleyin:`,
                        components: [btnRow],
                        flags: MessageFlags.Ephemeral
                    });

                    const replyMsg = await i.fetchReply();

                    let actionTaken = false;
                    const btnCollector = replyMsg.createMessageComponentCollector({ time: 120000 });

                    btnCollector.on('collect', async (bi: any) => {
                        if (bi.customId === 'btn_open_np_modal') {
                            actionTaken = true;
                            btnCollector.stop('modal');
                            return await showNowplayingPlaylistModal(bi, userId, track);
                        }

                        if (bi.customId === 'btn_add_fav_np_direct') {
                            actionTaken = true;
                            db.prepare(
                                'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                            ).run(userId, 'Favoriler', track.title, track.author || 'Bilinmiyor', track.url || track.query || track.title, track.duration || 'Canlı', track.thumbnail || null, Date.now());

                            const successEmbed = new EmbedBuilder()
                                .setColor(0x1DB954)
                                .setTitle('💾 Playliste Eklendi!')
                                .setDescription(`**${track.title}** şarkısı **"Favoriler"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste\``)
                                .setFooter({ text: 'NexusMusic • Kişisel Playlist' })
                                .setTimestamp();

                            if (track.thumbnail) successEmbed.setThumbnail(track.thumbnail);

                            await bi.update({ content: null, embeds: [successEmbed], components: [] });
                            btnCollector.stop('added');
                        }
                    });

                    btnCollector.on('end', (collected: any, reason: any) => {
                        if (!actionTaken && reason === 'time') {
                            i.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için playlist seçimi iptal edildi.`, components: [] }).catch(() => {});
                        }
                    });
                    return;
                }

                const options = playlistNames.slice(0, 25).map((name: any) => ({
                    label: name,
                    description: `"${name}" listesine ekle`,
                    value: `existing_${name}`,
                    emoji: `${EMOJIS.QUEUE}`
                }));

                const selectMenu = new StringSelectMenuBuilder()
                    .setCustomId('select_np_playlist_for_add')
                    .setPlaceholder('💾 Kayıtlı bir playlist seçin...')
                    .addOptions(options);

                const selectRow = new ActionRowBuilder<any>().addComponents(selectMenu);
                const buttonRow = new ActionRowBuilder<any>().addComponents(createBtn);

                await i.reply({
                    content: `${EMOJIS.QUEUE} **"${track.title}"** şarkısını hangi playliste eklemek istiyorsunuz?`,
                    components: [selectRow, buttonRow],
                    flags: MessageFlags.Ephemeral
                });

                const selectMsg = await i.fetchReply();

                let actionTaken = false;
                const selectCollector = selectMsg.createMessageComponentCollector({ time: 120000 });

                selectCollector.on('collect', async (si: any) => {
                    if (si.isButton() && si.customId === 'btn_open_np_modal') {
                        actionTaken = true;
                        selectCollector.stop('modal');
                        return await showNowplayingPlaylistModal(si, userId, track);
                    }

                    if (si.isStringSelectMenu() && si.customId === 'select_np_playlist_for_add') {
                        actionTaken = true;
                        const playlistName = si.values[0].replace('existing_', '');

                        const existing = db.prepare(
                            'SELECT id FROM user_playlists WHERE user_id = ? AND playlist_name = ? AND title = ? AND author = ?'
                        ).get(userId, playlistName, track.title, track.author || 'Bilinmiyor');

                        if (existing) {
                            await si.update({ content: `${EMOJIS.WARN} **"${track.title}"** zaten **"${playlistName}"** listenizde mevcut!`, embeds: [], components: [] });
                            selectCollector.stop('exists');
                            return;
                        }

                        db.prepare(
                            'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                        ).run(userId, playlistName, track.title, track.author || 'Bilinmiyor', track.url || track.query || track.title, track.duration || 'Canlı', track.thumbnail || null, Date.now());

                        const addedEmbed = new EmbedBuilder()
                            .setColor(0x1DB954)
                            .setTitle('💾 Playliste Eklendi!')
                            .setDescription(`**${track.title}** şarkısı **"${playlistName}"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste liste_adi:${playlistName}\``)
                            .setFooter({ text: 'NexusMusic • Kişisel Playlist' })
                            .setTimestamp();

                        if (track.thumbnail) addedEmbed.setThumbnail(track.thumbnail);

                        await si.update({ content: null, embeds: [addedEmbed], components: [] });
                        selectCollector.stop('added');
                    }
                });

                selectCollector.on('end', (collected: any, reason: any) => {
                    if (!actionTaken && reason === 'time') {
                        i.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için playlist seçimi iptal edildi.`, components: [] }).catch(() => {});
                    }
                });
                return;
            }


            // Duraklat / Devam Et
            if (i.customId === 'btn_np_pause_resume') {
                const currentlyPaused = q?.audioPlayer?.state?.status === 'paused' || q?.audioPlayer?.state?.status === AudioPlayerStatus?.Paused;
                if (currentlyPaused) {
                    musicHandler.resume(interaction.guild.id);
                    pauseResumeBtn.setLabel('Duraklat').setEmoji('⏸️').setStyle(ButtonStyle.Secondary);
                    return await i.update({ components: [row] }).catch(() => {});
                } else {
                    musicHandler.pause(interaction.guild.id);
                    pauseResumeBtn.setLabel('Devam Et').setEmoji('▶️').setStyle(ButtonStyle.Success);
                    return await i.update({ components: [row] }).catch(() => {});
                }
            }

            // Şarkı Sözleri (Lyrics)
            if (i.customId === 'btn_np_lyrics') {
                await i.deferReply({ flags: MessageFlags.Ephemeral });

                const lyricsData = await musicHandler.fetchLyrics(track.title, track.author, totalDurationMs / 1000);

                if (!lyricsData || !lyricsData.lyrics) {
                    return i.editReply({ content: `${EMOJIS.ERROR} **"${track.title}"** için şarkı sözleri bulunamadı.` });
                }

                // Senkronize satırları ayrıştır
                let parsedLines: any[] = [];
                if (lyricsData.syncedLyrics) {
                    parsedLines = parseLrc(lyricsData.syncedLyrics);
                }
                if (parsedLines.length === 0) {
                    parsedLines = createEstimatedLrc(lyricsData.lyrics, totalDurationMs);
                }

                // Şarkı kapağı temalı animasyonlu GIF banner'ı hazırla (Yalnızca 1 kere yüklenir)
                const bannerAttachment = await createLyricsBannerAttachment(lyricsData.title, lyricsData.artist, track.thumbnail);

                // Başlangıç çalma konumunu al
                let startMs = 0;
                const playerStatus = queue.audioPlayer?.state?.status;
                const isPlayerPaused = playerStatus === 'paused';
                if (queue.audioPlayer?.state?.resource) {
                    startMs = (queue._seekOffsetMs || 0) + (queue.audioPlayer.state.resource.playbackDuration || 0);
                }

                // Akıllı Otomatik Senkronizasyon: LRCLIB stüdyo süresi vs YouTube video süresi farkından ofset hesapla
                const autoOffsetMs = calculateAutoSyncOffset(totalDurationMs, lyricsData.lrcDuration || 0, parsedLines);

                const initialDescription = formatLiveLyricsEmbed(parsedLines, startMs, totalDurationMs, autoOffsetMs, isPlayerPaused);

                const lyricsEmbed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setAuthor({ name: 'NexusMusic  •  Canlı Şarkı Sözleri (Spotify Senkronize)', iconURL: i.client.user.displayAvatarURL() })
                    .setTitle(`🎶 ${lyricsData.title} — ${lyricsData.artist}`)
                    .setImage('attachment://lyrics_banner.gif')
                    .setDescription(initialDescription)
                    .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic • ${isPlayerPaused ? 'Duraklatıldı ⏸️' : 'Canlı Takip 🎶'}` })
                    .setTimestamp();

                if (track.thumbnail) lyricsEmbed.setThumbnail(track.thumbnail);

                const { createSeekButtons } = require('../../../utils/lyricsRenderer');
                const seekButtonsRow = createSeekButtons(isPlayerPaused);

                const lyricsReply = await i.editReply({ embeds: [lyricsEmbed], files: [bannerAttachment], components: [seekButtonsRow] });

                // Lyrics içi kontrol collector'ı
                const lyricsCollector = lyricsReply.createMessageComponentCollector({
                    time: 240000
                });

                lyricsCollector.on('collect', async (subInt: any) => {
                    const requesterId = track.requestedBy?.id;
                    if (requesterId && subInt.user.id !== requesterId) {
                        return subInt.reply({ content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca şarkıyı açan kişi (<@${requesterId}>) sarabilir veya duraklatabilir!`, flags: MessageFlags.Ephemeral });
                    }

                    const q = musicHandler.getQueue(interaction.guild.id);
                    if (!q || !q.isPlaying) {
                        return subInt.reply({ content: `${EMOJIS.ERROR} Şu anda çalan aktif bir şarkı yok!`, flags: MessageFlags.Ephemeral });
                    }

                    const isCurPaused = q.audioPlayer?.state?.status === 'paused' || q.audioPlayer?.state?.status === 'Paused';

                    if (subInt.customId === 'btn_seek_rewind_15') {
                        const curNowMs = (q._seekOffsetMs || 0) + (q.audioPlayer?.state?.resource?.playbackDuration || 0);
                        const targetSec = Math.max(0, Math.floor(curNowMs / 1000) - 10);
                        await subInt.deferUpdate().catch(() => {});
                        await musicHandler.seek(interaction.guild.id, targetSec);
                    } else if (subInt.customId === 'btn_seek_forward_15') {
                        const curNowMs = (q._seekOffsetMs || 0) + (q.audioPlayer?.state?.resource?.playbackDuration || 0);
                        const targetSec = Math.floor(curNowMs / 1000) + 10;
                        await subInt.deferUpdate().catch(() => {});
                        await musicHandler.seek(interaction.guild.id, targetSec);
                    } else if (subInt.customId === 'btn_seek_start') {
                        await subInt.deferUpdate().catch(() => {});
                        await musicHandler.seek(interaction.guild.id, 0);
                    } else if (subInt.customId === 'btn_seek_pause_resume') {
                        if (isCurPaused) {
                            musicHandler.resume(interaction.guild.id);
                        } else {
                            musicHandler.pause(interaction.guild.id);
                        }
                        const updatedButtons = createSeekButtons(!isCurPaused);
                        await subInt.update({ components: [updatedButtons] }).catch(() => {});
                    }
                });

                // Canlı Takip Döngüsü — Dosya yeniden yüklemeden 0ms kırpışmasız metin güncelleme
                let lastRenderedText = initialDescription;
                let liveInterval = setInterval(async () => {
                    try {
                        const q = musicHandler.getQueue(interaction.guild.id);
                        if (!q || !q.isPlaying || !q.current || q.current.title !== track.title) {
                            clearInterval(liveInterval);
                            lyricsCollector.stop();
                            return;
                        }

                        const curStatus = q.audioPlayer?.state?.status;
                        const isPausedNow = curStatus === 'paused';

                        if (q.audioPlayer?.state?.resource) {
                            const nowMs = (q._seekOffsetMs || 0) + (q.audioPlayer.state.resource.playbackDuration || 0);
                            const newDescription = formatLiveLyricsEmbed(parsedLines, nowMs, totalDurationMs, autoOffsetMs, isPausedNow);

                            if (newDescription !== lastRenderedText) {
                                lastRenderedText = newDescription;
                                const updatedEmbed = EmbedBuilder.from(lyricsEmbed)
                                    .setDescription(newDescription)
                                    .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic • ${isPausedNow ? 'Duraklatıldı ⏸️' : 'Canlı Takip 🎶'}` })
                                    .setTimestamp();

                                await i.editReply({ embeds: [updatedEmbed] }).catch(() => {
                                    clearInterval(liveInterval);
                                });
                            }
                        }
                    } catch (err) {
                        clearInterval(liveInterval);
                    }
                }, 250);

                setTimeout(() => {
                    clearInterval(liveInterval);
                    lyricsCollector.stop();
                }, 240000);
            }
        });

        collector.on('end', () => {
            interaction.editReply({ components: [] }).catch(() => {});
        });
    }
};