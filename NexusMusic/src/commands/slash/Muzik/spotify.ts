import { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    StringSelectMenuBuilder, 
    MessageFlags 
} from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import { createPlaylistBannerAttachment } from '../../../utils/lyricsRenderer';
import dbHandler = require('../../../handlers/databaseHandler');

/**
 * Format duration in seconds to mm:ss or hh:mm:ss
 */
function formatSeconds(sec: any) {
    if (!sec || isNaN(sec)) return 'Canlı';
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const remainingSec = s % 60;
    const h = Math.floor(m / 60);
    const remainingMin = m % 60;
    if (h > 0) {
        return `${h}:${remainingMin < 10 ? '0' : ''}${remainingMin}:${remainingSec < 10 ? '0' : ''}${remainingSec}`;
    }
    return `${m}:${remainingSec < 10 ? '0' : ''}${remainingSec}`;
}

/**
 * Arama terimi girildiğinde Deezer / Web üzerinden herkese açık playlist bulur
 */
async function searchPublicPlaylist(query: any) {
    try {
        const cleanQ = encodeURIComponent(query.trim());
        const res = await fetch(`https://api.deezer.com/search/playlist?q=${cleanQ}&limit=5`, {
            signal: AbortSignal.timeout(4000)
        });
        if (!res.ok) return null;
        const data: any = await res.json();
        const playlists = data.data || [];
        if (playlists.length === 0) return null;

        const first = playlists[0];
        const plRes = await fetch(`https://api.deezer.com/playlist/${first.id}`, {
            signal: AbortSignal.timeout(4000)
        });
        if (!plRes.ok) return null;
        const plData: any = await plRes.json();
        const rawTracks = plData.tracks?.data || [];

        if (rawTracks.length === 0) return null;

        const tracks = rawTracks.map((t: any, idx: any) => {
            const dur = t.duration || 0;
            const title = t.title || 'Bilinmeyen Şarkı';
            const author = t.artist?.name || 'Bilinmiyor';
            return {
                index: idx + 1,
                title,
                author,
                duration: formatSeconds(dur),
                durationMs: dur * 1000,
                url: null,
                query: `${title} ${author}`.trim(),
                thumbnail: t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || first.picture_xl || first.picture_big || null,
                source: 'spotify'
            };
        });

        return {
            title: plData.title || first.title || query,
            author: plData.creator?.name || first.user?.name || 'Spotify / Web',
            thumbnail: plData.picture_xl || plData.picture_big || first.picture_xl || first.picture_big || tracks[0]?.thumbnail || null,
            url: plData.link || first.link || null,
            tracks
        };
    } catch (e: any) {
        console.error('searchPublicPlaylist hatası:', e.message);
        return null;
    }
}

