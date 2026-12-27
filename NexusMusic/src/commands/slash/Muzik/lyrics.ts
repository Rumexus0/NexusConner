import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { createLyricsBannerAttachment, parseLrc, createEstimatedLrc, formatLiveLyricsEmbed, calculateAutoSyncOffset, parseDurationMs } from '../../../utils/lyricsRenderer';

export = {
    data: new SlashCommandBuilder()
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .setName('lyrics')
        .setDescription('Şu anda çalan veya aradığınız şarkının canlı ve doğrulanmış sözlerini görüntüler.')
        .addStringOption(option =>
            option.setName('sarki')
                .setDescription('Sözlerini aramak istediğiniz şarkının adı (isteğe bağlı)')
                .setRequired(false)
        ),

    async execute(interaction: any) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const musicHandler = interaction.client.musicHandler;
        if (!musicHandler) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Müzik sistemi hazır değil!` });
        }

        const customQuery = interaction.options.getString('sarki');
        const currentQueue = interaction.guild ? musicHandler.getQueue(interaction.guild.id) : null;

        if (!customQuery && (!currentQueue || !currentQueue.isPlaying || !currentQueue.current)) {
            return interaction.editReply({
                content: `${EMOJIS.ERROR} Şu anda çalan bir şarkı yok! İsterseniz \`/lyrics sarki: <şarkı adı>\` şeklinde doğrudan arayabilirsiniz.`
            });
        }

        let query = '';
        let author = '';
        let thumbnail = null;
        let totalDurationMs = 180000;
        let isLiveSync = false;
        let currentTrack = null;

        if (customQuery) {
            query = customQuery;
            author = '';
            thumbnail = null;
            totalDurationMs = 180000;
            isLiveSync = false;
        } else {
            currentTrack = currentQueue.current;
            query = currentTrack.title;
            author = currentTrack.author || '';
            thumbnail = currentTrack.thumbnail;
            totalDurationMs = parseDurationMs(currentTrack.duration, currentTrack.durationMs);
            isLiveSync = true;
        }

        await interaction.editReply({ content: `${EMOJIS.LOADING} **"${query}"** şarkısının sözleri aranıyor ve doğrulanıyor...` });

        const lyricsData = await musicHandler.fetchLyrics(query, author, totalDurationMs / 1000);

        if (!lyricsData || !lyricsData.lyrics) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} **"${query}"** şarkısı için doğrulanmış şarkı sözü bulunamadı.` });
        }

        // Senkronize satırları ayrıştır
        let parsedLines: any[] = [];
        if (lyricsData.syncedLyrics) {
            parsedLines = parseLrc(lyricsData.syncedLyrics);
        }
        if (parsedLines.length === 0) {
            parsedLines = createEstimatedLrc(lyricsData.lyrics, totalDurationMs);
        }

        // Şarkı kapağı temalı animasyonlu GIF banner'ı hazırla
        const bannerAttachment = await createLyricsBannerAttachment(lyricsData.title, lyricsData.artist, thumbnail);

        // Başlangıç çalma konumu
        let currentMs = 0;
        let isPaused = false;
        if (isLiveSync && currentQueue) {
            const status = currentQueue.audioPlayer?.state?.status;
            isPaused = status === 'paused';
            if (currentQueue.audioPlayer?.state?.resource) {
                currentMs = (currentQueue._seekOffsetMs || 0) + (currentQueue.audioPlayer.state.resource.playbackDuration || 0);
            }
        }

        if (!isLiveSync) {
            // Doğrudan arama yapıldıysa: Tam sözleri göster
            const fullLyricsText = lyricsData.lyrics.length > 4000
                ? lyricsData.lyrics.slice(0, 3950) + '\n\n*(Sözlerin devamı kısaltıldı...)*'
                : lyricsData.lyrics;

            const staticEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Doğrulanmış Şarkı Sözleri', iconURL: interaction.client.user.displayAvatarURL() })
                .setTitle(`🎶 ${lyricsData.title} — ${lyricsData.artist}`)
                .setImage('attachment://lyrics_banner.gif')
                .setDescription(fullLyricsText)
                .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic  •  %100 Doğrulanmış Eşleşme ✨` })
                .setTimestamp();

            if (thumbnail) staticEmbed.setThumbnail(thumbnail);

            return await interaction.editReply({ content: null, embeds: [staticEmbed], files: [bannerAttachment], components: [] });
        }

        const autoOffsetMs = calculateAutoSyncOffset(totalDurationMs, lyricsData.lrcDuration || 0, parsedLines);

        const initialDescription = formatLiveLyricsEmbed(parsedLines, currentMs, totalDurationMs, autoOffsetMs, isPaused);

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setAuthor({ name: 'NexusMusic  •  Canlı Şarkı Sözleri (Spotify Senkronize)', iconURL: interaction.client.user.displayAvatarURL() })
            .setTitle(`🎶 ${lyricsData.title} — ${lyricsData.artist}`)
            .setImage('attachment://lyrics_banner.gif')
            .setDescription(initialDescription)
            .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic • ${isPaused ? 'Duraklatıldı ⏸️' : 'Canlı Takip 🎶'}` })
            .setTimestamp();

        if (thumbnail) embed.setThumbnail(thumbnail);

        const { createSeekButtons } = require('../../../utils/lyricsRenderer');
        const seekButtonsRow = createSeekButtons(isPaused);

        const lyricsReply = await interaction.editReply({ content: null, embeds: [embed], files: [bannerAttachment], components: [seekButtonsRow] });

        // Canlı takip döngüsünü ve kontrol collector'ını başlat
        const lyricsCollector = lyricsReply.createMessageComponentCollector({
            time: 240000
        });

        lyricsCollector.on('collect', async (subInt: any) => {
            const requesterId = currentTrack?.requestedBy?.id;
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

        let lastRenderedText = initialDescription;
        let liveInterval = setInterval(async () => {
            try {
                const q = musicHandler.getQueue(interaction.guild.id);
                if (!q || !q.isPlaying || !q.current || q.current.title !== currentTrack.title) {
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
                        const updatedEmbed = EmbedBuilder.from(embed)
                            .setDescription(newDescription)
                            .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic • ${isPausedNow ? 'Duraklatıldı ⏸️' : 'Canlı Takip 🎶'}` })
                            .setTimestamp();

                        await interaction.editReply({ embeds: [updatedEmbed] }).catch(() => {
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
};
