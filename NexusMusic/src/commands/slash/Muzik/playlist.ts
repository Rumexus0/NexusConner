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
import dbHandler = require('../../../handlers/databaseHandler');
import { createPlaylistBannerAttachment } from '../../../utils/lyricsRenderer';

export = {
    data: new SlashCommandBuilder()
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .setName('playlist')
        .setDescription('Kişisel müzik oynatma listelerinizi yönetin, adlandırın ve dinleyin.')
        .addSubcommand(sub =>
            sub.setName('olustur')
               .setDescription('Özel isimli yeni bir oynatma listesi oluşturur.')
               .addStringOption(opt => opt.setName('isim').setDescription('Playlist adı (Örn: Türkçe Rap, Gece Şarkıları, Favorilerim)').setRequired(true))
               .addStringOption(opt => opt.setName('sarki').setDescription('Eklemek istediğiniz ilk şarkı veya Spotify / YouTube linki').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('adlandir')
               .setDescription('Mevcut bir oynatma listenizin adını değiştirir.')
               .addStringOption(opt => opt.setName('eski_isim').setDescription('Değiştirilecek mevcut playlist adı').setRequired(true))
               .addStringOption(opt => opt.setName('yeni_isim').setDescription('Playlistin yeni adı').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('liste')
               .setDescription('Kayıtlı playlistlerinizi veya şarkılarınızı görüntüler.')
               .addStringOption(opt => opt.setName('playlist_adi').setDescription('Playlistin adı (Belirtilmezse tüm listeler sıralanır)').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('cal')
               .setDescription('Kayıtlı kişisel oynatma listenizi ses kanalında başlatır.')
               .addStringOption(opt => opt.setName('liste_adi').setDescription('Çalınacak liste adı (Varsayılan: Favoriler)').setRequired(false))
               .addBooleanOption(opt => opt.setName('karisik').setDescription('Şarkıları karışık sırada mı çalsın?').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('ekle')
               .setDescription('Kişisel oynatma listenize şarkı veya Spotify playlisti ekler.')
               .addStringOption(opt => opt.setName('sarki').setDescription('Şarkı adı, YouTube / Spotify playlist linki').setRequired(true))
               .addStringOption(opt => opt.setName('liste_adi').setDescription('Oynatma listesi adı (Varsayılan: Favoriler)').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('sil')
               .setDescription('Kişisel oynatma listenizden bir şarkı çıkarır.')
               .addIntegerOption(opt => opt.setName('sarki_no').setDescription('Silinecek şarkı sıra numarası').setMinValue(1).setRequired(true))
               .addStringOption(opt => opt.setName('liste_adi').setDescription('Oynatma listesi adı (Varsayılan: Favoriler)').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('temizle')
               .setDescription('Kendi oynatma listenizdeki tüm şarkıları siler.')
               .addStringOption(opt => opt.setName('liste_adi').setDescription('Oynatma listesi adı (Varsayılan: Favoriler)').setRequired(false))
        ),

    async execute(interaction: any) {
        let subcommand = 'liste';
        try {
            subcommand = interaction.options.getSubcommand() || 'liste';
        } catch (e: any) {}

        // /playlist liste herkese açık gösterilsin, diğer alt komutlar gizli kalsın
        if (subcommand === 'liste') {
            await interaction.deferReply().catch(() => {});
        } else {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        try {
            const musicHandler = interaction.client.musicHandler;
            if (!musicHandler) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Müzik sistemi hazır değil!` });
            }

            const rawPlaylistName = interaction.options.getString('playlist_adi') || interaction.options.getString('liste_adi');
            const playlistName = rawPlaylistName || 'Favoriler';
            const userId = interaction.user.id;
            const db = dbHandler.db;

        // ——————————————————————————————————————————————
        // 1. SUBCOMMAND: OLUŞTUR (YENİ İSİMLİ PLAYLIST)
        // ——————————————————————————————————————————————
        if (subcommand === 'olustur') {
            const newName = interaction.options.getString('isim').trim();
            const initialSong = interaction.options.getString('sarki')?.trim();

            if (!newName || newName.length < 1 || newName.length > 32) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Playlist adı 1 ile 32 karakter arasında olmalıdır!` });
            }

            if (!initialSong) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Playlist oluştururken eklemek için ilk şarkıyı veya bir müzik linkini girmelisiniz!` });
            }

            const existing = db.prepare('SELECT id FROM user_playlists WHERE user_id = ? AND playlist_name = ? LIMIT 1').get(userId, newName);
            if (existing) {
                return interaction.editReply({ content: `${EMOJIS.WARN} **"${newName}"** isimli bir oynatma listeniz zaten var! Şarkı eklemek için \`/playlist ekle liste_adi:${newName}\` kullanabilirsiniz.` });
            }

            // Eğer Spotify veya YouTube Playlist linki girilmişse
            if (initialSong.includes('http://') || initialSong.includes('https://')) {
                await interaction.editReply({ content: `${EMOJIS.LOADING} **Link inceleniyor ve "${newName}" playlisti oluşturuluyor...**` });
                const playlistInfo = await musicHandler.fetchPlaylistInfo(initialSong);

                if (playlistInfo && playlistInfo.tracks && playlistInfo.tracks.length > 0) {
                    let count = 0;
                    for (const t of playlistInfo.tracks) {
                        db.prepare(`
                            INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        `).run(userId, newName, t.title, t.author || 'Bilinmiyor', t.query || t.title, t.duration || 'Canlı', t.thumbnail || null, Date.now());
                        count++;
                    }

                    const embed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setTitle('✨ Yeni Playlist Oluşturuldu!')
                        .setDescription(
                            `**"${newName}"** oynatma listeniz oluşturuldu ve **${count} adet şarkı** aktarıldı!\n\n` +
                            `${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste liste_adi:${newName}\`\n` +
                            `${EMOJIS.PLAY} Çalmak için: \`/playlist cal liste_adi:${newName}\``
                        )
                        .setFooter({ text: 'NexusMusic • Kişisel Playlist Sistemi' })
                        .setTimestamp();

                    if (playlistInfo.thumbnail) embed.setThumbnail(playlistInfo.thumbnail);

                    return interaction.editReply({ content: null, embeds: [embed] });
                }
            }

            // Şarkı arama ve 5 seçenekli seçim
            await interaction.editReply({ content: `${EMOJIS.LOADING} **"${initialSong}"** aranıyor ve **"${newName}"** listesi oluşturuluyor...` });
            const results = await musicHandler.search(initialSong, 5);

            if (!results || results.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${initialSong}"** için şarkı bulunamadı! Lütfen geçerli bir şarkı adı veya link girin.` });
            }

            // Tek sonuç varsa doğrudan kaydet
            if (results.length === 1) {
                const t = results[0];
                db.prepare(
                    'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                ).run(userId, newName, t.title, t.author || 'Bilinmiyor', t.url, t.duration || 'Canlı', t.thumbnail || null, Date.now());

                const embed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setTitle('✨ Yeni Playlist Oluşturuldu!')
                    .setDescription(
                        `**"${newName}"** oynatma listeniz oluşturuldu ve ilk şarkı eklendi:\n\n` +
                        `${EMOJIS.MUSIC} **[${t.title}](${t.url})**\n` +
                        `${EMOJIS.USER} Sanatçı: \`${t.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} Süre: \`${t.duration}\`\n\n` +
                        `${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste liste_adi:${newName}\`\n` +
                        `${EMOJIS.PLAY} Çalmak için: \`/playlist cal liste_adi:${newName}\``
                    )
                    .setFooter({ text: 'NexusMusic • Kişisel Playlist Sistemi' })
                    .setTimestamp();

                if (t.thumbnail) embed.setThumbnail(t.thumbnail);

                return interaction.editReply({ content: null, embeds: [embed] });
            }

            // 2-5 Seçenek: Butonlarla seçim sun
            const numEmojis = [EMOJIS.NUM_1, EMOJIS.NUM_2, EMOJIS.NUM_3, EMOJIS.NUM_4, EMOJIS.NUM_5];
            let desc = `**"${newName}"** listesini oluşturmak ve ilk şarkıyı eklemek için aşağıdaki butonlardan birini seçin:\n\n` +
                       `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

            results.forEach((t: any, idx: any) => {
                const emoji = numEmojis[idx] || `\`${idx + 1}.\``;
                desc += `${emoji} **${t.title}**\n> ${EMOJIS.USER} Sanatçı: \`${t.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} Süre: \`${t.duration || 'Canlı'}\`\n\n`;
            });

            const searchEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ 
                    name: `NexusMusic  •  Yeni Playlist İçin İlk Şarkı Seçimi (${results.length} Seçenek)`, 
                    iconURL: interaction.client.user.displayAvatarURL() 
                })
                .setTitle(`✨ "${newName}" Listesi Oluşturuluyor`)
                .setDescription(desc.trim())
                .addFields({ name: `${EMOJIS.QUEUE} Oluşturulacak Liste`, value: `\`${newName}\``, inline: true })
                .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  Seçim için 60 saniyeniz var.` });

            if (results[0]?.thumbnail) searchEmbed.setThumbnail(results[0].thumbnail);

            const numberButtons = results.map((t: any, idx: any) => 
                new ButtonBuilder()
                    .setCustomId(`btn_create_pl_num_${idx}`)
                    .setLabel(`${idx + 1}`)
                    .setEmoji(numEmojis[idx])
                    .setStyle(ButtonStyle.Primary)
            );
            const buttonRow1 = new ActionRowBuilder<any>().addComponents(numberButtons);

            const cancelBtn = new ButtonBuilder()
                .setCustomId('btn_create_pl_cancel')
                .setLabel('İptal Et')
                .setEmoji(`${EMOJIS.ERROR}`)
                .setStyle(ButtonStyle.Danger);
            const buttonRow2 = new ActionRowBuilder<any>().addComponents(cancelBtn);

            const searchMsg = await interaction.editReply({
                content: null,
                embeds: [searchEmbed],
                components: [buttonRow1, buttonRow2]
            });

            let actionTaken = false;
            const collector = searchMsg.createMessageComponentCollector({
                time: 120000
            });

            collector.on('collect', async (bi: any) => {
                if (bi.user.id !== interaction.user.id) {
                    return bi.reply({ content: `${EMOJIS.ERROR} Bu seçimi sadece komutu kullanan kişi yapabilir!`, flags: MessageFlags.Ephemeral });
                }

                if (bi.customId === 'btn_create_pl_cancel') {
                    actionTaken = true;
                    collector.stop('cancel');
                    return await bi.update({ content: `${EMOJIS.ERROR} Playlist oluşturma işlemi iptal edildi.`, embeds: [], components: [] });
                }

                if (bi.customId.startsWith('btn_create_pl_num_')) {
                    actionTaken = true;
                    const idx = parseInt(bi.customId.replace('btn_create_pl_num_', ''));
                    const selected = results[idx];

                    if (!selected) {
                        return bi.reply({ content: `${EMOJIS.ERROR} Geçersiz şarkı seçimi!`, flags: MessageFlags.Ephemeral });
                    }

                    db.prepare(
                        'INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                    ).run(userId, newName, selected.title, selected.author || 'Bilinmiyor', selected.url || selected.title, selected.duration || 'Canlı', selected.thumbnail || null, Date.now());

                    const successEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setTitle('✨ Yeni Playlist Başarıyla Oluşturuldu!')
                        .setDescription(
                            `**"${newName}"** oynatma listeniz oluşturuldu ve ilk şarkı eklendi:\n\n` +
                            `${EMOJIS.MUSIC} **[${selected.title}](${selected.url})**\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${selected.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} **Süre:** \`${selected.duration || 'Canlı'}\`\n\n` +
                            `${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste liste_adi:${newName}\`\n` +
                            `${EMOJIS.PLAY} Çalmak için: \`/playlist cal liste_adi:${newName}\`\n` +
                            `➕ Şarkı eklemek için: \`/playlist ekle sarki:<şarkı> liste_adi:${newName}\``
                        )
                        .setFooter({ text: 'NexusMusic • Kişisel Playlist Sistemi' })
                        .setTimestamp();

                    if (selected.thumbnail) successEmbed.setThumbnail(selected.thumbnail);

                    collector.stop('created');
                    return await bi.update({ content: null, embeds: [successEmbed], components: [] });
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (!actionTaken && reason === 'time') {
                    interaction.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için playlist oluşturma iptal edildi.`, embeds: [], components: [] }).catch(() => {});
                }
            });

            return;
        }

        // ——————————————————————————————————————————————
        // 2. SUBCOMMAND: ADLANDIR (YENİDEN ADLANDIRMA)
        // ——————————————————————————————————————————————
        if (subcommand === 'adlandir') {
            const oldName = interaction.options.getString('eski_isim').trim();
            const newName = interaction.options.getString('yeni_isim').trim();

            if (!newName || newName.length < 1 || newName.length > 32) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Yeni playlist adı 1 ile 32 karakter arasında olmalıdır!` });
            }

            const existingOld = db.prepare('SELECT id FROM user_playlists WHERE user_id = ? AND playlist_name = ? LIMIT 1').get(userId, oldName);
            if (!existingOld) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${oldName}"** isimli bir oynatma listeniz bulunamadı!` });
            }

            const result = db.prepare('UPDATE user_playlists SET playlist_name = ? WHERE user_id = ? AND playlist_name = ?').run(newName, userId, oldName);

            const renameEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setTitle('✏️ Playlist Adı Güncellendi!')
                .setDescription(`**"${oldName}"** listenizin adı başarıyla **"${newName}"** olarak değiştirildi! (Toplam ${result.changes} şarkı güncellendi)\n\n${EMOJIS.QUEUE} Görmek için: \`/playlist liste liste_adi:${newName}\``)
                .setFooter({ text: 'NexusMusic • Kişisel Playlist Sistemi' })
                .setTimestamp();

            return interaction.editReply({ embeds: [renameEmbed] });
        }

        // ——————————————————————————————————————————————
        // 3. SUBCOMMAND: ÇAL (DOĞRUDAN OYNAT)
        // ——————————————————————————————————————————————
        if (subcommand === 'cal') {
            const voiceChannel = interaction.member?.voice?.channel;
            if (!voiceChannel) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!` });
            }

            const songs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, playlistName);

            if (!songs || songs.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${playlistName}"** isimli oynatma listenizde şarkı bulunamadı!\nŞarkı eklemek için \`/play\` komutundaki **"Playliste Ekle"** butonunu veya \`/playlist ekle\` komutunu kullanabilirsiniz.` });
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
                fromPlaylist: playlistName,
                isPlaylist: false
            }));

            await interaction.editReply({ content: `${EMOJIS.LOADING} **"${playlistName}"** listesi yükleniyor...` });

            const result = await musicHandler.playPlaylist(interaction.guild, voiceChannel, formattedTracks, interaction.channel, interaction.user, { playlistName });

            if (!result.success && result.reason === 'ALREADY_PLAYING') {
                const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                return interaction.editReply({ content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!` });
            }

            const stats = dbHandler.getPlaylistStats(userId, playlistName);

            const playEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: isShuffle ? '🔀 Karışık Playlist Başlatıldı' : '🎶 Kişisel Playlist Başlatıldı', iconURL: interaction.client.user.displayAvatarURL() })
                .setTitle(`✅ "${playlistName}" (${formattedTracks.length} Şarkı) Başlatıldı!`)
                .setDescription(
                    `${EMOJIS.PLAY} **İlk Oynatılan:** **${formattedTracks[0].title}**\n` +
                    `${EMOJIS.USER} **Sanatçı:** \`${formattedTracks[0].author}\`  ·  ${EMOJIS.TIME} **Süre:** \`${formattedTracks[0].duration}\`\n` +
                    (stats.totalMinutes > 0 ? `${EMOJIS.VOICE} **Dinlenme:** \`${stats.formattedTime}\`  ·  ${EMOJIS.PLAY} **Oynatılma:** \`${stats.playCount} kez\`\n\n` : '\n') +
                    `${EMOJIS.QUEUE} Toplam **${formattedTracks.length} adet şarkı** sıraya eklendi.`
                )
                .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  NexusMusic Studio ✨` })
                .setTimestamp();

            let customCover = null;
            try {
                const s = db.prepare('SELECT cover_url FROM user_playlist_settings WHERE user_id = ? AND playlist_name = ?').get(userId, playlistName);
                if (s && s.cover_url) customCover = s.cover_url;
            } catch (e: any) {}

            if (customCover) {
                playEmbed.setThumbnail(customCover);
            } else if (formattedTracks[0]?.thumbnail) {
                playEmbed.setThumbnail(formattedTracks[0].thumbnail);
            }

            return interaction.editReply({ content: null, embeds: [playEmbed] });
        }

        // ——————————————————————————————————————————————
        // 4. SUBCOMMAND: LİSTE
        // ——————————————————————————————————————————————
        if (subcommand === 'liste') {
            const inputLink = interaction.options.getString('link');

            // Eğer Spotify veya YouTube linki verilmişse
            if (inputLink && (inputLink.includes('http://') || inputLink.includes('https://'))) {
                await interaction.editReply({ content: `${EMOJIS.LOADING} **Spotify / Playlist linki inceleniyor...**` });
                const playlistInfo = await musicHandler.fetchPlaylistInfo(inputLink);

                if (!playlistInfo || !playlistInfo.tracks || playlistInfo.tracks.length === 0) {
                    return interaction.editReply({ content: `${EMOJIS.ERROR} Linkten playlist bilgisi çekilemedi! Geçerli bir Spotify veya YouTube playlist linki girdiğinizden emin olun.` });
                }

                return this.renderInteractivePlaylist(interaction, musicHandler, db, userId, playlistInfo.title, playlistInfo.tracks, playlistInfo.thumbnail, true);
            }

            // Kullanıcının kayıtlı tüm listelerini şarkı sayılarıyla birlikte çek
            const playlistStats = db.prepare(`
                SELECT playlist_name, COUNT(*) as song_count, MIN(thumbnail) as sample_thumb 
                FROM user_playlists 
                WHERE user_id = ? 
                GROUP BY playlist_name 
                ORDER BY playlist_name ASC
            `).all(userId);

            if (playlistStats.length === 0) {
                const emptyEmbed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setTitle('🎶 Henüz Bir Oynatma Listeniz Yok')
                    .setDescription(
                        `Henüz kaydedilmiş bir playlistiniz bulunmuyor.\n\n` +
                        `💡 **Nasıl Playlist Oluşturulur?**\n` +
                        `> 1. \`/playlist olustur isim:<liste adı>\` komutuyla özel isimli bir playlist açın.\n` +
                        `> 2. Veya \`/play\` komutunda şarkı çalarken **"Playliste Ekle"** butonuna basarak isim belirleyin.\n` +
                        `> 3. \`/playlist ekle sarki:<şarkı adı veya link>\` ile şarkı ekleyebilirsiniz.`
                    )
                    .setFooter({ text: 'NexusMusic • Kişisel Playlist' });

                return interaction.editReply({ embeds: [emptyEmbed] });
            }

            // Kullanıcı belirli bir liste adı BELİRTMEMİŞSE ve BİRDEN FAZLA playlisti varsa:
            // Tüm playlistleri sıralayan Genel Bakış Hub ekranını göster!
            if (!rawPlaylistName && playlistStats.length > 1) {
                return this.renderPlaylistOverview(interaction, musicHandler, db, userId, playlistStats);
            }

            // Tek bir playlist varsa veya belirli bir isim verilmişse:
            let targetPlaylistName = rawPlaylistName;
            if (!targetPlaylistName) {
                targetPlaylistName = playlistStats[0].playlist_name;
            }

            const songs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, targetPlaylistName);

            if (!songs || songs.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${targetPlaylistName}"** isimli oynatma listenizde henüz şarkı yok.` });
            }

            console.log(`[Çalma Listesi] 📋 ${interaction.user.username} "${targetPlaylistName}" listesini görüntüledi (${songs.length} şarkı).`);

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

            return this.renderInteractivePlaylist(interaction, musicHandler, db, userId, targetPlaylistName, formattedTracks, songs[0]?.thumbnail, false, playlistStats.map((p: any) => p.playlist_name));
        }

        // ——————————————————————————————————————————————
        // 5. SUBCOMMAND: EKLE
        // ——————————————————————————————————————————————
        if (subcommand === 'ekle') {
            const query = interaction.options.getString('sarki');

            // Eğer Spotify/YouTube Playlist linki eklenmek isteniyorsa
            if (query.includes('http://') || query.includes('https://')) {
                await interaction.editReply({ content: `${EMOJIS.LOADING} **Playlist linki inceleniyor...**` });
                const playlistInfo = await musicHandler.fetchPlaylistInfo(query);

                if (playlistInfo && playlistInfo.tracks && playlistInfo.tracks.length > 0) {
                    let count = 0;
                    for (const t of playlistInfo.tracks) {
                        db.prepare(`
                            INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        `).run(userId, playlistName, t.title, t.author || 'Bilinmiyor', t.query || t.title, t.duration || 'Canlı', t.thumbnail || null, Date.now());
                        count++;
                    }
                    return interaction.editReply({ content: `${EMOJIS.SUCCESS} **${playlistInfo.title}** içerisindeki **${count} şarkı** kişisel **"${playlistName}"** listenize kaydedildi!` });
                }
            }

            // Tekil şarkı araması ve ekleme -> 5 Seçenekli Buton Arama
            await interaction.editReply({ content: `${EMOJIS.LOADING} **"${query}"** aranıyor...` });
            const results = await musicHandler.search(query, 5);

            if (!results || results.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${query}"** için şarkı bulunamadı!` });
            }

            // Eğer sadece 1 sonuç varsa doğrudan ekle
            if (results.length === 1) {
                const track = results[0];
                db.prepare(`
                    INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `).run(userId, playlistName, track.title, track.author || 'Bilinmiyor', track.url || track.title, track.duration || 'Canlı', track.thumbnail || null, Date.now());

                const embed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setTitle('✅ Playlist\'e Şarkı Eklendi')
                    .setDescription(
                        `**[${track.title}](${track.url})**\n\n` +
                        `${EMOJIS.USER} Sanatçı: \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} Süre: \`${track.duration}\`\n` +
                        `${EMOJIS.QUEUE} Hedef Liste: **"${playlistName}"**\n\n` +
                        `${EMOJIS.PLAY} Dinlemek için: \`/playlist cal liste_adi:${playlistName}\``
                    );

                if (track.thumbnail) embed.setThumbnail(track.thumbnail);

                return interaction.editReply({ content: null, embeds: [embed] });
            }

            // 2-5 Sonuç varsa: Butonlarla seçim sun
            const numEmojis = [EMOJIS.NUM_1, EMOJIS.NUM_2, EMOJIS.NUM_3, EMOJIS.NUM_4, EMOJIS.NUM_5];

            let desc = `**"${playlistName}"** listenize eklemek istediğiniz şarkıyı aşağıdaki butonlara basarak seçin:\n\n` +
                       `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

            results.forEach((t: any, idx: any) => {
                const emoji = numEmojis[idx] || `\`${idx + 1}.\``;
                desc += `${emoji} **${t.title}**\n> ${EMOJIS.USER} Sanatçı: \`${t.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} Süre: \`${t.duration || 'Canlı'}\`\n\n`;
            });

            const searchEmbed = new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ 
                    name: `NexusMusic  •  Playlist İçin Şarkı Seçimi (${results.length} Seçenek)`, 
                    iconURL: interaction.client.user.displayAvatarURL() 
                })
                .setTitle(`🎶 "${query}" İçin Bulunan Sonuçlar`)
                .setDescription(desc.trim())
                .addFields({ name: `${EMOJIS.QUEUE} Hedef Liste`, value: `\`${playlistName}\``, inline: true })
                .setFooter({ text: `🎧 İsteyen: ${interaction.user.username}  •  Seçim için 60 saniyeniz var.` });

            if (results[0]?.thumbnail) searchEmbed.setThumbnail(results[0].thumbnail);

            // 1. Satır: Numara Butonları (1-5)
            const numberButtons = results.map((t: any, idx: any) => 
                new ButtonBuilder()
                    .setCustomId(`btn_add_pl_num_${idx}`)
                    .setLabel(`${idx + 1}`)
                    .setEmoji(numEmojis[idx])
                    .setStyle(ButtonStyle.Primary)
            );
            const buttonRow1 = new ActionRowBuilder<any>().addComponents(numberButtons);

            // 2. Satır: İptal Butonu
            const cancelBtn = new ButtonBuilder()
                .setCustomId('btn_add_pl_cancel')
                .setLabel('Aramayı İptal Et')
                .setEmoji(`${EMOJIS.ERROR}`)
                .setStyle(ButtonStyle.Danger);
            const buttonRow2 = new ActionRowBuilder<any>().addComponents(cancelBtn);

            const searchMsg = await interaction.editReply({
                content: null,
                embeds: [searchEmbed],
                components: [buttonRow1, buttonRow2]
            });

            let actionTaken = false;
            const collector = searchMsg.createMessageComponentCollector({
                time: 120000
            });

            collector.on('collect', async (bi: any) => {
                if (bi.user.id !== interaction.user.id) {
                    return bi.reply({ content: `${EMOJIS.ERROR} Bu seçimi sadece komutu kullanan kişi yapabilir!`, flags: MessageFlags.Ephemeral });
                }

                if (bi.customId === 'btn_add_pl_cancel') {
                    actionTaken = true;
                    collector.stop('cancel');
                    return await bi.update({ content: `${EMOJIS.ERROR} Şarkı ekleme işlemi iptal edildi.`, embeds: [], components: [] });
                }

                if (bi.customId.startsWith('btn_add_pl_num_')) {
                    actionTaken = true;
                    const idx = parseInt(bi.customId.replace('btn_add_pl_num_', ''));
                    const selected = results[idx];

                    if (!selected) {
                        return bi.reply({ content: `${EMOJIS.ERROR} Geçersiz şarkı seçimi!`, flags: MessageFlags.Ephemeral });
                    }

                    db.prepare(`
                        INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `).run(
                        userId, 
                        playlistName, 
                        selected.title, 
                        selected.author || 'Bilinmiyor', 
                        selected.url || selected.title, 
                        selected.duration || 'Canlı', 
                        selected.thumbnail || null, 
                        Date.now()
                    );

                    const successEmbed = new EmbedBuilder()
                        .setColor(0x1DB954)
                        .setTitle('✅ Playlist\'e Şarkı Eklendi!')
                        .setDescription(
                            `**[${selected.title}](${selected.url})**\n\n` +
                            `${EMOJIS.USER} **Sanatçı:** \`${selected.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} **Süre:** \`${selected.duration || 'Canlı'}\`\n` +
                            `${EMOJIS.QUEUE} **Hedef Liste:** **"${playlistName}"**\n\n` +
                            `${EMOJIS.PLAY} Dinlemek için: \`/playlist cal liste_adi:${playlistName}\`\n` +
                            `${EMOJIS.QUEUE} Listeyi görmek için: \`/playlist liste liste_adi:${playlistName}\``
                        )
                        .setFooter({ text: 'NexusMusic • Kişisel Playlist Sistemi' })
                        .setTimestamp();

                    if (selected.thumbnail) successEmbed.setThumbnail(selected.thumbnail);

                    collector.stop('added');
                    return await bi.update({ content: null, embeds: [successEmbed], components: [] });
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (!actionTaken && reason === 'time') {
                    interaction.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için şarkı ekleme iptal edildi.`, embeds: [], components: [] }).catch(() => {});
                }
            });
            return;
        }

        // ——————————————————————————————————————————————
        // 6. SUBCOMMAND: SİL
        // ——————————————————————————————————————————————
        if (subcommand === 'sil') {
            const sarkiNo = interaction.options.getInteger('sarki_no');
            const songs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, playlistName);

            if (!songs || songs.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${playlistName}"** isimli oynatma listeniz boş!` });
            }

            if (sarkiNo < 1 || sarkiNo > songs.length) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz şarkı numarası! Listenizde **1** ile **${songs.length}** arasında şarkı var.` });
            }

            const targetSong = songs[sarkiNo - 1];
            db.prepare(`DELETE FROM user_playlists WHERE id = ?`).run(targetSong.id);

            return interaction.editReply({ content: `${EMOJIS.TRASH} **"${targetSong.title}"** şarkısı **${playlistName}** listenizden silindi!` });
        }

        // ——————————————————————————————————————————————
        // 7. SUBCOMMAND: TEMİZLE
        // ——————————————————————————————————————————————
        if (subcommand === 'temizle') {
            const result = db.prepare(`DELETE FROM user_playlists WHERE user_id = ? AND playlist_name = ?`).run(userId, playlistName);

            if (result.changes === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} **"${playlistName}"** isimli oynatma listeniz zaten boş!` });
            }

            return interaction.editReply({ content: `${EMOJIS.TRASH} **"${playlistName}"** isimli oynatma listenizdeki tüm şarkılar temizlendi!` });
        }
    } catch (err: any) {
        console.error('❌ Playlist komut hatası:', err);
        const errMsg = `${EMOJIS.ERROR} Playlist işlemi sırasında bir hata oluştu: ${err.message}`;
        if (interaction.deferred || interaction.replied) {
            return interaction.editReply({ content: errMsg, embeds: [], components: [] }).catch(() => {});
        } else {
            return interaction.reply({ content: errMsg, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
    }
},

    // ——————————————————————————————————————————————
    // BİRDEN FAZLA PLAYLIST VARSA: GENEL BAKIŞ / SIRALAMA HUB EKRANI
    // ——————————————————————————————————————————————
    async renderPlaylistOverview(interaction: any, musicHandler: any, db: any, userId: any, playlistStats: any) {
        const totalTracks = playlistStats.reduce((sum: any, p: any) => sum + p.song_count, 0);

        const allStats = dbHandler.getAllUserPlaylistStats(userId);
        const statsMap = new Map();
        let grandTotalListenSec = 0;
        let grandTotalPlayCount = 0;
        for (const [, st] of allStats.entries()) {
            statsMap.set(st.playlist_name, st);
            grandTotalListenSec += (st.total_listen_seconds || 0);
            grandTotalPlayCount += (st.play_count || 0);
        }

        let bannerAttachment = null;
        try {
            bannerAttachment = await Promise.race([
                createPlaylistBannerAttachment('Oynatma Listeleriniz', totalTracks, playlistStats[0]?.sample_thumb, {
                    totalListenText: grandTotalListenSec > 0 ? `🎧 ${dbHandler.formatListenTime(grandTotalListenSec)} Dinlendi` : null,
                    playlists: playlistStats,
                    isOverview: true
                }),
                new Promise(resolve => setTimeout(() => resolve(null), 9000))
            ]);
        } catch (e: any) {
            console.error('Overview banner GIF hatası:', e.message);
        }

        const playlistLines = playlistStats.map((p: any, idx: any) => {
            const numEmoji = [EMOJIS.NUM_1, EMOJIS.NUM_2, EMOJIS.NUM_3, EMOJIS.NUM_4, EMOJIS.NUM_5, '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'][idx] || `\`${idx + 1}.\``;
            const st = statsMap.get(p.playlist_name);
            const listenText = st && st.total_listen_seconds > 0 ? `  ·  🎧 \`${dbHandler.formatListenTime(st.total_listen_seconds)}\`` : '';
            return `${numEmoji} **${p.playlist_name}**\n> 🎵 **${p.song_count} Şarkı**${listenText}\n> ▶️ \`/playlist cal liste_adi:${p.playlist_name}\``;
        });

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setAuthor({ name: 'NexusMusic  •  Kişisel Playlist Merkezi', iconURL: interaction.client.user.displayAvatarURL() })
            .setTitle(`📋 Kayıtlı Oynatma Listeleriniz (${playlistStats.length} Liste)`)
            .setDescription(
                `Hesabınıza kayıtlı tüm oynatma listeleri aşağıda sıralanmıştır.\n` +
                `Detayları görmek, şarkıları incelemek veya çalmak için listeden bir playlist seçebilirsiniz.\n\n` +
                `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
                playlistLines.join('\n\n')
            )
            .addFields(
                { name: '📚 Toplam Liste', value: `\`${playlistStats.length} Adet\``, inline: true },
                { name: `${EMOJIS.MUSIC} Toplam Şarkı`, value: `\`${totalTracks} Parça\``, inline: true },
                { name: `${EMOJIS.VOICE} Toplam Dinlenme`, value: `\`${dbHandler.formatListenTime(grandTotalListenSec)}\``, inline: true }
            )
            .setFooter({ text: 'Aşağıdaki açılır menüden açmak istediğiniz playlisti seçin.' })
            .setTimestamp();

        if (bannerAttachment) {
            embed.setImage('attachment://playlist_banner.gif');
        } else if (playlistStats[0]?.sample_thumb) {
            embed.setThumbnail(playlistStats[0].sample_thumb);
        }

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('pl_overview_select')
            .setPlaceholder('📋 Görüntülemek istediğiniz playlisti seçin...')
            .addOptions(
                playlistStats.slice(0, 25).map((p: any) => ({
                    label: p.playlist_name,
                    description: `${p.song_count} şarkı içeriyor`,
                    value: `open_${p.playlist_name}`,
                    emoji: p.playlist_name === 'Beğenilen Şarkılar' ? `${EMOJIS.HEART}` : `${EMOJIS.PLAYING}`
                }))
            );

        const selectRow = new ActionRowBuilder<any>().addComponents(selectMenu);

        const replyPayload: any = {
            content: null,
            embeds: [embed],
            components: [selectRow]
        };
        if (bannerAttachment) replyPayload.files = [bannerAttachment];

        const replyMessage = await interaction.editReply(replyPayload);

        // Kullanıcı listeden bir playlist seçtiğinde GIF'in beklemeden gelmesi için
        // tüm playlist banner'larını arka planda sessizce hazırla (cache'e yaz).
        setTimeout(() => {
            this.warmPlaylistBanners(userId, db, playlistStats).catch(() => {});
        }, 500);

        const collector = replyMessage.createMessageComponentCollector({ time: 120000 });
        let isRerendering = false;

        collector.on('collect', async (i: any) => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: `${EMOJIS.ERROR} Bu menüyü sadece komutu kullanan kişi kullanabilir!`, flags: MessageFlags.Ephemeral });
            }

            if (i.isStringSelectMenu() && i.customId === 'pl_overview_select') {
                // deferUpdate MUST be called immediately to prevent Discord 3s timeout
                await i.deferUpdate().catch(() => {});

                const targetName = i.values[0].replace('open_', '');
                const songs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, targetName);

                if (songs && songs.length > 0) {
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
                    isRerendering = true;
                    collector.stop();
                    // Aynı mesajı düzenle: seçilen playlistin kendi GIF'i ile
                    return this.renderInteractivePlaylist(interaction, musicHandler, db, userId, targetName, formattedTracks, songs[0]?.thumbnail, false, playlistStats.map((p: any) => p.playlist_name), i);
                } else {
                    // Playlist exists in stats but has no songs — show feedback
                    return i.editReply({
                        content: `${EMOJIS.ERROR} **"${targetName}"** listesinde henüz şarkı bulunamadı. Şarkı eklemek için \`/playlist ekle liste_adi:${targetName}\` kullanabilirsiniz.`,
                        embeds: [],
                        components: []
                    }).catch(() => {});
                }
            }
        });

        collector.on('end', () => {
            if (isRerendering) return;
            interaction.editReply({ components: [] }).catch(() => {});
        });
    },

    // ——————————————————————————————————————————————
    // SEÇİM ÖNCESİ BANNER ÖN HAZIRLIĞI (arka plan)
    // ——————————————————————————————————————————————
    async warmPlaylistBanners(userId: any, db: any, playlistStats: any) {
        const targets = (playlistStats || []).slice(0, 6);
        for (const p of targets) {
            try {
                const songs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, p.playlist_name);
                if (!songs || songs.length === 0) continue;

                const tracks = songs.map((s: any, idx: any) => ({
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

                let coverUrl = songs[0]?.thumbnail || null;
                try {
                    const coverRow = db.prepare('SELECT cover_url FROM user_playlist_settings WHERE user_id = ? AND playlist_name = ?').get(userId, p.playlist_name);
                    if (coverRow && coverRow.cover_url) coverUrl = coverRow.cover_url;
                } catch (e: any) {}

                let oldestCreatedAt = null;
                for (const t of tracks) {
                    if (t.created_at && (!oldestCreatedAt || t.created_at < oldestCreatedAt)) {
                        oldestCreatedAt = t.created_at;
                    }
                }

                const plStats = dbHandler.getPlaylistStats(userId, p.playlist_name);
                await createPlaylistBannerAttachment(p.playlist_name, tracks, coverUrl, {
                    createdAt: oldestCreatedAt,
                    totalListenText: plStats.totalMinutes > 0 ? `🎧 ${plStats.formattedTime} Dinlendi` : null,
                    isLikedSongs: p.playlist_name === 'Beğenilen Şarkılar'
                });

                // CPU'yu dondurmadan sıradaki banner'a geç
                await new Promise(resolve => setTimeout(resolve, 120));
            } catch (e: any) {
                // Ön hazırlık başarısız olursa asıl akış yine GIF'i üretir.
            }
        }
    },

    // ——————————————————————————————————————————————
    // İNTERAKTİF TEKİL PLAYLIST EMBED & SEÇİM MENÜSÜ RENDERER
    // ——————————————————————————————————————————————
    async renderInteractivePlaylist(interaction: any, musicHandler: any, db: any, userId: any, title: any, tracks: any, thumbnail: any, isExternalSpotify: any, allPlaylists = [], editTarget = null) {
        // Menüden geçiş yapıldığında component interaction'ı hedef alınır;
        // böylece aynı mesaj güncellenir ve eski banner ekranda kalmaz.
        const editor = editTarget || interaction;
        const plStats = !isExternalSpotify ? dbHandler.getPlaylistStats(userId, title) : { totalMinutes: 0, formattedTime: '0 dk', playCount: 0, lastListenedAt: null };

        // Playlist Banner GIF oluştur (Tüm şarkıların klip kapaklarıyla birlikte) — 2.5s zaman aşımı korumalı
        let bannerAttachment = null;
        try {
            let oldestCreatedAt = null;
            if (Array.isArray(tracks)) {
                for (const t of tracks) {
                    if (t.created_at && (!oldestCreatedAt || t.created_at < oldestCreatedAt)) {
                        oldestCreatedAt = t.created_at;
                    }
                }
            }

            // Website'den yüklenen özel kapak varsa GIF'te onu kullan
            let gifCover = thumbnail;
            if (!isExternalSpotify) {
                try {
                    const coverRow = db.prepare('SELECT cover_url FROM user_playlist_settings WHERE user_id = ? AND playlist_name = ?').get(userId, title);
                    if (coverRow && coverRow.cover_url) gifCover = coverRow.cover_url;
                } catch (e: any) {}
            }

            const extraInfo = {
                createdAt: oldestCreatedAt,
                totalListenText: plStats.totalMinutes > 0 ? `🎧 ${plStats.formattedTime} Dinlendi` : null,
                isLikedSongs: title === 'Beğenilen Şarkılar'
            };
            bannerAttachment = await Promise.race([
                createPlaylistBannerAttachment(title, tracks, gifCover, extraInfo),
                new Promise(resolve => setTimeout(() => resolve(null), 9000))
            ]);
        } catch (e: any) {
            console.error('Playlist banner GIF oluşturma hatası:', e.message);
        }

        const statLines = [];
        statLines.push(`> ${EMOJIS.MUSIC} Toplam **${tracks.length} adet şarkı** kayıtlı.`);
        if (plStats.totalMinutes > 0) {
            statLines.push(`> ${EMOJIS.VOICE} **Dinlenme Süresi:** **${plStats.formattedTime}**`);
        }
        if (plStats.playCount > 0) {
            statLines.push(`> ${EMOJIS.PLAY} **Oynatılma Sayısı:** **${plStats.playCount} kez**`);
        }
        if (plStats.lastListenedAt) {
            statLines.push(`> ${EMOJIS.TIME} **Son Dinlenme:** <t:${Math.floor(plStats.lastListenedAt / 1000)}:R>`);
        }

        const embed = new EmbedBuilder()
            .setColor(title === 'Beğenilen Şarkılar' ? 0x1DB954 : 0x1DB954)
            .setAuthor({ name: 'NexusMusic  •  Kişisel Playlist Merkezi', iconURL: interaction.client.user.displayAvatarURL() })
            .setTitle(title === 'Beğenilen Şarkılar' ? `💚 Oynatma Listesi: ${title}` : `🎶 Oynatma Listesi: ${title}`)
            .setDescription(
                statLines.join('\n') +
                `\n\nŞarkıları dinlemek veya yönetmek için aşağıdaki butonları ve seçim menüsünü kullanabilirsiniz.`
            )
            .setFooter({ text: 'Aşağıdaki menüden tek bir şarkı seçebilir veya butonlarla playlisti hemen başlatabilirsiniz.' })
            .setTimestamp();

        let finalThumbnail = thumbnail;
        if (!isExternalSpotify) {
            try {
                const s = db.prepare('SELECT cover_url FROM user_playlist_settings WHERE user_id = ? AND playlist_name = ?').get(userId, title);
                if (s && s.cover_url) finalThumbnail = s.cover_url;
            } catch (e: any) {}
        }

        if (bannerAttachment) {
            embed.setImage('attachment://playlist_banner.gif');
        } else if (finalThumbnail) {
            embed.setThumbnail(finalThumbnail);
        }

        const components = [];

        // Eğer birden fazla playlist varsa: Playlist Değiştirme Menüsü
        if (!isExternalSpotify && allPlaylists && allPlaylists.length > 1) {
            const playlistSelect = new StringSelectMenuBuilder()
                .setCustomId('pl_switch_playlist')
                .setPlaceholder(`📋 Farklı bir listeye geç (Şu an: ${title})...`)
                .addOptions(
                    allPlaylists.slice(0, 25).map(p => ({
                        label: p,
                        description: `"${p}" listesini görüntüle`,
                        value: `switch_${p}`,
                        emoji: p === title ? `${EMOJIS.PLAY}` : `${EMOJIS.QUEUE}`
                    }))
                );
            components.push(new ActionRowBuilder<any>().addComponents(playlistSelect));
        }

        // Şarkı Seçim Menüsü
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('pl_select_song')
            .setPlaceholder('🎵 Dinlemek istediğiniz tek bir şarkıyı seçin...')
            .addOptions(
                tracks.slice(0, 25).map((s: any, i: any) => ({
                    label: `${i + 1}. ${s.title.substring(0, 90)}`,
                    description: `${(s.author || 'Bilinmiyor').substring(0, 45)} • ${s.duration}`,
                    value: `track_${i}`,
                    emoji: `${EMOJIS.PLAYING}`
                }))
            );
        components.push(new ActionRowBuilder<any>().addComponents(selectMenu));

        // Buton Satırı
        const buttonComponents = [
            new ButtonBuilder().setCustomId('pl_btn_play_all').setLabel('Tümünü Çal').setEmoji('▶️').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('pl_btn_shuffle').setLabel('Karışık Çal').setEmoji('🔀').setStyle(ButtonStyle.Primary)
        ];

        if (!isExternalSpotify) {
            // "Şarkı Çıkar", "Playlistin İsmini Değiştir" ve "Playlisti Sil" Butonları
            buttonComponents.push(
                new ButtonBuilder().setCustomId('pl_btn_remove_song').setLabel('Şarkı Çıkar').setEmoji('➖').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('pl_btn_rename').setLabel('İsmi Değiştir').setEmoji('✏️').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('pl_btn_delete_playlist').setLabel('Playlisti Sil').setEmoji('🗑️').setStyle(ButtonStyle.Danger)
            );
        } else {
            buttonComponents.push(
                new ButtonBuilder().setCustomId('pl_btn_save').setLabel('Kaydet').setEmoji('💾').setStyle(ButtonStyle.Secondary)
            );
        }

        const buttonRow = new ActionRowBuilder<any>().addComponents(buttonComponents);
        components.push(buttonRow);

        const replyPayload: any = {
            content: null,
            embeds: [embed],
            components
        };
        if (bannerAttachment) replyPayload.files = [bannerAttachment];

        const replyMessage = await editor.editReply(replyPayload);

        const collector = replyMessage.createMessageComponentCollector({ time: 120000 });
        let isRerendering = false;

        collector.on('collect', async (i: any) => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: `${EMOJIS.ERROR} Bu menüyü sadece komutu kullanan kişi kullanabilir!`, flags: MessageFlags.Ephemeral });
            }

            const voiceChannel = i.member?.voice?.channel;

            // 0. FARKLI LİSTEYE GEÇİŞ
            if (i.isStringSelectMenu() && i.customId === 'pl_switch_playlist') {
                // deferUpdate Discord 3 saniye zaman aşımını (timeout) önlemek için anında çağrılmalıdır
                await i.deferUpdate().catch(() => {});

                const targetName = i.values[0].replace('switch_', '');
                const songs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, targetName);
                if (songs && songs.length > 0) {
                    const newFormattedTracks = songs.map((s: any, idx: any) => ({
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
                    isRerendering = true;
                    collector.stop();
                    return this.renderInteractivePlaylist(interaction, musicHandler, db, userId, targetName, newFormattedTracks, songs[0]?.thumbnail, false, allPlaylists, i);
                } else {
                    return i.followUp({ content: `${EMOJIS.ERROR} **"${targetName}"** listesinde şarkı bulunamadı.`, flags: MessageFlags.Ephemeral });
                }
            }

            // 1. PLAYLİSTİN İSMİNİ DEĞİŞTİR (MODAL İLE ANINDA GÜNCELLEME)
            if (i.isButton() && i.customId === 'pl_btn_rename') {
                const modalId = `modal_rename_pl_${Date.now()}`;
                const modal = new ModalBuilder()
                    .setCustomId(modalId)
                    .setTitle('✏️ Playlist İsmini Değiştir');

                const nameInput = new TextInputBuilder()
                    .setCustomId('txt_new_pl_name')
                    .setLabel('Yeni Playlist Adı')
                    .setValue(title)
                    .setStyle(TextInputStyle.Short)
                    .setMinLength(1)
                    .setMaxLength(32)
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder<any>().addComponents(nameInput));

                await i.showModal(modal);

                const submitted = await i.awaitModalSubmit({
                    filter: (mi: any) => mi.customId === modalId && mi.user.id === interaction.user.id,
                    time: 60000
                }).catch(() => null);

                if (!submitted) return;

                const newPlaylistName = submitted.fields.getTextInputValue('txt_new_pl_name').trim();
                if (!newPlaylistName || newPlaylistName === title) {
                    return submitted.reply({ content: newPlaylistName === title ? `${EMOJIS.WARN} Playlist adı zaten aynı!` : `${EMOJIS.ERROR} Geçersiz playlist adı!`, flags: MessageFlags.Ephemeral });
                }

                // Kullanıcının bu isimde başka listesi var mı kontrol et
                const existing = db.prepare('SELECT id FROM user_playlists WHERE user_id = ? AND playlist_name = ? LIMIT 1').get(userId, newPlaylistName);
                if (existing) {
                    return submitted.reply({ content: `${EMOJIS.WARN} **"${newPlaylistName}"** isimli bir oynatma listeniz zaten var!`, flags: MessageFlags.Ephemeral });
                }

                // Veritabanında güncelle
                db.prepare('UPDATE user_playlists SET playlist_name = ? WHERE user_id = ? AND playlist_name = ?').run(newPlaylistName, userId, title);

                await submitted.reply({ content: `${EMOJIS.SUCCESS} Playlist adı başarıyla **"${newPlaylistName}"** olarak güncellendi!`, flags: MessageFlags.Ephemeral });

                // Güncellenmiş listeleri çek ve sayfayı yenile
                const updatedDistinct = db.prepare(`SELECT DISTINCT playlist_name FROM user_playlists WHERE user_id = ? ORDER BY playlist_name ASC`).all(userId);
                const updatedSongs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, newPlaylistName);
                const newFormattedTracks = updatedSongs.map((s: any, idx: any) => ({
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

                isRerendering = true;
                collector.stop();
                return this.renderInteractivePlaylist(interaction, musicHandler, db, userId, newPlaylistName, newFormattedTracks, updatedSongs[0]?.thumbnail, false, updatedDistinct.map((p: any) => p.playlist_name));
            }

            // 2. ŞARKI ÇIKAR BUTONU (Açılır menü ile şarkı seçimi)
            if (i.isButton() && i.customId === 'pl_btn_remove_song') {
                if (tracks.length === 0) {
                    return i.reply({ content: `${EMOJIS.ERROR} Bu listede çıkarılacak şarkı bulunmuyor!`, flags: MessageFlags.Ephemeral });
                }

                const removeEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setAuthor({ name: 'NexusMusic  •  Playlistten Şarkı Çıkarma', iconURL: interaction.client.user.displayAvatarURL() })
                    .setTitle(`🗑️ "${title}" Listesinden Şarkı Çıkar`)
                    .setDescription(
                        `> Listeden silmek istediğiniz şarkıyı aşağıdaki açılır menüden seçin.\n` +
                        `> Seçtiğiniz şarkı **"${title}"** listenizden hemen kaldırılacaktır.\n\n` +
                        `*(İşlemi iptal etmek için aşağıdaki "İptal / Geri Dön" butonuna basabilirsiniz.)*`
                    )
                    .setFooter({ text: `Kayıtlı Şarkı Sayısı: ${tracks.length}` })
                    .setTimestamp();

                const removeSelectMenu = new StringSelectMenuBuilder()
                    .setCustomId('pl_select_remove_track')
                    .setPlaceholder('🗑️ Çıkarmak istediğiniz şarkıyı seçin...')
                    .addOptions(
                        tracks.slice(0, 25).map((s: any, idx: any) => ({
                            label: `${idx + 1}. ${s.title.substring(0, 90)}`,
                            description: `${(s.author || 'Bilinmiyor').substring(0, 45)} • ${s.duration}`,
                            value: `rm_${s.id || idx}`,
                            emoji: `${EMOJIS.TRASH}`
                        }))
                    );

                const cancelBtn = new ButtonBuilder()
                    .setCustomId('pl_btn_cancel_remove')
                    .setLabel('İptal / Geri Dön')
                    .setEmoji(`${EMOJIS.ERROR}`)
                    .setStyle(ButtonStyle.Secondary);

                const row1 = new ActionRowBuilder<any>().addComponents(removeSelectMenu);
                const row2 = new ActionRowBuilder<any>().addComponents(cancelBtn);

                return await i.update({ embeds: [removeEmbed], components: [row1, row2], files: [] });
            }

            // Şarkı Çıkarma Menüsünden Şarkı Seçildi
            if (i.isStringSelectMenu() && i.customId === 'pl_select_remove_track') {
                const val = i.values[0].replace('rm_', '');
                const trackId = parseInt(val);

                let deletedSongTitle = 'Seçilen Şarkı';
                if (!isNaN(trackId) && trackId > 0) {
                    const song = db.prepare('SELECT title FROM user_playlists WHERE id = ? AND user_id = ?').get(trackId, userId);
                    if (song?.title) deletedSongTitle = song.title;
                    db.prepare('DELETE FROM user_playlists WHERE id = ? AND user_id = ?').run(trackId, userId);
                } else {
                    const idx = parseInt(val);
                    if (!isNaN(idx) && tracks[idx]) {
                        deletedSongTitle = tracks[idx].title;
                        db.prepare('DELETE FROM user_playlists WHERE user_id = ? AND playlist_name = ? AND title = ? LIMIT 1').run(userId, title, tracks[idx].title);
                    }
                }

                const remainingSongs = db.prepare(`SELECT * FROM user_playlists WHERE user_id = ? AND playlist_name = ? ORDER BY id ASC`).all(userId, title);

                if (!remainingSongs || remainingSongs.length === 0) {
                    const emptyEmbed = new EmbedBuilder()
                        .setColor(0xED4245)
                        .setTitle('🗑️ Şarkı Silindi')
                        .setDescription(`**"${deletedSongTitle}"** listenizden silindi.\n\n**"${title}"** isimli listenizde artık şarkı bulunmuyor. Yeni şarkı eklemek için \`/playlist ekle\` veya \`/play\` komutunu kullanabilirsiniz.`)
                        .setFooter({ text: 'NexusMusic • Kişisel Playlist' });

                    collector.stop();
                    return await i.update({ content: null, embeds: [emptyEmbed], components: [], files: [] });
                }

                const newFormattedTracks = remainingSongs.map((s: any, idx: any) => ({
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

                await i.deferUpdate().catch(() => {});
                isRerendering = true;
                collector.stop();
                return this.renderInteractivePlaylist(interaction, musicHandler, db, userId, title, newFormattedTracks, remainingSongs[0]?.thumbnail, false, allPlaylists, i);
            }

            // Şarkı Çıkarma İptal Edildi
            if (i.isButton() && i.customId === 'pl_btn_cancel_remove') {
                await i.deferUpdate().catch(() => {});
                isRerendering = true;
                collector.stop();
                return this.renderInteractivePlaylist(interaction, musicHandler, db, userId, title, tracks, thumbnail, isExternalSpotify, allPlaylists, i);
            }

            // 3. TEKİL ŞARKI SEÇİMİ
            if (i.isStringSelectMenu() && i.customId === 'pl_select_song') {
                if (!voiceChannel) {
                    return i.reply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });
                }

                const index = parseInt(i.values[0].replace('track_', ''));
                const selected = tracks[index];

                if (!selected) return i.reply({ content: `${EMOJIS.ERROR} Şarkı bulunamadı!`, flags: MessageFlags.Ephemeral });

                await i.deferUpdate();

                const track = {
                    title: selected.title,
                    author: selected.author,
                    url: selected.url,
                    query: selected.query || `${selected.title} ${selected.author}`,
                    duration: selected.duration,
                    thumbnail: selected.thumbnail,
                    source: isExternalSpotify ? 'spotify' : 'youtube',
                    fromPlaylist: title,
                    isPlaylist: false
                };

                await musicHandler.play(i.guild, voiceChannel, track, i.channel, i.user);
                await interaction.followUp({ content: `${EMOJIS.SUCCESS} **"${track.title}"** sıraya eklendi ve çalınıyor!`, flags: MessageFlags.Ephemeral });
            }

            // 4. TÜMÜNÜ ÇAL
            if (i.isButton() && i.customId === 'pl_btn_play_all') {
                if (!voiceChannel) {
                    return i.reply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });
                }

                await i.deferUpdate();

                const formattedTracks = tracks.map((t: any) => ({
                    title: t.title,
                    author: t.author,
                    url: t.url,
                    query: t.query || `${t.title} ${t.author}`,
                    duration: t.duration,
                    thumbnail: t.thumbnail,
                    source: isExternalSpotify ? 'spotify' : 'youtube',
                    fromPlaylist: title,
                    isPlaylist: false
                }));

                const result = await musicHandler.playPlaylist(i.guild, voiceChannel, formattedTracks, i.channel, i.user, { playlistName: isExternalSpotify ? null : title });

                if (!result.success && result.reason === 'ALREADY_PLAYING') {
                    const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                    return interaction.followUp({ content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!`, flags: MessageFlags.Ephemeral });
                }

                const summaryEmbed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setAuthor({ name: '🎶 Playlist Başlatıldı', iconURL: i.client.user.displayAvatarURL() })
                    .setTitle(`✅ "${title}" Playlisti Başlatıldı!`)
                    .setDescription(
                        `**${tracks.length} adet şarkı** başarıyla sıraya eklendi.\n\n` +
                        `${EMOJIS.PLAY} **Şu An Çalan:** **${tracks[0].title}**\n` +
                        `${EMOJIS.USER} **Sanatçı:** \`${tracks[0].author || 'Bilinmiyor'}\` | ${EMOJIS.TIME} **Süre:** \`${tracks[0].duration || 'Canlı'}\``
                    )
                    .setFooter({ text: `🎧 İsteyen: ${i.user.username} | Toplam ${tracks.length} Şarkı` })
                    .setTimestamp();

                if (tracks[0]?.thumbnail || thumbnail) {
                    summaryEmbed.setThumbnail(tracks[0]?.thumbnail || thumbnail);
                }

                await interaction.followUp({ embeds: [summaryEmbed], flags: MessageFlags.Ephemeral });
            }

            // 5. KARIŞIK ÇAL
            if (i.isButton() && i.customId === 'pl_btn_shuffle') {
                if (!voiceChannel) {
                    return i.reply({ content: `${EMOJIS.ERROR} Şarkı çalabilmem için önce bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });
                }

                await i.deferUpdate();

                const shuffled = [...tracks].sort(() => Math.random() - 0.5);

                const formattedTracks = shuffled.map(t => ({
                    title: t.title,
                    author: t.author,
                    url: t.url,
                    query: t.query || `${t.title} ${t.author}`,
                    duration: t.duration,
                    thumbnail: t.thumbnail,
                    source: isExternalSpotify ? 'spotify' : 'youtube',
                    fromPlaylist: title,
                    isPlaylist: false
                }));

                const result = await musicHandler.playPlaylist(i.guild, voiceChannel, formattedTracks, i.channel, i.user, { playlistName: isExternalSpotify ? null : title });

                if (!result.success && result.reason === 'ALREADY_PLAYING') {
                    const ownerName = result.owner?.username ? `**${result.owner.username}**` : 'başka biri';
                    return interaction.followUp({ content: `${EMOJIS.ERROR} Şu anda zaten ${ownerName} tarafından bir playlist/müzik oynatılıyor!`, flags: MessageFlags.Ephemeral });
                }

                const shuffleSummaryEmbed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setAuthor({ name: '🔀 Karışık Playlist Başlatıldı', iconURL: i.client.user.displayAvatarURL() })
                    .setTitle(`🔀 "${title}" Karıştırıldı ve Başlatıldı!`)
                    .setDescription(
                        `**${shuffled.length} adet şarkı** karıştırılarak sıraya eklendi.\n\n` +
                        `${EMOJIS.PLAY} **İlk Oynatılan:** **${shuffled[0].title}**\n` +
                        `${EMOJIS.USER} **Sanatçı:** \`${shuffled[0].author || 'Bilinmiyor'}\` | ${EMOJIS.TIME} **Süre:** \`${shuffled[0].duration || 'Canlı'}\``
                    )
                    .setFooter({ text: `🎧 İsteyen: ${i.user.username} | Toplam ${shuffled.length} Şarkı` })
                    .setTimestamp();

                if (shuffled[0]?.thumbnail || thumbnail) {
                    shuffleSummaryEmbed.setThumbnail(shuffled[0]?.thumbnail || thumbnail);
                }

                await interaction.followUp({ embeds: [shuffleSummaryEmbed], flags: MessageFlags.Ephemeral });
            }

            // 6. KAYDET BUTONU (Spotify Listesi İçin)
            if (i.isButton() && i.customId === 'pl_btn_save') {
                await i.deferUpdate();
                try {
                    let count = 0;
                    for (const t of tracks) {
                        db.prepare(`
                            INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        `).run(userId, 'Favoriler', t.title, t.author || 'Bilinmiyor', t.query || t.title, t.duration || 'Canlı', t.thumbnail || null, Date.now());
                        count++;
                    }
                    await interaction.followUp({ content: `${EMOJIS.SAVE} Spotify playlistindeki **${count} şarkı** kişisel **"Favoriler"** listenize kaydedildi!`, flags: MessageFlags.Ephemeral });
                } catch (e: any) {
                    console.error('Save error:', e);
                    await interaction.followUp({ content: `${EMOJIS.ERROR} Şarkılar kaydedilirken hata oluştu!`, flags: MessageFlags.Ephemeral });
                }
            }

            // 7. PLAYLİSTİ SİL BUTONU
            if (i.isButton() && i.customId === 'pl_btn_delete_playlist') {
                db.prepare(`DELETE FROM user_playlists WHERE user_id = ? AND playlist_name = ?`).run(userId, title);

                const remaining = db.prepare(`
                    SELECT playlist_name, COUNT(*) as song_count, MIN(thumbnail) as sample_thumb 
                    FROM user_playlists 
                    WHERE user_id = ? 
                    GROUP BY playlist_name 
                    ORDER BY playlist_name ASC
                `).all(userId);

                if (remaining.length === 0) {
                    const emptyEmbed = new EmbedBuilder()
                        .setColor(0xED4245)
                        .setTitle('🗑️ Playlist Başarıyla Silindi')
                        .setDescription(`**"${title}"** isimli oynatma listeniz ve içerisindeki tüm şarkılar silindi.\n\nKayıtlı başka bir playlistiniz bulunmuyor. Yeni bir liste açmak için \`/playlist olustur\` komutunu kullanabilirsiniz.`)
                        .setFooter({ text: 'NexusMusic • Kişisel Playlist' });

                    isRerendering = true;
                    collector.stop();
                    return await i.update({ content: null, embeds: [emptyEmbed], components: [], files: [] });
                } else {
                    isRerendering = true;
                    collector.stop();
                    await i.reply({ content: `${EMOJIS.TRASH} **"${title}"** isimli playlist başarıyla silindi!`, flags: MessageFlags.Ephemeral });
                    return this.renderPlaylistOverview(interaction, musicHandler, db, userId, remaining);
                }
            }
        });

        collector.on('end', () => {
            if (isRerendering) return;
            editor.editReply({ components: [] }).catch(() => {});
        });
    }
};
