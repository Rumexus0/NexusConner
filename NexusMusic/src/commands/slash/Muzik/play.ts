import { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    StringSelectMenuBuilder, 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle, 
    ComponentType,
    MessageFlags 
} from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { AudioPlayerStatus } from '@discordjs/voice';
import { 
    createNowPlayingBannerAttachment,
    createLyricsBannerAttachment, 
    parseLrc, 
    createEstimatedLrc, 
    formatLiveLyricsEmbed, 
    calculateAutoSyncOffset, 
    parseDurationMs 
} from '../../../utils/lyricsRenderer';
import dbHandler = require('../../../handlers/databaseHandler');

/**
 * Kullanıcıya modal açtırarak özel isimli yeni bir playlist oluşturtan fonksiyon
 */
async function showPlaylistNameModal(interaction: any, userId: any, track: any) {
    const modalId = `modal_pl_name_${Date.now()}`;
    const modal = new ModalBuilder()
        .setCustomId(modalId)
        .setTitle('✨ Yeni Playlist Oluştur');

    const nameInput = new TextInputBuilder()
        .setCustomId('pl_name_input')
        .setLabel('Playlistinizin Adı Nedir?')
        .setPlaceholder('Örn: Türkçe Rap, Gece Şarkıları, Favorilerim...')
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

    const newPlaylistName = submitted.fields.getTextInputValue('pl_name_input').trim();
    if (!newPlaylistName) {
        return submitted.reply({ content: `${EMOJIS.ERROR} Geçersiz playlist adı!`, flags: MessageFlags.Ephemeral });
    }

    const db = dbHandler.db;
    db.prepare(
        'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
        userId, 
        newPlaylistName, 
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
        .setDescription(`**${track.title}** şarkısı yeni oluşturulan **"${newPlaylistName}"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Dinlemek için: \`/playlist cal liste_adi:${newPlaylistName}\` veya \`/playlist liste\``)
        .setFooter({ text: 'NexusMusic • Kişisel Playlist Sistemi' })
        .setTimestamp();

    if (track.thumbnail) newEmbed.setThumbnail(track.thumbnail);

    return submitted.reply({ embeds: [newEmbed], flags: MessageFlags.Ephemeral });
}

/**
 * Playliste Ekleme Menüsünü açan ve yöneten yardımcı fonksiyon
 */
async function handleAddToPlaylist(i: any, track: any) {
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
        .setCustomId('btn_open_create_pl_modal')
        .setLabel('Özel İsimli Playlist Oluştur')
        .setEmoji(`${EMOJIS.SPARKLE}`)
        .setStyle(ButtonStyle.Success);

    // Eğer hiç playlist yoksa doğrudan seçenek sun
    if (playlistNames.length === 0) {
        const favBtn = new ButtonBuilder()
            .setCustomId('btn_add_to_fav_direct')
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
            if (bi.customId === 'btn_open_create_pl_modal') {
                actionTaken = true;
                btnCollector.stop('modal');
                return await showPlaylistNameModal(bi, userId, track);
            }

            if (bi.customId === 'btn_add_to_fav_direct') {
                actionTaken = true;
                db.prepare(
                    'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                ).run(
                    userId, 
                    'Favoriler', 
                    track.title, 
                    track.author || 'Bilinmiyor', 
                    track.url || track.query || track.title, 
                    track.duration || 'Canlı', 
                    track.thumbnail || null, 
                    Date.now()
                );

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

    // Mevcut playlistler varsa: Seçim Menüsü + Yeni Özel İsimli Liste Butonu
    const options = playlistNames.slice(0, 25).map((name: any) => ({
        label: name,
        description: `"${name}" listesine ekle`,
        value: `existing_${name}`,
        emoji: `${EMOJIS.QUEUE}`
    }));

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('select_playlist_for_add')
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
    const collector = selectMsg.createMessageComponentCollector({ time: 120000 });

    collector.on('collect', async (bi: any) => {
        // Modal ile özel isimli yeni playlist açma
        if (bi.isButton() && bi.customId === 'btn_open_create_pl_modal') {
            actionTaken = true;
            collector.stop('modal');
            return await showPlaylistNameModal(bi, userId, track);
        }

        // Dropdown menüden mevcut listeye ekleme
        if (bi.isStringSelectMenu() && bi.customId === 'select_playlist_for_add') {
            actionTaken = true;
            const playlistName = bi.values[0].replace('existing_', '');

            const existing = db.prepare(
                'SELECT id FROM user_playlists WHERE user_id = ? AND playlist_name = ? AND title = ? AND author = ?'
            ).get(userId, playlistName, track.title, track.author || 'Bilinmiyor');

            if (existing) {
                await bi.update({ content: `${EMOJIS.WARN} **"${track.title}"** zaten **"${playlistName}"** listenizde mevcut!`, embeds: [], components: [] });
                collector.stop('exists');
                return;
            }

            db.prepare(
                'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            ).run(
                userId, 
                playlistName, 
                track.title, 
                track.author || 'Bilinmiyor', 
                track.url || track.query || track.title, 
                track.duration || 'Canlı', 
                track.thumbnail || null, 
                Date.now()
            );

            const addedEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setTitle('💾 Playliste Eklendi!')
                .setDescription(`**${track.title}** şarkısı **"${playlistName}"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste liste_adi:${playlistName}\``)
                .setFooter({ text: 'NexusMusic • Kişisel Playlist' })
                .setTimestamp();

            if (track.thumbnail) addedEmbed.setThumbnail(track.thumbnail);

            await bi.update({ content: null, embeds: [addedEmbed], components: [] });
            collector.stop('added');
        }
    });

    collector.on('end', (collected: any, reason: any) => {
        if (!actionTaken && reason === 'time') {
            i.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için playlist seçimi iptal edildi.`, components: [] }).catch(() => {});
        }
    });
}


/**
 * Şarkı oynatıldıktan sonra onay Embed'i ile Duraklat/Devam, Şarkı Sözleri ve Playliste Ekle butonlarını yöneten fonksiyon
 */
async function attachPlayingConfirmation(interaction: any, channel: any, track: any, user: any) {
    const musicHandler = interaction.client.musicHandler;
    await musicHandler.play(interaction.guild, channel, track, interaction.channel, user);

    // Şimdi Çalıyor Banner GIF oluştur
    let bannerAttachment = null;
    try {
        bannerAttachment = await createNowPlayingBannerAttachment(track.title, track.author, track.duration, track.fromPlaylist, track.thumbnail, user.username);
    } catch (e: any) {
        console.error('Play confirmation banner GIF hatası:', e);
    }

    const queue = musicHandler.getQueue(interaction.guild.id);
    const isPaused = queue?.audioPlayer?.state?.status === 'paused' || queue?.audioPlayer?.state?.status === AudioPlayerStatus?.Paused;

    const singleEmbed = new EmbedBuilder()
        .setColor(0x1DB954)
        .setAuthor({ name: track.fromPlaylist ? `NexusMusic  •  Playlistten Çalınıyor (${track.fromPlaylist})` : 'NexusMusic  •  Sıraya Eklendi & Çalınıyor', iconURL: interaction.client.user.displayAvatarURL() })
        .setTitle(`🎶 ${track.title}`)
        .setFooter({ text: track.fromPlaylist ? `NexusMusic Studio  •  📁 ${track.fromPlaylist}` : 'NexusMusic Studio ✨' })
        .setTimestamp();

    if (track.url && (track.url.startsWith('http://') || track.url.startsWith('https://'))) {
        singleEmbed.setURL(track.url);
    }

    if (bannerAttachment) {
        singleEmbed.setImage('attachment://nowplaying_banner.gif');
    } else if (track.thumbnail) {
        singleEmbed.setThumbnail(track.thumbnail);
    }

    // Duraklat / Devam Et Butonu
    const pauseResumeBtn = new ButtonBuilder()
        .setCustomId('btn_play_pause_resume')
        .setLabel(isPaused ? 'Devam Et' : 'Duraklat')
        .setEmoji(isPaused ? `${EMOJIS.PLAY}` : `${EMOJIS.PAUSE}`)
        .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Secondary);

    // Beğenilen Şarkılar (Spotify Kalp Butonu)
    const isLiked = dbHandler.isSongLiked(user.id, track);
    const likeBtn = new ButtonBuilder()
        .setCustomId('btn_play_like')
        .setLabel(isLiked ? 'Beğenildi' : 'Beğen')
        .setEmoji(isLiked ? `${EMOJIS.HEART}` : '🤍')
        .setStyle(isLiked ? ButtonStyle.Success : ButtonStyle.Secondary);

    // Şarkı Sözleri Butonu
    const lyricsBtn = new ButtonBuilder()
        .setCustomId('btn_play_lyrics')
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
    `).get(user.id, track.title, track.author || 'Bilinmiyor', track.url);

    const controlComponents = [pauseResumeBtn, likeBtn, lyricsBtn];

    if (!isAlreadySaved) {
        const addToPlaylistBtn = new ButtonBuilder()
            .setCustomId('btn_play_add_playlist')
            .setLabel('Playliste Ekle')
            .setEmoji(`${EMOJIS.SAVE}`)
            .setStyle(ButtonStyle.Secondary);
        controlComponents.push(addToPlaylistBtn);
    }

    const controlRow = new ActionRowBuilder<any>().addComponents(controlComponents);

    const replyPayload: any = { 
        content: null, 
        embeds: [singleEmbed], 
        components: [controlRow] 
    };
    if (bannerAttachment) replyPayload.files = [bannerAttachment];

    const playMsg = await interaction.editReply(replyPayload);

    const collector = playMsg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 180000
    });

    const totalDurationMs = parseDurationMs(track.duration, track.durationMs);

    collector.on('collect', async (bi: any) => {
        const q = musicHandler.getQueue(interaction.guild.id);

        // 1. Playliste Ekle Butonu
        if (bi.customId === 'btn_play_add_playlist') {
            return await handleAddToPlaylist(bi, track);
        }

        // 2. Beğenilen Şarkılar Kalp Butonu (Herkes kendi listesine ekleyebilir/çıkarabilir)
        if (bi.customId === 'btn_play_like') {
            const res = dbHandler.toggleLikeSong(bi.user.id, track);
            if (bi.user.id === user.id) {
                likeBtn.setLabel(res.liked ? 'Beğenildi' : 'Beğen')
                       .setEmoji(res.liked ? `${EMOJIS.HEART}` : '🤍')
                       .setStyle(res.liked ? ButtonStyle.Success : ButtonStyle.Secondary);
                await bi.update({ components: [controlRow] }).catch(() => {});
            } else {
                await bi.deferUpdate().catch(() => {});
            }

            return await bi.followUp({
                content: res.liked 
                    ? `💚 **"${track.title}"** Beğenilen Şarkılar listenize eklendi! (Toplam: ${res.count} şarkı)` 
                    : `💔 **"${track.title}"** Beğenilen Şarkılar listenizden kaldırıldı.`,
                flags: MessageFlags.Ephemeral
            });
        }

        // Yetki kontrolü (Sadece şarkıyı açan kişi duraklatabilir)
        if (bi.user.id !== user.id && bi.customId !== 'btn_play_lyrics') {
            return bi.reply({ content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca açan kişi (<@${user.id}>) kontrol edebilir!`, flags: MessageFlags.Ephemeral });
        }

        // 3. Duraklat / Devam Et Butonu
        if (bi.customId === 'btn_play_pause_resume') {
            const currentlyPaused = q?.audioPlayer?.state?.status === 'paused' || q?.audioPlayer?.state?.status === AudioPlayerStatus?.Paused;
            if (currentlyPaused) {
                musicHandler.resume(interaction.guild.id);
                pauseResumeBtn.setLabel('Duraklat').setEmoji('⏸️').setStyle(ButtonStyle.Secondary);
                return await bi.update({ components: [controlRow] }).catch(() => {});
            } else {
                musicHandler.pause(interaction.guild.id);
                pauseResumeBtn.setLabel('Devam Et').setEmoji('▶️').setStyle(ButtonStyle.Success);
                return await bi.update({ components: [controlRow] }).catch(() => {});
            }
        }

        // 4. Şarkı Sözleri (Lyrics) Butonu
        if (bi.customId === 'btn_play_lyrics') {
            await bi.deferReply({ flags: MessageFlags.Ephemeral });

            const lyricsData = await musicHandler.fetchLyrics(track.title, track.author, totalDurationMs / 1000);

            if (!lyricsData || !lyricsData.lyrics) {
                return bi.editReply({ content: `${EMOJIS.ERROR} **"${track.title}"** için şarkı sözleri bulunamadı.` });
            }

            let parsedLines: any[] = [];
            if (lyricsData.syncedLyrics) {
                parsedLines = parseLrc(lyricsData.syncedLyrics);
            }
            if (parsedLines.length === 0) {
                parsedLines = createEstimatedLrc(lyricsData.lyrics, totalDurationMs);
            }

            const bannerAttachment = await createLyricsBannerAttachment(lyricsData.title, lyricsData.artist, track.thumbnail);

            let startMs = 0;
            const playerStatus = q?.audioPlayer?.state?.status;
            const isPlayerPaused = playerStatus === 'paused';
            if (q?.audioPlayer?.state?.resource) {
                startMs = (q._seekOffsetMs || 0) + (q.audioPlayer.state.resource.playbackDuration || 0);
            }

            const autoOffsetMs = calculateAutoSyncOffset(totalDurationMs, lyricsData.lrcDuration || 0, parsedLines);
            const initialDescription = formatLiveLyricsEmbed(parsedLines, startMs, totalDurationMs, autoOffsetMs, isPlayerPaused);

            const lyricsEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Canlı Şarkı Sözleri (Spotify Senkronize)', iconURL: bi.client.user.displayAvatarURL() })
                .setTitle(`🎶 ${lyricsData.title} — ${lyricsData.artist}`)
                .setImage('attachment://lyrics_banner.gif')
                .setDescription(initialDescription)
                .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic • ${isPlayerPaused ? 'Duraklatıldı ⏸️' : 'Canlı Takip 🎶'}` })
                .setTimestamp();

            if (track.thumbnail) lyricsEmbed.setThumbnail(track.thumbnail);

            await bi.editReply({
                embeds: [lyricsEmbed],
                files: [bannerAttachment]
            });
        }
    });

    collector.on('end', () => {
        interaction.editReply({ components: [] }).catch(() => {});
    });
}

export = {
    data: new SlashCommandBuilder()
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .setName('play')
        .setDescription('Şarkı aratır, 5 sonuç sunar veya doğrudan link çalar.')
        .addStringOption(option => 
            option.setName('sarki')
                .setDescription('Şarkı adı veya linki (Spotify, YouTube, SoundCloud)')
                .setRequired(true)
        ),

    async execute(interaction: any) {
        if (!interaction.guild) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu komut yalnızca bir sunucuda kullanılabilir!`, flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const channel = interaction.member?.voice?.channel;
        if (!channel) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Önce bir ses kanalına katılmalısın!` });
        }

        const query = interaction.options.getString('sarki');
        const musicHandler = interaction.client.musicHandler;

        if (!musicHandler) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Müzik sistemi hazır değil!` });
        }

        try {
            // 1. Durum: Doğrudan URL Girildiyse (Playlist veya Tek Şarkı)
            const isDirectUrl = query.includes('http://') || query.includes('https://') || query.includes('youtube.com') || query.includes('youtu.be') || query.includes('spotify.com') || query.includes('soundcloud.com');
            if (isDirectUrl) {
                await interaction.editReply({ content: `${EMOJIS.LOADING} **"${query}"** inceleniyor ve ses kanalına bağlanılıyor...` });

                const results = await musicHandler.search(query, 5);

                if (!results || results.length === 0) {
                    return interaction.editReply({ content: `${EMOJIS.ERROR} Şarkı veya oynatma listesi bulunamadı!` });
                }

                // Playlist ise tüm şarkıları sıraya ekle
                if (results[0].isPlaylist) {
                    await interaction.editReply({ content: `${EMOJIS.LOADING} **${results.length} şarkılık playlist hazırlanıyor...**` });
                    const res = await musicHandler.playPlaylist(interaction.guild, channel, results, interaction.channel, interaction.user);

                    if (!res.success && res.reason === 'ALREADY_PLAYING') {
                        const ownerName = res.owner?.username ? `**${res.owner.username}**` : 'başka biri';
                        return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!` });
                    }

                    const playlistEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setAuthor({ name: 'NexusMusic  •  Playlist Yüklendi', iconURL: interaction.client.user.displayAvatarURL() })
                        .setTitle(`✅ "${results[0].title || 'Playlist'}" Başlatıldı!`)
                        .setDescription(
                            `> Toplam **${results.length} adet şarkı** başarıyla sıraya eklendi ve oynatılmaya başlandı.\n\n` +
                            `${EMOJIS.PLAY} **İlk Oynatılan:** **${results[0].title}**\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${results[0].author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} **Süre:** \`${results[0].duration || 'Canlı'}\``
                        )
                        .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  Toplam ${results.length} Şarkı` })
                        .setTimestamp();

                    if (results[0].thumbnail) playlistEmbed.setThumbnail(results[0].thumbnail);

                    return interaction.editReply({ content: null, embeds: [playlistEmbed] });
                }

                // Tek şarkı URL'si
                const track = results[0];
                await interaction.editReply({ content: `${EMOJIS.LOADING} **${track.title}** ses kanalına yükleniyor...` });
                return await attachPlayingConfirmation(interaction, channel, track, interaction.user);
            }

            // 2. Durum: Şarkı Adı Aratıldıysa -> 5 Arama Sonucu Sun (Sadece Butonlar)
            await interaction.editReply({ content: `${EMOJIS.LOADING} **"${query}"** şarkısı aranıyor...` });

            const results = await musicHandler.search(query, 5);

            if (!results || results.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${query}"** için şarkı bulunamadı!` });
            }

            const numEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];

            let desc = `Aşağıdaki **1-5 Numaralı Butonlara** basarak çalmak istediğiniz şarkıyı seçebilirsiniz:\n\n` +
                       `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

            results.forEach((t: any, idx: any) => {
                const emoji = numEmojis[idx] || `\`${idx + 1}.\``;
                desc += `${emoji} **${t.title}**\n> ${EMOJIS.USER} Sanatçı: \`${t.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} Süre: \`${t.duration || 'Canlı'}\`\n\n`;
            });

            const searchEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ 
                    name: `NexusMusic  •  Arama Sonuçları (${results.length} Seçenek)`, 
                    iconURL: interaction.client.user.displayAvatarURL() 
                })
                .setTitle(`🎶 "${query}" İçin Bulunan Şarkılar`)
                .setDescription(desc.trim())
                .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  Seçim için 60 saniyeniz var.` })
                .setTimestamp();

            if (results[0]?.thumbnail) {
                searchEmbed.setThumbnail(results[0].thumbnail);
            }

            // 1. Satır: 1-5 Hızlı Seçim Butonları (Maksimum 5 Buton)
            const numberButtons = results.slice(0, 5).map((t: any, idx: any) => 
                new ButtonBuilder()
                    .setCustomId(`btn_pick_song_${idx}`)
                    .setLabel(`${idx + 1}`)
                    .setEmoji(numEmojis[idx])
                    .setStyle(ButtonStyle.Secondary)
            );

            const numberRow = new ActionRowBuilder<any>().addComponents(numberButtons);

            // 2. Satır: İptal Butonu
            const cancelBtn = new ButtonBuilder()
                .setCustomId('btn_search_cancel')
                .setLabel('Aramayı İptal Et')
                .setEmoji(`${EMOJIS.ERROR}`)
                .setStyle(ButtonStyle.Danger);

            const cancelRow = new ActionRowBuilder<any>().addComponents(cancelBtn);

            const message = await interaction.editReply({
                content: null,
                embeds: [searchEmbed],
                components: [numberRow, cancelRow]
            });

            const collector = message.createMessageComponentCollector({ time: 120000 });

            collector.on('collect', async (i: any) => {
                if (i.user.id !== interaction.user.id) {
                    return i.reply({ content: `${EMOJIS.ERROR} Bu arama menüsü size ait değil!`, flags: MessageFlags.Ephemeral });
                }

                // İptal Butonu
                if (i.customId === 'btn_search_cancel') {
                    collector.stop('cancelled');
                    return i.update({ content: `${EMOJIS.ERROR} Arama işlemi iptal edildi.`, embeds: [], components: [] });
                }

                // Şarkı Seçimi (1-5 Numaralı Butonlar)
                if (i.isButton() && i.customId.startsWith('btn_pick_song_')) {
                    const selectedIndex = parseInt(i.customId.replace('btn_pick_song_', ''), 10);
                    const selectedTrack = results[selectedIndex];

                    if (!selectedTrack) {
                        return i.reply({ content: `${EMOJIS.ERROR} Seçilen şarkı bulunamadı!`, flags: MessageFlags.Ephemeral });
                    }

                    collector.stop('selected');

                    await i.update({
                        content: `${EMOJIS.LOADING} **${selectedTrack.title}** ses kanalına yükleniyor...`,
                        embeds: [],
                        components: []
                    });

                    try {
                        await attachPlayingConfirmation(interaction, channel, selectedTrack, i.user);
                    } catch (playErr: any) {
                        console.error('Şarkı çalma hatası:', playErr);
                        await interaction.editReply({ content: `${EMOJIS.ERROR} Şarkı oynatılırken bir hata oluştu: ${playErr.message}`, embeds: [], components: [] });
                    }
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (reason !== 'selected' && reason !== 'cancelled') {
                    interaction.editReply({ 
                        content: `${EMOJIS.ERROR} Süre dolduğu için şarkı seçimi iptal edildi.`, 
                        embeds: [], 
                        components: [] 
                    }).catch(() => {});
                }
            });

        } catch (error: any) {
            console.error('Play hatası:', error);
            await interaction.editReply({ content: `${EMOJIS.ERROR} Bir hata oluştu: ${error.message}` });
        }
    }
};