export = {
    data: new SlashCommandBuilder()
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .setName('spotify')
        .setDescription('Herkese açık bir Spotify playlistini listeler ve çalma kontrolleri sunar.')
        .addStringOption(option => 
            option.setName('link_veya_arama')
                .setDescription('Spotify playlist/albüm linki veya arama terimi (örn: Türkçe Pop, Top 50, Rock)')
                .setRequired(true)
        ),

    async execute(interaction: any) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const musicHandler = interaction.client.musicHandler;
        if (!musicHandler) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Müzik sistemi hazır değil!` });
        }

        const input = interaction.options.getString('link_veya_arama');
        const cleanInput = input.trim();

        await interaction.editReply({ content: `${EMOJIS.LOADING} **"${cleanInput}"** Spotify playlisti taranıyor ve şarkılar çekiliyor...` });

        let playlistData = null;

        try {
            // 1. Durum: Doğrudan Spotify Playlist veya Album Linki
            if (cleanInput.includes('spotify.com')) {
                // User profil linki mi?
                if (cleanInput.includes('/user/')) {
                    const userPlaylists = await musicHandler.fetchUserSpotifyPlaylists(cleanInput);
                    if (userPlaylists && userPlaylists.playlists?.length > 0) {
                        const firstPl = userPlaylists.playlists[0];
                        if (firstPl.url && firstPl.url.includes('/playlist/')) {
                            playlistData = await musicHandler.parseSpotifyEmbed(firstPl.url);
                        }
                    }
                }

                if (!playlistData) {
                    playlistData = await musicHandler.parseSpotifyEmbed(cleanInput);
                }
            }

            // 2. Durum: Diğer playlist linki (fetchPlaylistInfo)
            if (!playlistData && (cleanInput.startsWith('http://') || cleanInput.startsWith('https://'))) {
                playlistData = await musicHandler.fetchPlaylistInfo(cleanInput);
            }

            // 3. Durum: Arama terimi (örn: "Türkçe Pop", "Today's Top Hits")
            if (!playlistData) {
                playlistData = await searchPublicPlaylist(cleanInput);
            }

            if (!playlistData || !playlistData.tracks || playlistData.tracks.length === 0) {
                return interaction.editReply({ 
                    content: `${EMOJIS.ERROR} **"${cleanInput}"** için Spotify playlisti bulunamadı!\n` +
                             `Lütfen herkese açık geçerli bir Spotify playlist linki (\`https://open.spotify.com/playlist/...\`) veya popüler bir playlist adı girin.`
                });
            }

            const tracks = playlistData.tracks;
            const playlistTitle = playlistData.title || 'Spotify Playlist';
            const playlistAuthor = playlistData.author || 'Spotify';
            const playlistThumbnail = playlistData.thumbnail || tracks[0]?.thumbnail || null;
            const playlistUrl = playlistData.url || (cleanInput.startsWith('http') ? cleanInput : null);

            // ——— İNTERAKTİF SPOTIFY PLAYLIST REHBERİ ———
            let bannerAttachment = null;
            try {
                bannerAttachment = await createPlaylistBannerAttachment(playlistTitle, tracks, playlistThumbnail);
            } catch (e: any) {
                console.error('Spotify banner hatası:', e);
            }

            const descriptionLines = tracks.slice(0, 10).map((s: any, i: any) => {
                const num = `${i + 1}.`;
                const titleShort = s.title.length > 38 ? s.title.substring(0, 35) + '...' : s.title;
                const authorShort = (s.author || 'Bilinmiyor').length > 20 ? (s.author || 'Bilinmiyor').substring(0, 18) + '...' : (s.author || 'Bilinmiyor');
                return `\`${num.padEnd(3, ' ')}\` **${titleShort}**\n> 👤 \`${authorShort}\`  ·  ⏱ \`${s.duration || 'Canlı'}\``;
            });

            const extraCount = tracks.length > 10 ? tracks.length - 10 : 0;

            const listEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ 
                    name: 'NexusMusic  •  🟢 Spotify Playlist Merkezi', 
                    iconURL: 'https://cdn.discordapp.com/attachments/1118182963365851216/1207399042646065182/spotify-logo.png' 
                })
                .setTitle(`🟢 "${playlistTitle}"`)
                .setDescription(
                    `> ${EMOJIS.MUSIC} Toplam **${tracks.length} Şarkı**  ·  ${EMOJIS.USER} Sahip: \`${playlistAuthor}\`\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
                    `Aşağıdaki butonları kullanarak listeyi hemen başlatabilir veya menüden tek bir şarkı seçebilirsiniz:\n\n` +
                    descriptionLines.join('\n\n') +
                    (extraCount > 0 ? `\n\n*...ve ${extraCount} şarkı daha.*` : '')
                )
                .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  Seçim için 90 saniyeniz var.` })
                .setTimestamp();

            if (playlistUrl) listEmbed.setURL(playlistUrl);
            if (bannerAttachment) {
                listEmbed.setImage('attachment://playlist_banner.gif');
            }

            // 1. Satır: Tekil Şarkı Seçim Menüsü
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('sp_select_song')
                .setPlaceholder('🎵 Dinlemek istediğiniz tek bir şarkıyı seçin...')
                .addOptions(
                    tracks.slice(0, 25).map((s: any, i: any) => ({
                        label: `${i + 1}. ${s.title.substring(0, 90)}`,
                        description: `${(s.author || 'Bilinmiyor').substring(0, 45)} • ${s.duration}`,
                        value: `sp_track_${i}`,
                        emoji: `${EMOJIS.PLAYING}`
                    }))
                );

            const menuRow = new ActionRowBuilder().addComponents(selectMenu);

            // 2. Satır: Butonlar (Tümünü Çal, Karışık Çal, Favorilere Kaydet, Kapat)
            const buttonRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('sp_btn_play_all')
                    .setLabel('Tümünü Çal')
                    .setEmoji(`${EMOJIS.PLAY}`)
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('sp_btn_shuffle')
                    .setLabel('Karışık Çal')
                    .setEmoji(`${EMOJIS.SHUFFLE}`)
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('sp_btn_save_fav')
                    .setLabel('Favorilere Kaydet')
                    .setEmoji(`${EMOJIS.SAVE}`)
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId('sp_btn_close')
                    .setLabel('Kapat')
                    .setEmoji(`${EMOJIS.ERROR}`)
                    .setStyle(ButtonStyle.Secondary)
            );

            const replyPayload: any = {
                content: null,
                embeds: [listEmbed],
                components: [menuRow, buttonRow]
            };
            if (bannerAttachment) replyPayload.files = [bannerAttachment];

            const replyMessage = await interaction.editReply(replyPayload);

            const collector = replyMessage.createMessageComponentCollector({ time: 90000 });

            collector.on('collect', async (i: any) => {
                if (i.user.id !== interaction.user.id) {
                    return i.reply({ content: `${EMOJIS.ERROR} Bu menüyü sadece komutu kullanan kişi kullanabilir!`, flags: MessageFlags.Ephemeral });
                }

                // Kapat Butonu
                if (i.customId === 'sp_btn_close') {
                    collector.stop('closed');
                    return i.update({ content: `${EMOJIS.ERROR} Spotify playlist menüsü kapatıldı.`, embeds: [], components: [] });
                }

                // Favorilere Kaydet Butonu
                if (i.customId === 'sp_btn_save_fav') {
                    const db = dbHandler.db;
                    const userId = i.user.id;

                    try {
                        let count = 0;
                        for (const t of tracks) {
                            db.prepare(`
                                INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                            `).run(
                                userId, 
                                'Favoriler', 
                                t.title, 
                                t.author || 'Bilinmiyor', 
                                t.url || t.query || `${t.title} ${t.author}`, 
                                t.duration || 'Canlı', 
                                t.thumbnail || playlistThumbnail, 
                                Date.now()
                            );
                            count++;
                        }

                        return i.reply({ 
                            content: `${EMOJIS.SAVE} **"${playlistTitle}"** içerisindeki **${count} şarkı** kişisel **"Favoriler"** listenize kaydedildi!\n` +
                                     `Dinlemek için: \`/playlist cal\` veya \`/playlist liste\``, 
                            flags: MessageFlags.Ephemeral 
                        });
                    } catch (saveErr: any) {
                        console.error('Spotify save error:', saveErr);
                        return i.reply({ content: `${EMOJIS.ERROR} Şarkılar kaydedilirken hata oluştu!`, flags: MessageFlags.Ephemeral });
                    }
                }

                const voiceChannel = i.member?.voice?.channel;
                if (!voiceChannel) {
                    return i.reply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });
                }

                // 1. TEKİL ŞARKI SEÇİMİ
                if (i.isStringSelectMenu() && i.customId === 'sp_select_song') {
                    const index = parseInt(i.values[0].replace('sp_track_', ''), 10);
                    const selected = tracks[index];

                    if (!selected) {
                        return i.reply({ content: `${EMOJIS.ERROR} Şarkı bulunamadı!`, flags: MessageFlags.Ephemeral });
                    }

                    await i.deferUpdate();

                    const singleTrack = {
                        title: selected.title,
                        author: selected.author || 'Bilinmiyor',
                        url: selected.url,
                        query: selected.query || `${selected.title} ${selected.author}`,
                        duration: selected.duration || 'Canlı',
                        thumbnail: selected.thumbnail || playlistThumbnail,
                        source: 'spotify',
                        isPlaylist: false
                    };

                    await musicHandler.play(i.guild, voiceChannel, singleTrack, i.channel, i.user);
                    await interaction.followUp({ 
                        content: `${EMOJIS.SUCCESS} **"${singleTrack.title}"** sıraya eklendi ve çalınıyor!`, 
                        flags: MessageFlags.Ephemeral 
                    });
                }

                // 2. TÜMÜNÜ ÇAL
                if (i.isButton() && i.customId === 'sp_btn_play_all') {
                    await i.deferUpdate();

                    const formattedTracks = tracks.map((t: any) => ({
                        title: t.title,
                        author: t.author || 'Bilinmiyor',
                        url: t.url,
                        query: t.query || `${t.title} ${t.author}`,
                        duration: t.duration || 'Canlı',
                        thumbnail: t.thumbnail || playlistThumbnail,
                        source: 'spotify',
                        isPlaylist: false
                    }));

                    const result = await musicHandler.playPlaylist(i.guild, voiceChannel, formattedTracks, i.channel, i.user);

                    if (!result.success && result.reason === 'ALREADY_PLAYING') {
                        const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                        return interaction.followUp({ 
                            content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!`, 
                            flags: MessageFlags.Ephemeral 
                        });
                    }

                    const startEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setAuthor({ name: 'NexusMusic  •  Spotify Playlist Başlatıldı', iconURL: i.client.user.displayAvatarURL() })
                        .setTitle(`✅ "${playlistTitle}" Başlatıldı!`)
                        .setDescription(
                            `Toplam **${tracks.length} adet şarkı** başarıyla sıraya eklendi ve oynatılmaya başlandı.\n\n` +
                            `${EMOJIS.PLAY} **İlk Oynatılan:** **${formattedTracks[0].title}**\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${formattedTracks[0].author}\`  ·  ${EMOJIS.TIME} **Süre:** \`${formattedTracks[0].duration}\`\n\n` +
                            `${EMOJIS.QUEUE} **Sahip:** \`${playlistAuthor}\``
                        )
                        .setFooter({ text: `🎧 İsteyen: ${i.user.username}  •  Toplam ${tracks.length} Şarkı` })
                        .setTimestamp();

                    if (playlistThumbnail) startEmbed.setThumbnail(playlistThumbnail);

                    await interaction.followUp({ embeds: [startEmbed], flags: MessageFlags.Ephemeral });
                }

                // 3. KARIŞIK ÇAL
                if (i.isButton() && i.customId === 'sp_btn_shuffle') {
                    await i.deferUpdate();

                    const shuffled = [...tracks].sort(() => Math.random() - 0.5);

                    const formattedTracks = shuffled.map(t => ({
                        title: t.title,
                        author: t.author || 'Bilinmiyor',
                        url: t.url,
                        query: t.query || `${t.title} ${t.author}`,
                        duration: t.duration || 'Canlı',
                        thumbnail: t.thumbnail || playlistThumbnail,
                        source: 'spotify',
                        isPlaylist: false
                    }));

                    const result = await musicHandler.playPlaylist(i.guild, voiceChannel, formattedTracks, i.channel, i.user);

                    if (!result.success && result.reason === 'ALREADY_PLAYING') {
                        const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                        return interaction.followUp({ 
                            content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!`, 
                            flags: MessageFlags.Ephemeral 
                        });
                    }

                    const shuffleEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setAuthor({ name: 'NexusMusic  •  🔀 Spotify Playlist Karışık Başlatıldı', iconURL: i.client.user.displayAvatarURL() })
                        .setTitle(`🔀 "${playlistTitle}" Karıştırıldı ve Başlatıldı!`)
                        .setDescription(
                            `Toplam **${tracks.length} adet şarkı** karıştırılarak sıraya eklendi ve oynatılmaya başlandı.\n\n` +
                            `${EMOJIS.PLAY} **İlk Oynatılan:** **${formattedTracks[0].title}**\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${formattedTracks[0].author}\`  ·  ${EMOJIS.TIME} **Süre:** \`${formattedTracks[0].duration}\`\n\n` +
                            `${EMOJIS.QUEUE} **Sahip:** \`${playlistAuthor}\``
                        )
                        .setFooter({ text: `🎧 İsteyen: ${i.user.username}  •  Toplam ${tracks.length} Şarkı` })
                        .setTimestamp();

                    if (playlistThumbnail) shuffleEmbed.setThumbnail(playlistThumbnail);

                    await interaction.followUp({ embeds: [shuffleEmbed], flags: MessageFlags.Ephemeral });
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (reason !== 'closed') {
                    interaction.editReply({ components: [] }).catch(() => {});
                }
            });

        } catch (error: any) {
            console.error('Spotify komut hatası:', error);
            await interaction.editReply({ content: `${EMOJIS.ERROR} Bir hata oluştu: ${error.message}` });
        }
    }
};
