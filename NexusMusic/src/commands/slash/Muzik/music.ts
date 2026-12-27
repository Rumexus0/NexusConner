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

function getCategoryEmbed(category: any, client: any, guildName: any) {
    const avatarURL = client.user.displayAvatarURL({ size: 128 });

    switch (category) {
        case 'search':
            return new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Akıllı Arama Sistemi', iconURL: avatarURL })
                .setTitle('🎛️ 5-Seçenekli Akıllı Şarkı Arama')
                .setDescription(
                    `Şarkı ismiyle arama yaptığınızda bot size en uygun 5 sonucu sıralar ve butonlarla seçim sunar.\n\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `> 1️⃣ \`/play sarki:<isim>\` komutunu yazın.\n` +
                    `> 2️⃣ Çıkan **5 sonuç butonundan** (\`[ 1️⃣ ]\` - \`[ 5️⃣ ]\`) dinlemek istediğinize tıklayın.\n` +
                    `> 3️⃣ Şarkı doğrudan ses kanalında başlar ve kontroller açılır.\n\n` +
                    `⚡ **Doğrudan Çalma:** YouTube veya Spotify linki yapıştırırsanız arama yapmadan anında başlatır.`
                )
                .setFooter({ text: 'NexusMusic Studio  •  Aşağıdaki menüden diğer sistemleri inceleyin.' });

        case 'playlist':
            return new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Kişisel Playlist Sistemi', iconURL: avatarURL })
                .setTitle('💾 Kişisel Playlist & İsimlendirme')
                .setDescription(
                    `Kendi müzik listelerinizi oluşturun, adlandırın ve tek tıkla ses kanalında çalın.\n\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `> ${EMOJIS.SPARKLE} **Özel İsim Verme:** \`/playlist olustur isim:<liste_adi>\` veya şarkı çalarken **"Playliste Ekle"** butonundaki **"Özel İsimli Playlist Oluştur"** seçeneğiyle listenize dilediğiniz ismi verin.\n` +
                    `> ✏️ **İsim Değiştirme:** Listeyi açtığınızda **[ ✏️ İsmi Değiştir ]** butonuna tıklayarak adını güncelleyin.\n` +
                    `> ${EMOJIS.QUEUE} **Çoklu Sıralama:** \`/playlist liste\` ile tüm listeleriniz şarkı sayılarıyla listelenir.\n` +
                    `> ${EMOJIS.PLAY} **Kolay Çalma:** \`/playlist cal liste_adi:<ad> [karisik:True]\``
                )
                .setFooter({ text: 'NexusMusic Studio  •  Aşağıdaki menüden diğer sistemleri inceleyin.' });

        case 'lyrics':
            return new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Karaoke Sistemi', iconURL: avatarURL })
                .setTitle('🎤 Canlı Senkronize Şarkı Sözleri')
                .setDescription(
                    `Spotify standardında, şarkıyla eşzamanlı akan milisaniyelik canlı söz motoru.\n\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `> ${EMOJIS.LYRICS} \`/lyrics\` komutu veya çalma ekranındaki **"${EMOJIS.LYRICS} Şarkı Sözleri"** butonuna basın.\n` +
                    `> 🎬 Şarkı kapağının renk temasına özel **hareketli visualizer GIF banner** üretilir.\n` +
                    `> ${EMOJIS.TIME} Aktif satır vurgulanır ve Spotify canlı ilerleme çubuğuyla senkron akar.\n` +
                    `> 🔍 Genius, LRCLIB, Musixmatch ve lyrics.ovh ile 4-katmanlı çapraz doğrulama.`
                )
                .setFooter({ text: 'NexusMusic Studio  •  Aşağıdaki menüden diğer sistemleri inceleyin.' });

        case 'spotify':
            return new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Spotify Entegrasyonu', iconURL: avatarURL })
                .setTitle('🟢 Herkese Açık Spotify Entegrasyonu')
                .setDescription(
                    `Herkese açık Spotify çalma listelerini veya albümlerini tek komutla içe aktarın.\n\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `> 🔗 \`/spotify link:<spotify_url>\` komutunu kullanın.\n` +
                    `> ${EMOJIS.PLAY} **[ Tümünü Çal ]** veya **[ ${EMOJIS.SHUFFLE} Karışık Çal ]** butonlarıyla sıraya aktarın.\n` +
                    `> ${EMOJIS.MUSIC} Açılır listeden istediğiniz tek bir şarkıyı seçip anında başlatabilirsiniz.`
                )
                .setFooter({ text: 'NexusMusic Studio  •  Aşağıdaki menüden diğer sistemleri inceleyin.' });

        case 'begenilenler':
            return new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Beğenilen Şarkılar', iconURL: avatarURL })
                .setTitle('💚 Spotify Tarzı Beğenilen Şarkılar & Dinlenme İstatistikleri')
                .setDescription(
                    `Beğendiğiniz tüm şarkıları tek tıkla saklayın, dinlenme sürenizi takip edin ve ses kanalında çalın.\n\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `> ${EMOJIS.HEART} **Tek Tıkla Beğen:** Şarkı çalarken kontrol butonlarındaki **"${EMOJIS.HEART} Beğen"** butonuna basarak anında listenize ekleyin.\n` +
                    `> ${EMOJIS.QUEUE} **Koleksiyonu İncele:** \`/begenilenler liste\` ile beğendiğiniz tüm şarkıları ve toplam dinlenme sürenizi görün.\n` +
                    `> ${EMOJIS.PLAY} **Tek Tıkla Çal:** \`/begenilenler cal [karisik:True]\` ile listenizi anında başlatın.\n` +
                    `> ${EMOJIS.VOICE} **Dinlenme Takibi:** Hangi playlisti kaç saat/dakika dinlediğinizi \`/playlist liste\` ve \`/begenilenler liste\` üzerinde görün.`
                )
                .setFooter({ text: 'NexusMusic Studio  •  Aşağıdaki menüden diğer sistemleri inceleyin.' });

        case 'commands':
            return new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic  •  Komut Listesi', iconURL: avatarURL })
                .setTitle('📋 Tüm Müzik Komutları')
                .setDescription(
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `**${EMOJIS.VOICE} Oynatma:**\n` +
                    `> \`/play\` · \`/spotify\` · \`/nowplaying\` · \`/pause\` · \`/resume\` · \`/skip\` · \`/stop\`\n\n` +
                    `**${EMOJIS.HEART} Beğenilenler:**\n` +
                    `> \`/begenilenler liste\` · \`/begenilenler cal\` · \`/begenilenler ekle\` · \`/begenilenler cikar\` · \`/begenilenler temizle\`\n\n` +
                    `**${EMOJIS.SAVE} Playlist:**\n` +
                    `> \`/playlist liste\` · \`/playlist cal\` · \`/playlist olustur\` · \`/playlist adlandir\` · \`/playlist ekle\` · \`/playlist sil\` · \`/playlist temizle\`\n\n` +
                    `**${EMOJIS.PLAYING} Sıra & Araçlar:**\n` +
                    `> \`/lyrics\` · \`/queue\` · \`/shuffle\` · \`/loop\` · \`/clear\` · \`/remove\`\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━`
                )
                .setFooter({ text: 'NexusMusic Studio  •  Prefix: n+  •  Slash (/) Komutları Aktif' });

        case 'overview':
        default:
            return new EmbedBuilder()
                .setColor(0x1DB954)
                .setAuthor({ name: 'NexusMusic Studio  •  Sistem Rehberi', iconURL: avatarURL })
                .setTitle('🎵 Yeni Nesil Gelişmiş Müzik Deneyimi')
                .setDescription(
                    `NexusMusic; 320kbps stüdyo kalitesinde ses akışı, akıllı arama, kişisel playlist ve Spotify tarzı beğenilenler sistemiyle donatılmıştır.\n\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `📌 **Öne Çıkan Sistemler:**\n` +
                    `> 🎛️ **5'li Şarkı Arama:** Sanatçı / Şarkı ayrımıyla doğru parçayı tek tıkla butonla seçme\n` +
                    `> ${EMOJIS.HEART} **Beğenilen Şarkılar:** Spotify tarzı kalp butonu ve dinlenme süresi takibi\n` +
                    `> ${EMOJIS.SAVE} **Kişisel Playlist:** Özel isimli listeler açma & isim değiştirme\n` +
                    `> 🎬 **Canlı Visualizer GIF:** Şarkı kapağına özel animasyonlu banner\n` +
                    `> 🎤 **Canlı Senkronize Sözler:** Spotify tarzı anlık karaoke takibi\n` +
                    `> 🟢 **Spotify Entegrasyonu:** Herkese açık listeleri tek tıkla çalma\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `👇 **Detaylı bilgi almak istediğiniz sistemi aşağıdaki menüden seçin:**`
                )
                .setFooter({
                    text: `Prefix: n+ (n+muzik)  •  Slash Komutları (/) Aktif  •  ${guildName || 'NexusMusic'}`,
                    iconURL: avatarURL
                })
                .setTimestamp();
    }
}

function getSelectMenu(current = 'overview') {
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('slash_music_help_select')
            .setPlaceholder('📖 Bir sistem veya rehber seçin...')
            .addOptions([
                {
                    label: 'Genel Bakış & Özet',
                    description: 'Tüm sistemlerin kısa özeti ve ana sayfa',
                    value: 'overview',
                    emoji: '📌',
                    default: current === 'overview'
                },
                {
                    label: '5-Seçenekli Şarkı Arama',
                    description: '/play komutu ve akıllı sanatçı/şarkı arama',
                    value: 'search',
                    emoji: '🎛️',
                    default: current === 'search'
                },
                {
                    label: 'Beğenilen Şarkılar & Dinlenme',
                    description: 'Spotify tarzı kalp butonu ve dinlenme istatistikleri',
                    value: 'begenilenler',
                    emoji: `${EMOJIS.HEART}`,
                    default: current === 'begenilenler'
                },
                {
                    label: 'Kişisel Playlist & İsimlendirme',
                    description: 'Özel isimli listeler, adlandırma ve yönetim',
                    value: 'playlist',
                    emoji: `${EMOJIS.SAVE}`,
                    default: current === 'playlist'
                },
                {
                    label: 'Canlı Şarkı Sözleri (Karaoke)',
                    description: 'Spotify tarzı senkronize sözler ve animasyonlu GIF',
                    value: 'lyrics',
                    emoji: '🎤',
                    default: current === 'lyrics'
                },
                {
                    label: 'Spotify Entegrasyonu',
                    description: 'Herkese açık Spotify listelerini içe aktarma & çalma',
                    value: 'spotify',
                    emoji: '🟢',
                    default: current === 'spotify'
                },
                {
                    label: 'Tüm Komut Listesi',
                    description: 'Botun tüm oynatma ve sıra komutları',
                    value: 'commands',
                    emoji: `${EMOJIS.QUEUE}`,
                    default: current === 'commands'
                }
            ])
    );
}

export = {
    data: new SlashCommandBuilder()
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .setName('music')
        .setDescription('NexusMusic gelişmiş müzik motorunu, tüm sistemlerini ve özelliklerini interaktif olarak tanıtır.'),
    async execute(interaction: any) {
        const guildName = interaction.guild?.name || 'NexusMusic';
        const embed = getCategoryEmbed('overview', interaction.client, guildName);
        const menuRow = getSelectMenu('overview');

        const buttonRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel("NexusMusic'i Ekle")
                .setEmoji(`${EMOJIS.SPARKLE}`)
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/oauth2/authorize?client_id=${interaction.client.user.id}&permissions=3147776&scope=bot%20applications.commands`)
        );

        const replyMsg = await interaction.reply({ 
            embeds: [embed], 
            components: [menuRow, buttonRow] 
        });

        const collector = replyMsg.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            time: 120000
        });

        collector.on('collect', async (i: any) => {
            const selected = i.values[0];
            const updatedEmbed = getCategoryEmbed(selected, interaction.client, guildName);
            const updatedMenu = getSelectMenu(selected);

            await i.update({
                embeds: [updatedEmbed],
                components: [updatedMenu, buttonRow]
            }).catch(() => {});
        });

        collector.on('end', () => {
            interaction.editReply({ components: [buttonRow] }).catch(() => {});
        });
    }
};
