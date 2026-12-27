import { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    StringSelectMenuBuilder, 
    ComponentType, 
    MessageFlags 
} from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import dbHandler = require('../../../handlers/databaseHandler');
import { createPlaylistBannerAttachment } from '../../../utils/lyricsRenderer';

export = {
    data: new SlashCommandBuilder()
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .setName('begenilenler')
        .setDescription('Spotify benzeri Beğenilen Şarkılar koleksiyonunuzu yönetin ve dinleyin.')
        .addSubcommand(sub =>
            sub.setName('liste')
               .setDescription('Beğendiğiniz tüm şarkıları ve dinlenme sürenizi görüntüler.')
        )
        .addSubcommand(sub =>
            sub.setName('cal')
               .setDescription('Beğenilen Şarkılarınızı ses kanalında oynatır.')
               .addBooleanOption(opt => opt.setName('karisik').setDescription('Şarkıları karışık sırada mı çalsın?').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('ekle')
               .setDescription('Beğenilen Şarkılar listenize yeni bir şarkı ekler.')
               .addStringOption(opt => opt.setName('sarki').setDescription('Şarkı adı veya YouTube / Spotify linki').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('cikar')
               .setDescription('Beğenilen Şarkılar listenizden bir şarkıyı çıkarır.')
               .addIntegerOption(opt => opt.setName('sarki_no').setDescription('Çıkarılacak şarkı sıra numarası').setMinValue(1).setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('temizle')
               .setDescription('Beğenilen tüm şarkılarınızı listenizden temizler.')
        ),

    async execute(interaction: any) {
        let subcommand = 'liste';
        try {
            subcommand = interaction.options.getSubcommand() || 'liste';
        } catch (e: any) {}

        if (subcommand === 'liste') {
            await interaction.deferReply().catch(() => {});
        } else {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        const musicHandler = interaction.client.musicHandler;
        if (!musicHandler) {
            return interaction.editReply({ content: `${EMOJIS.ERROR} Müzik sistemi hazır değil!` });
        }

        const userId = interaction.user.id;
        const db = dbHandler.db;

        // ——————————————————————————————————————————————
        // 1. SUBCOMMAND: ÇAL (BEĞENİLENLERİ OYNAT)
        // ——————————————————————————————————————————————
        if (subcommand === 'cal') {
            const voiceChannel = interaction.member?.voice?.channel;
            if (!voiceChannel) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!` });
            }

            const songs = dbHandler.getLikedSongs(userId);
            if (!songs || songs.length === 0) {
                return interaction.editReply({ 
                    content: `${EMOJIS.ERROR} **Beğenilen Şarkılar** listenizde henüz şarkı yok!\n` +
                             `Şarkı dinlerken **"${EMOJIS.HEART} Beğen"** butonuna basarak veya \`/begenilenler ekle\` komutuyla şarkı ekleyebilirsiniz.` 
                });
            }

            const isShuffle = interaction.options.getBoolean('karisik') || false;
            let targetSongs = [...songs];
            if (isShuffle) {
                targetSongs.sort(() => Math.random() - 0.5);
            }

            const formattedTracks = targetSongs.map(t => ({
                title: t.title,
                author: t.author || 'Bilinmiyor',
                url: t.url,
                query: t.url || `${t.title} ${t.author}`,
                duration: t.duration || 'Canlı',
                thumbnail: t.thumbnail,
                source: 'youtube',
                fromPlaylist: 'Beğenilen Şarkılar',
                isPlaylist: false
            }));

            await interaction.editReply({ content: `${EMOJIS.LOADING} **Beğenilen Şarkılar (${formattedTracks.length} Şarkı)** yükleniyor...` });

            const result = await musicHandler.playPlaylist(interaction.guild, voiceChannel, formattedTracks, interaction.channel, interaction.user, { playlistName: 'Beğenilen Şarkılar' });

            if (!result.success && result.reason === 'ALREADY_PLAYING') {
                const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!` });
            }

            const playEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ 
                    name: isShuffle ? '🔀 Karışık Beğenilen Şarkılar Başlatıldı' : '💚 Beğenilen Şarkılar Başlatıldı', 
                    iconURL: 'https://cdn.discordapp.com/attachments/1118182963365851216/1207399042646065182/spotify-logo.png' 
                })
                .setTitle(`💚 Beğenilen Şarkılar (${formattedTracks.length} Şarkı)`)
                .setDescription(
                    `${EMOJIS.PLAY} **İlk Oynatılan:** **${formattedTracks[0].title}**\n` +
                    `${EMOJIS.USER} **Sanatçı:** \`${formattedTracks[0].author}\`  ·  ${EMOJIS.TIME} **Süre:** \`${formattedTracks[0].duration}\`\n\n` +
                    `${EMOJIS.QUEUE} Toplam **${formattedTracks.length} adet beğenilen parça** sıraya eklendi.`
                )
                .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  NexusMusic Studio ✨` })
                .setTimestamp();

            if (formattedTracks[0]?.thumbnail) {
                playEmbed.setThumbnail(formattedTracks[0].thumbnail);
            }

            return interaction.editReply({ content: null, embeds: [playEmbed] });
        }

        // ——————————————————————————————————————————————
        // 2. SUBCOMMAND: LİSTE (BEĞENİLENLERİ LİSTELE)
        // ——————————————————————————————————————————————
        if (subcommand === 'liste') {
            const songs = dbHandler.getLikedSongs(userId);
            const stats = dbHandler.getPlaylistStats(userId, 'Beğenilen Şarkılar');

            if (!songs || songs.length === 0) {
                const emptyEmbed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setAuthor({ 
                        name: 'NexusMusic  •  💚 Beğenilen Şarkılar', 
                        iconURL: 'https://cdn.discordapp.com/attachments/1118182963365851216/1207399042646065182/spotify-logo.png' 
                    })
                    .setTitle('💚 Henüz Beğenilen Şarkınız Yok')
                    .setDescription(
                        `Spotify tarzı kişisel koleksiyonunuz şu an boş.\n\n` +
                        `💡 **Nasıl Şarkı Beğenilir?**\n` +
                        `> 1. Herhangi bir şarkı çalarken kontrol ekranındaki **"${EMOJIS.HEART} Beğen"** butonuna basın.\n` +
                        `> 2. Veya \`/begenilenler ekle sarki:<şarkı adı>\` komutunu kullanın.\n` +
                        `> 3. Beğendiğiniz tüm parçalar otomatik olarak buraya kaydedilir ve tek tıkla çalınabilir!`
                    )
                    .setFooter({ text: 'NexusMusic Studio • Beğenilen Şarkılar' })
                    .setTimestamp();

                return interaction.editReply({ embeds: [emptyEmbed] });
            }

            const formattedTracks = songs.map((s: any, idx: any) => ({
                id: s.id,
                index: idx + 1,
                title: s.title,
                author: s.author || 'Bilinmiyor',
                url: s.url,
                query: s.url,
                duration: s.duration || 'Canlı',
                thumbnail: s.thumbnail || null,
                created_at: s.created_at || null
            }));

            // Kullanıcının özel kapak resmini kontrol et (website'den yüklenen cover)
            let customCover = null;
            try {
                const coverRow = db.prepare('SELECT cover_url FROM user_playlist_settings WHERE user_id = ? AND playlist_name = ?').get(userId, 'Beğenilen Şarkılar');
                if (coverRow && coverRow.cover_url) customCover = coverRow.cover_url;
            } catch (e: any) {}
            const finalCover = customCover || songs[0]?.thumbnail || null;

            // Banner GIF oluştur
            let bannerAttachment = null;
            try {
                let oldestCreatedAt = null;
                for (const t of formattedTracks) {
                    if (t.created_at && (!oldestCreatedAt || t.created_at < oldestCreatedAt)) {
                        oldestCreatedAt = t.created_at;
                    }
                }
                const extraInfo = {
                    createdAt: oldestCreatedAt,
                    totalListenText: stats.totalMinutes > 0 ? `🎧 ${stats.formattedTime} Dinlendi` : null,
                    isLikedSongs: true
                };

                bannerAttachment = await Promise.race([
                    createPlaylistBannerAttachment('Beğenilen Şarkılar', formattedTracks, finalCover, extraInfo),
                    new Promise(resolve => setTimeout(() => resolve(null), 9000))
                ]);
            } catch (e: any) {
                console.error('Liked songs banner hatası:', e.message);
            }

            const songLines = formattedTracks.slice(0, 10).map((s: any, i: any) => {
                const num = `${i + 1}.`;
                const titleShort = s.title.length > 40 ? s.title.substring(0, 37) + '...' : s.title;
                const authorShort = (s.author || 'Bilinmiyor').length > 22 ? (s.author || 'Bilinmiyor').substring(0, 20) + '...' : (s.author || 'Bilinmiyor');
                return `\`${num.padEnd(3, ' ')}\` **${titleShort}**\n> 👤 \`${authorShort}\`  ·  ⏱ \`${s.duration || 'Canlı'}\``;
            });

            const extraCount = formattedTracks.length > 10 ? formattedTracks.length - 10 : 0;

            const listEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ 
                    name: `NexusMusic  •  💚 Beğenilen Şarkılar (${interaction.user.username})`, 
                    iconURL: interaction.user.displayAvatarURL() 
                })
                .setTitle(`💚 Beğenilen Şarkılar Koleksiyonu`)
                .setDescription(
                    `> ${EMOJIS.MUSIC} Toplam **${formattedTracks.length} Şarkı**  ·  ${EMOJIS.VOICE} Dinlenme: **${stats.formattedTime}**\n` +
                    (stats.playCount > 0 ? `> ${EMOJIS.PLAY} Toplam **${stats.playCount} kez** oynatıldı\n` : '') +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
                    songLines.join('\n\n') +
                    (extraCount > 0 ? `\n\n*...ve ${extraCount} beğenilen şarkı daha.*` : '')
                )
                .setFooter({ text: 'Aşağıdaki butonlarla tümünü çalabilir veya menüden tek bir şarkı seçebilirsiniz.' })
                .setTimestamp();

            if (bannerAttachment) {
                listEmbed.setImage('attachment://playlist_banner.gif');
            } else if (finalCover) {
                listEmbed.setThumbnail(finalCover);
            }

            // 1. Satır: Tekil Şarkı Seçim Menüsü
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('liked_select_song')
                .setPlaceholder('🎵 Dinlemek istediğiniz tek bir şarkıyı seçin...')
                .addOptions(
                    formattedTracks.slice(0, 25).map((s: any, i: any) => ({
                        label: `${i + 1}. ${s.title.substring(0, 90)}`,
                        description: `${(s.author || 'Bilinmiyor').substring(0, 45)} • ${s.duration}`,
                        value: `liked_track_${i}`,
                        emoji: `${EMOJIS.HEART}`
                    }))
                );

            const menuRow = new ActionRowBuilder<any>().addComponents(selectMenu);

            // 2. Satır: Kontrol Butonları
            const buttonRow = new ActionRowBuilder<any>().addComponents(
                new ButtonBuilder()
                    .setCustomId('liked_btn_play_all')
                    .setLabel('Tümünü Çal')
                    .setEmoji(`${EMOJIS.PLAY}`)
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('liked_btn_shuffle')
                    .setLabel('Karışık Çal')
                    .setEmoji(`${EMOJIS.SHUFFLE}`)
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('liked_btn_remove_picker')
                    .setLabel('Şarkı Çıkar')
                    .setEmoji(`${EMOJIS.TRASH}`)
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId('liked_btn_clear')
                    .setLabel('Tümünü Temizle')
                    .setEmoji(`${EMOJIS.TRASH}`)
                    .setStyle(ButtonStyle.Danger)
            );

            const replyPayload: any = {
                content: null,
                embeds: [listEmbed],
                components: [menuRow, buttonRow]
            };
            if (bannerAttachment) replyPayload.files = [bannerAttachment];

            const replyMessage = await interaction.editReply(replyPayload);

            const collector = replyMessage.createMessageComponentCollector({ time: 120000 });

            collector.on('collect', async (i: any) => {
                if (i.user.id !== interaction.user.id) {
                    return i.reply({ content: `${EMOJIS.ERROR} Bu menüyü sadece komutu kullanan kişi kullanabilir!`, flags: MessageFlags.Ephemeral });
                }

                // 1. TEKİL ŞARKI SEÇİMİ
                if (i.isStringSelectMenu() && i.customId === 'liked_select_song') {
                    const voiceChannel = i.member?.voice?.channel;
                    if (!voiceChannel) {
                        return i.reply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });
                    }

                    const index = parseInt(i.values[0].replace('liked_track_', ''), 10);
                    const selected = formattedTracks[index];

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
                        thumbnail: selected.thumbnail,
                        source: 'youtube',
                        fromPlaylist: 'Beğenilen Şarkılar',
                        isPlaylist: false
                    };

                    await musicHandler.play(i.guild, voiceChannel, singleTrack, i.channel, i.user);
                    await interaction.followUp({ content: `${EMOJIS.HEART} **"${singleTrack.title}"** sıraya eklendi ve çalınıyor!`, flags: MessageFlags.Ephemeral });
                }

                // 2. TÜMÜNÜ ÇAL BUTONU
                if (i.isButton() && i.customId === 'liked_btn_play_all') {
                    const voiceChannel = i.member?.voice?.channel;
                    if (!voiceChannel) {
                        return i.reply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });
                    }

                    await i.deferUpdate();

                    const playTracks = formattedTracks.map((t: any) => ({
                        title: t.title,
                        author: t.author || 'Bilinmiyor',
                        url: t.url,
                        query: t.query || `${t.title} ${t.author}`,
                        duration: t.duration || 'Canlı',
                        thumbnail: t.thumbnail,
                        source: 'youtube',
                        fromPlaylist: 'Beğenilen Şarkılar',
                        isPlaylist: false
                    }));

                    const result = await musicHandler.playPlaylist(i.guild, voiceChannel, playTracks, i.channel, i.user, { playlistName: 'Beğenilen Şarkılar' });

                    if (!result.success && result.reason === 'ALREADY_PLAYING') {
                        const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                        return interaction.followUp({ content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!`, flags: MessageFlags.Ephemeral });
                    }

                    const startEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setTitle(`💚 Beğenilen Şarkılar (${formattedTracks.length} Şarkı) Başlatıldı!`)
                        .setDescription(
                            `${EMOJIS.PLAY} **İlk Oynatılan:** **${playTracks[0].title}**\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${playTracks[0].author}\`  ·  ${EMOJIS.TIME} **Süre:** \`${playTracks[0].duration}\`\n\n` +
                            `${EMOJIS.QUEUE} Toplam **${formattedTracks.length} şarkı** başarıyla sıraya eklendi.`
                        )
                        .setFooter({ text: `🎧 İsteyen: ${i.user.username}  •  NexusMusic Studio` })
                        .setTimestamp();

                    if (playTracks[0]?.thumbnail) startEmbed.setThumbnail(playTracks[0].thumbnail);

                    await interaction.followUp({ embeds: [startEmbed], flags: MessageFlags.Ephemeral });
                }

                // 3. KARIŞIK ÇAL BUTONU
                if (i.isButton() && i.customId === 'liked_btn_shuffle') {
                    const voiceChannel = i.member?.voice?.channel;
                    if (!voiceChannel) {
                        return i.reply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });
                    }

                    await i.deferUpdate();

                    const shuffled = [...formattedTracks].sort(() => Math.random() - 0.5);
                    const playTracks = shuffled.map(t => ({
                        title: t.title,
                        author: t.author || 'Bilinmiyor',
                        url: t.url,
                        query: t.query || `${t.title} ${t.author}`,
                        duration: t.duration || 'Canlı',
                        thumbnail: t.thumbnail,
                        source: 'youtube',
                        fromPlaylist: 'Beğenilen Şarkılar',
                        isPlaylist: false
                    }));

                    const result = await musicHandler.playPlaylist(i.guild, voiceChannel, playTracks, i.channel, i.user, { playlistName: 'Beğenilen Şarkılar' });

                    if (!result.success && result.reason === 'ALREADY_PLAYING') {
                        const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                        return interaction.followUp({ content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!`, flags: MessageFlags.Ephemeral });
                    }

                    const shuffleEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setTitle(`🔀 Beğenilen Şarkılar Karıştırıldı ve Başlatıldı!`)
                        .setDescription(
                            `${EMOJIS.PLAY} **İlk Oynatılan:** **${playTracks[0].title}**\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${playTracks[0].author}\`  ·  ${EMOJIS.TIME} **Süre:** \`${playTracks[0].duration}\`\n\n` +
                            `${EMOJIS.QUEUE} Toplam **${formattedTracks.length} şarkı** karıştırılarak sıraya eklendi.`
                        )
                        .setFooter({ text: `🎧 İsteyen: ${i.user.username}  •  NexusMusic Studio` })
                        .setTimestamp();

                    if (playTracks[0]?.thumbnail) shuffleEmbed.setThumbnail(playTracks[0].thumbnail);

                    await interaction.followUp({ embeds: [shuffleEmbed], flags: MessageFlags.Ephemeral });
                }

                // 4. ŞARKI ÇIKAR BUTONU
                if (i.isButton() && i.customId === 'liked_btn_remove_picker') {
                    const removeMenu = new StringSelectMenuBuilder()
                        .setCustomId('liked_select_remove')
                        .setPlaceholder('🗑️ Beğenilenlerden kaldırmak istediğiniz şarkıyı seçin...')
                        .addOptions(
                            formattedTracks.slice(0, 25).map((s: any, idx: any) => ({
                                label: `${idx + 1}. ${s.title.substring(0, 90)}`,
                                description: `${(s.author || 'Bilinmiyor').substring(0, 45)} • ${s.duration}`,
                                value: `remove_${s.id}`,
                                emoji: `${EMOJIS.UNHEART}`
                            }))
                        );

                    const removeRow = new ActionRowBuilder<any>().addComponents(removeMenu);
                    return i.reply({
                        content: `${EMOJIS.TRASH} **Aşağıdaki menüden Beğenilen Şarkılar listenizden çıkarmak istediğiniz şarkıyı seçin:**`,
                        components: [removeRow],
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Şarkı Çıkarma Dropdown Seçimi
                if (i.isStringSelectMenu() && i.customId === 'liked_select_remove') {
                    const songId = parseInt(i.values[0].replace('remove_', ''), 10);
                    const target = formattedTracks.find((t: any) => t.id === songId);
                    db.prepare('DELETE FROM user_playlists WHERE id = ?').run(songId);

                    return i.update({
                        content: `${EMOJIS.UNHEART} **"${target?.title || 'Şarkı'}"** Beğenilen Şarkılar listenizden kaldırıldı.`,
                        components: []
                    });
                }

                // 5. TÜMÜNÜ TEMİZLE BUTONU
                if (i.isButton() && i.customId === 'liked_btn_clear') {
                    db.prepare('DELETE FROM user_playlists WHERE user_id = ? AND playlist_name = ?').run(userId, 'Beğenilen Şarkılar');
                    collector.stop('cleared');
                    return i.update({
                        content: `${EMOJIS.TRASH} **Beğenilen Şarkılar** listenizdeki tüm şarkılar temizlendi!`,
                        embeds: [],
                        components: []
                    });
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (reason !== 'cleared') {
                    interaction.editReply({ components: [] }).catch(() => {});
                }
            });

            return;
        }

        // ——————————————————————————————————————————————
        // 3. SUBCOMMAND: EKLE
        // ——————————————————————————————————————————————
        if (subcommand === 'ekle') {
            const query = interaction.options.getString('sarki');

            await interaction.editReply({ content: `${EMOJIS.LOADING} **"${query}"** aranıyor ve Beğenilen Şarkılara ekleniyor...` });
            const results = await musicHandler.search(query, 5);

            if (!results || results.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${query}"** için şarkı bulunamadı!` });
            }

            // Tek sonuç veya doğrudan URL
            if (results.length === 1 || query.includes('http')) {
                const track = results[0];
                const res = dbHandler.toggleLikeSong(userId, track);

                const embed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setTitle('💚 Beğenilen Şarkılara Eklendi!')
                    .setDescription(
                        `**[${track.title}](${track.url})**\n\n` +
                        `${EMOJIS.USER} **Sanatçı:** \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} **Süre:** \`${track.duration}\`\n` +
                        `${EMOJIS.HEART} Toplam **${res.count} adet** beğenilen şarkınız var.\n\n` +
                        `${EMOJIS.QUEUE} Listenizi görmek için: \`/begenilenler liste\`\n` +
                        `${EMOJIS.PLAY} Çalmak için: \`/begenilenler cal\``
                    )
                    .setFooter({ text: 'NexusMusic Studio • Beğenilen Şarkılar' })
                    .setTimestamp();

                if (track.thumbnail) embed.setThumbnail(track.thumbnail);

                return interaction.editReply({ content: null, embeds: [embed] });
            }

            // 2-5 Seçenek Butonları
            const numEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];
            let desc = `Beğenilen Şarkılarınıza eklemek istediğiniz şarkıyı aşağıdaki butonlara basarak seçin:\n\n` +
                       `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

            results.forEach((t: any, idx: any) => {
                const emoji = numEmojis[idx] || `\`${idx + 1}.\``;
                desc += `${emoji} **${t.title}**\n> ${EMOJIS.USER} Sanatçı: \`${t.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} Süre: \`${t.duration || 'Canlı'}\`\n\n`;
            });

            const searchEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setTitle(`💚 Beğenilen Şarkılar İçin Şarkı Seçimi`)
                .setDescription(desc.trim())
                .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  Seçim için 60 saniyeniz var.` });

            if (results[0]?.thumbnail) searchEmbed.setThumbnail(results[0].thumbnail);

            const numberButtons = results.map((t: any, idx: any) => 
                new ButtonBuilder()
                    .setCustomId(`btn_add_liked_num_${idx}`)
                    .setLabel(`${idx + 1}`)
                    .setEmoji(numEmojis[idx])
                    .setStyle(ButtonStyle.Success)
            );
            const row1 = new ActionRowBuilder<any>().addComponents(numberButtons);

            const cancelBtn = new ButtonBuilder()
                .setCustomId('btn_add_liked_cancel')
                .setLabel('İptal Et')
                .setEmoji(`${EMOJIS.ERROR}`)
                .setStyle(ButtonStyle.Danger);
            const row2 = new ActionRowBuilder<any>().addComponents(cancelBtn);

            const searchMsg = await interaction.editReply({
                content: null,
                embeds: [searchEmbed],
                components: [row1, row2]
            });

            const collector = searchMsg.createMessageComponentCollector({ time: 60000 });

            collector.on('collect', async (bi: any) => {
                if (bi.user.id !== interaction.user.id) {
                    return bi.reply({ content: `${EMOJIS.ERROR} Bu seçimi sadece komutu kullanan kişi yapabilir!`, flags: MessageFlags.Ephemeral });
                }

                if (bi.customId === 'btn_add_liked_cancel') {
                    collector.stop('cancel');
                    return await bi.update({ content: `${EMOJIS.ERROR} Şarkı ekleme işlemi iptal edildi.`, embeds: [], components: [] });
                }

                if (bi.customId.startsWith('btn_add_liked_num_')) {
                    const idx = parseInt(bi.customId.replace('btn_add_liked_num_', ''), 10);
                    const selected = results[idx];

                    if (!selected) {
                        return bi.reply({ content: `${EMOJIS.ERROR} Geçersiz şarkı seçimi!`, flags: MessageFlags.Ephemeral });
                    }

                    const res = dbHandler.toggleLikeSong(userId, selected);

                    const successEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setTitle('💚 Beğenilen Şarkılara Eklendi!')
                        .setDescription(
                            `**[${selected.title}](${selected.url})**\n\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${selected.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} **Süre:** \`${selected.duration || 'Canlı'}\`\n` +
                            `${EMOJIS.HEART} Toplam **${res.count} adet** beğenilen şarkınız var.\n\n` +
                            `${EMOJIS.QUEUE} Listenizi görmek için: \`/begenilenler liste\`\n` +
                            `${EMOJIS.PLAY} Çalmak için: \`/begenilenler cal\``
                        )
                        .setFooter({ text: 'NexusMusic Studio • Beğenilen Şarkılar' })
                        .setTimestamp();

                    if (selected.thumbnail) successEmbed.setThumbnail(selected.thumbnail);

                    collector.stop('added');
                    return await bi.update({ content: null, embeds: [successEmbed], components: [] });
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (reason === 'time') {
                    interaction.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için şarkı ekleme iptal edildi.`, embeds: [], components: [] }).catch(() => {});
                }
            });

            return;
        }

        // ——————————————————————————————————————————————
        // 4. SUBCOMMAND: ÇIKAR
        // ——————————————————————————————————————————————
        if (subcommand === 'cikar') {
            const sarkiNo = interaction.options.getInteger('sarki_no');
            const songs = dbHandler.getLikedSongs(userId);

            if (!songs || songs.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **Beğenilen Şarkılar** listeniz zaten boş!` });
            }

            if (sarkiNo < 1 || sarkiNo > songs.length) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz şarkı numarası! Listenizde **1** ile **${songs.length}** arasında şarkı var.` });
            }

            const targetSong = songs[sarkiNo - 1];
            db.prepare('DELETE FROM user_playlists WHERE id = ?').run(targetSong.id);

            return interaction.editReply({ content: `${EMOJIS.UNHEART} **"${targetSong.title}"** şarkısı Beğenilen Şarkılar listenizden kaldırıldı!` });
        }

        // ——————————————————————————————————————————————
        // 5. SUBCOMMAND: TEMİZLE
        // ——————————————————————————————————————————————
        if (subcommand === 'temizle') {
            const result = db.prepare('DELETE FROM user_playlists WHERE user_id = ? AND playlist_name = ?').run(userId, 'Beğenilen Şarkılar');

            if (result.changes === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **Beğenilen Şarkılar** listeniz zaten boş!` });
            }

            return interaction.editReply({ content: `${EMOJIS.TRASH} **Beğenilen Şarkılar** listenizdeki tüm şarkılar temizlendi!` });
        }
    }
};
