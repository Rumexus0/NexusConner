import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import hgDb = require('./hungerGamesHandler');
import db = require('./databaseHandler');

const SAFE_ACTIONS = [
    'uzun otların arasından sessizce ilerliyor',
    'kısa dal parçalarından savunma siperi kuruyor',
    'eski bir haritanın kenar notlarını okuyor',
    'yüksek bir noktaya çıkıp arenayı gözlüyor',
    'su kaynağı aramaya çıkıyor',
    'meyve toplayarak erzak biriktiriyor',
    'ağacın tepesine tırmanıp gözetleme yapıyor',
    'taş ve dallardan ilkel bir silah yapıyor',
    'bir mağarada saklanıyor',
    'sessizce bir ateş yakıp ısınıyor',
    'tuzak kuruyor',
    'yarasını sarıp tedavi ediyor',
    'nehirde balık avlıyor',
    'kayalıkların arasında gizleniyor',
    'çalılıkların arasında pusu kuruyor',
];
const ATTACKS = [
    { label: '{target} kişisine mızrak savur', kill: '{a}, mızrağını {v} üzerinde ölümcül noktaya sapladı; {v} yere yığıldı ve **hayatını kaybetti.**', miss: '{a}, {v} adlı oyuncuya mızrak savurdu ama {v} son anda kaçmayı başardı!' },
    { label: '{target} kişisine bıçak fırlat', kill: '{a}, bıçağını fırlattı ve {v} hedefini tam kalbinden vurdu; {v} **hayatını kaybetti.**', miss: '{a}, {v} kişisine bıçak fırlattı ama ıskaladı!' },
    { label: '{target} kişisine pusu kur', kill: '{a}, {v} adlı oyuncuyu pusuya düşürüp eledi; {v} yere yığıldı ve **hayatını kaybetti.**', miss: '{v}, {a} tarafından kurulan pusuyu fark edip geri sıçradı!' },
    { label: '{target} kişisine saldır', kill: '{a}, hançerini {v} üzerinde ölümcül noktaya sapladı; {v} yere yığıldı ve **hayatını kaybetti.**', miss: '{v}, {a} adlı oyuncudan sert darbeler aldı, nefesi kesildi ama ayakta kalmayı başardı!' },
    { label: '{target} kişisine ok at', kill: '{a}, yayını gerdi ve okunu {v} kişisinin tam kalbine isabet ettirdi; {v} **hayatını kaybetti.**', miss: '{a}, {v} kişisine ok attı ama ok ağaca saplandı!' },
    { label: '{target} kişisine balta indir', kill: '{a}, ağır baltasını {v} kişisinin üzerine indirdi; {v} ağır yaralandı ve **hayatını kaybetti.**', miss: '{a}, baltasını savurdu ancak {v} hızla eğilerek ölümden kıl payı kurtuldu!' },
    { label: '{target} kişisine zehirli dart at', kill: '{a}, üfleme borusuyla zehirli dartı {v} kişisinin boynuna sapladı; {v} zehrin etkisiyle **hayatını kaybetti.**', miss: '{a}, zehirli dartı fırlattı ancak dart {v} kişisinin sırt çantasına saplandı!' },
    { label: '{target} kişisine kılıçla saldır', kill: '{a}, kılıcını ustalıkla savurarak {v} kişisini devirdi; {v} kanlar içinde kalarak **hayatını kaybetti.**', miss: '{v}, {a} kişisinin kılıç darbesini son anda savuşturdu ve hafif yaralarla kurtuldu!' },
    { label: '{target} kişisine taş fırlat', kill: '{a}, yerden aldığı sivri taşı büyük bir hızla {v} kişisinin kafasına fırlattı; {v} yere yığıldı ve **hayatını kaybetti.**', miss: '{a}, {v} kişisine taş fırlattı ama hedefi tutturamadı!' },
    { label: '{target} kişisine tuzak kur', kill: '{a}, hazırladığı bubi tuzağına {v} kişisini düşürdü; {v} tuzağın ortasında kalarak **hayatını kaybetti.**', miss: '{v}, {a} tarafından toprağın altına gizlenen kapanı son anda fark edip geri sıçradı!' },
    { label: '{target} kişisine patlayıcı at', kill: '{a}, bulduğu patlayıcıyı {v} kişisine doğru yuvarladı; meydana gelen patlamada {v} **hayatını kaybetti.**', miss: '{a} patlayıcıyı fırlattı ama patlama {v} kişisinin uzağında kaldı, sadece kulakları çınlıyor!' },
    { label: '{target} kişisini boğarak saldır', kill: '{a}, sessizce arkasından yaklaştığı {v} kişisini boğarak etkisiz hale getirdi; {v} direnemedi ve **hayatını kaybetti.**', miss: '{a}, arkasından saldırdı ancak {v} dirseğiyle vurarak son anda kurtuldu!' },
    { label: '{target} kişisine tırpan savur', kill: '{a}, paslı tırpanını geniş bir kavisle savurdu; {v} kaçamadı ve **hayatını kaybetti.**', miss: '{a} tırpanı savurdu ama {v} geriye doğru sıçrayarak ölümcül darbeden kurtuldu!' },
    { label: '{target} kişisini yakarak saldır', kill: '{a}, meşalesiyle {v} kişisinin kıyafetlerini ateşe verdi; {v} alevler içinde kalarak **hayatını kaybetti.**', miss: '{a}, meşaleyi fırlattı ama {v} hızla kenara çekilerek sadece kolunu hafifçe yaktı!' },
    { label: '{target} kişisini uçurumdan it', kill: '{a}, uçurumun kenarında duran {v} kişisini aşağı itti; {v} çığlık atarak aşağı düştü ve **hayatını kaybetti.**', miss: '{a}, itmek için hamle yaptı ama {v} dengesini sağlayıp kenara tutunmayı başardı!' },
    { label: '{target} kişisini zehirle', kill: '{a}, zehirli meyveleri {v} kişisinin erzağına gizlice karıştırdı; {v} yedikten kısa süre sonra **hayatını kaybetti.**', miss: '{a}, gizlice {v} kişisinin yemeğine zehir katmaya çalıştı ama {v} durumu fark etti!' },
    { label: '{target} kişisine sapanla vur', kill: '{a}, sapanıyla attığı taşı {v} kişisinin tam şakağına isabet ettirdi; {v} olduğu yere yığıldı ve **hayatını kaybetti.**', miss: '{a}, sapanıyla nişan aldı ama taş {v} kişisinin yanından uçup gitti!' },
    { label: '{target} kişisine kaya yuvarla', kill: '{a}, tepedeki dev kayayı {v} kişisinin üzerine yuvarladı; {v} ezilerek **hayatını kaybetti.**', miss: '{a}, kayayı yuvarladı ama {v} gölgeyi fark edip son anda kenara atladı!' },
    { label: '{target} kişisini ağdan yakala', kill: '{a}, fırlattığı ağ ile {v} kişisini sardı ve bıçağıyla bitirici vuruşu yaptı; {v} **hayatını kaybetti.**', miss: '{a}, ağı fırlattı ama {v} hızla yere yatarak ağın altından kaçtı!' },
    { label: '{target} kişisini su altına çek', kill: '{a}, nehirde yüzen {v} kişisini su altına çekti; {v} boğularak **hayatını kaybetti.**', miss: '{a}, {v} kişisini su altına çekmeye çalıştı ama {v} güçlü bir tekmeyle kurtuldu!' },
    { label: '{target} kişisini sarmaşıkla boğ', kill: '{a}, {v} kişisinin boynuna sarmaşık doladı ve sıkarak nefesini kesti; {v} **hayatını kaybetti.**', miss: '{a}, sarmaşığı {v} kişisine doğru fırlattı ama {v} bıçağıyla keserek kurtuldu!' },
    { label: '{target} kişisiyle düello yap', kill: '{a}, {v} ile girdiği kılıç düellosunda üstün geldi ve bitirici vuruşu yaparak {v} kişisinin **hayatını sonlandırdı.**', miss: '{a} ile {v} kılıçlarını çarpıştırdı ama ikisi de geri çekilmek zorunda kaldı!' },
    { label: '{target} kişisine kütük düşür', kill: '{a}, kurduğu tuzakla {v} kişisinin üzerine dev bir ağaç kütüğü düşürdü; {v} altında kalarak **hayatını kaybetti.**', miss: '{a}, kütüğü düşürdü ama {v} çatırtıyı duyup son anda kenara sıçradı!' },
    { label: '{target} kişisini nehre it', kill: '{a}, nehir kenarında duran {v} kişisini akıntıya itti; {v} sürüklenerek **hayatını kaybetti.**', miss: '{a}, {v} kişisini nehre itmeye çalıştı ancak ayakları kayınca kendi düşmekten zor kurtuldu!' },
    { label: '{target} kişisini enseden vur', kill: '{a}, {v} kişisinin zayıf anını kollayıp ensesine ağır bir darbe indirdi; {v} yere yığıldı ve **hayatını kaybetti.**', miss: '{a}, arkadan yaklaştı ama {v} ayak seslerini duyup aniden dönerek savuşturdu!' },
];

function pick(arr: any) { return arr[Math.floor(Math.random() * arr.length)]; }
function shuffle(arr: any) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; }

class HungerGamesManager {
    client!: any;
    turnData!: any;
    constructor(client: any) {
        this.client = client;
        this.turnData = new Map(); // gameId -> { turn, choices, resolve, timeout, aliveIds }
    }

    // ═══ LOBİ MESAJI OLUŞTURUCU (Components V2 güvenli — msg.embeds[0] okumaz) ═══
    _buildLobbyPayload(gameId: any, hostId: any, count: any, mode = 'waiting', actorName = null) {
        const hostMention = hostId ? `<@${hostId}>` : 'Bilinmiyor';
        const embed = new EmbedBuilder().setFooter({ text: `Oyun #${gameId} • Min 4 oyuncu` }).setTimestamp();

        if (mode === 'timeout') {
            embed
                .setColor('#FF0000')
                .setTitle('🏹 AÇLIK OYUNLARI — ZAMAN AŞIMI')
                .setDescription(`${EMOJIS.ERROR} Bu oyun 10 dakika boyunca başlatılmadığı için **otomatik olarak iptal edildi**.`);
        } else if (mode === 'cancelled') {
            embed
                .setColor('#FF0000')
                .setTitle('🏹 AÇLIK OYUNLARI — İPTAL EDİLDİ')
                .setDescription(`${EMOJIS.ERROR} Bu oyun **${actorName || 'Yetkili'}** tarafından iptal edildi.`);
        } else if (mode === 'started') {
            embed
                .setColor('#2B2D31')
                .setTitle('🏹 AÇLIK OYUNLARI — BAŞLADI')
                .setDescription(`${EMOJIS.USER} **Organizatör:** ${hostMention}\n\n${EMOJIS.GAME} **${count} oyuncu** ile oyun başladı!`);
        } else {
            embed
                .setColor('#FF4500')
                .setTitle('🏹 AÇLIK OYUNLARI')
                .setDescription(`${EMOJIS.TROPHY} **Organizatör:** ${hostMention}\n\n${EMOJIS.TARGET} Arenaya katılmak için butona tıkla!\n\n${EMOJIS.LIST} Katılımcılar: **${count}**\n\n> *"Şans her zaman sizden yana olsun."*`);
        }

        const isDisabled = mode !== 'waiting';
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`hg_join_${gameId}`).setLabel(mode === 'started' ? `${count} Oyuncu` : 'Katıl').setStyle(mode === 'started' ? ButtonStyle.Secondary : ButtonStyle.Success).setEmoji(EMOJIS.TARGET).setDisabled(isDisabled),
            new ButtonBuilder().setCustomId(`hg_leave_${gameId}`).setLabel('Ayrıl').setStyle(ButtonStyle.Secondary).setEmoji(EMOJIS.BACK).setDisabled(isDisabled),
            new ButtonBuilder().setCustomId(`hg_players_${gameId}`).setLabel('Oyuncular').setStyle(ButtonStyle.Secondary).setEmoji(EMOJIS.USERS).setDisabled(isDisabled),
            new ButtonBuilder().setCustomId(`hg_start_${gameId}`).setLabel(mode === 'started' ? 'Başladı' : 'Başlat').setStyle(mode === 'started' ? ButtonStyle.Secondary : ButtonStyle.Primary).setEmoji(EMOJIS.GAME).setDisabled(isDisabled),
            new ButtonBuilder().setCustomId(`hg_cancel_${gameId}`).setLabel('Lobiyi Sıfırla').setStyle(ButtonStyle.Danger).setEmoji(EMOJIS.BAN).setDisabled(isDisabled)
        );

        return { embeds: [embed], components: [row] };
    }

    // ═══ LOBİ ═══
    async startJoinPhase(channel: any, hostId: any) {
        const existing = hgDb.getActiveGame(channel.id);
        if (existing) {
            // Bot yeniden başladıktan sonra askıda kalan (10 dk'dan eski) bekleme lobilerini otomatik temizle
            const isStaleWaiting = existing.status === 'waiting' && existing.start_time && (Date.now() - Number(existing.start_time) > 10 * 60 * 1000);
            if (isStaleWaiting) {
                console.log(`[HungerGames] Askıda kalan eski lobi otomatik iptal edildi: #${existing.id} (kanal ${channel.id})`);
                await this.cancelActiveGame(existing.id);
            } else {
                return { error: `Bu kanalda zaten aktif bir oyun var! (Oyun #${existing.id}, durum: ${existing.status})` };
            }
        }
        const gameId = hgDb.createGame(channel.guild.id, channel.id, hostId, 0);

        const payload = this._buildLobbyPayload(gameId, hostId, 0, 'waiting');
        const msg = await channel.send(payload);
        hgDb.setMessageId(gameId, msg.id);

        // 10 dakika (600,000 ms) zaman aşımı ayarla
        const lobbyTimeout = setTimeout(async () => {
            const checkGame = hgDb.getGame(gameId);
            if (checkGame && checkGame.status === 'waiting') {
                await this.cancelActiveGame(gameId);
                try {
                    const count = hgDb.getPlayerCount(gameId);
                    await msg.edit(this._buildLobbyPayload(gameId, hostId, count, 'timeout')).catch(() => { });
                } catch (e) { }
            }
        }, 10 * 60 * 1000);

        this.turnData.set(gameId, { lobbyTimeout });

        return { gameId };
    }

    // ═══ KATILIM ═══
    async handleJoin(interaction: any) {
        const gameId = parseInt(interaction.customId.split('_')[2]);
        const game = hgDb.getGame(gameId);
        if (!game || game.status !== 'waiting') return interaction.reply({ content: `${EMOJIS.ERROR} Oyun katılıma açık değil.`, flags: 64 });
        if (hgDb.hasJoined(gameId, interaction.user.id)) return interaction.reply({ content: `${EMOJIS.ERROR} Zaten katıldın!`, flags: 64 });

        hgDb.addPlayer(gameId, interaction.user.id, interaction.user.username);
        const count = hgDb.getPlayerCount(gameId);
        hgDb.setPlayerCount(gameId, count);

        await interaction.update(this._buildLobbyPayload(gameId, game.host_id, count, 'waiting')).catch(() => { });
        await interaction.followUp({ content: `${EMOJIS.SUCCESS} Arenaya katıldın, **${interaction.user.username}**!`, flags: 64 }).catch(() => { });
    }

    // ═══ AYRILMA ═══
    async handleLeave(interaction: any) {
        const gameId = parseInt(interaction.customId.split('_')[2]);
        const game = hgDb.getGame(gameId);
        if (!game || game.status !== 'waiting') return interaction.reply({ content: `${EMOJIS.ERROR} Oyun aktif değil.`, flags: 64 });
        if (!hgDb.hasJoined(gameId, interaction.user.id)) return interaction.reply({ content: `${EMOJIS.ERROR} Oyunda değilsin!`, flags: 64 });

        hgDb.removePlayer(gameId, interaction.user.id);
        const count = hgDb.getPlayerCount(gameId);
        hgDb.setPlayerCount(gameId, count);

        await interaction.update(this._buildLobbyPayload(gameId, game.host_id, count, 'waiting')).catch(() => { });
        await interaction.followUp({ content: `${EMOJIS.BACK} Ayrıldın.`, flags: 64 }).catch(() => { });
    }

    // ═══ OYUNCU LİSTESİ ═══
    async handlePlayers(interaction: any) {
        const gameId = parseInt(interaction.customId.split('_')[2]);
        const players = hgDb.getPlayers(gameId);
        if (!players.length) return interaction.reply({ content: `${EMOJIS.LIST} Henüz katılımcı yok.`, flags: 64 });
        const list = players.map((p: any, i: any) => `${i + 1}. <@${p.user_id}>`).join('\n');
        return interaction.reply({ embeds: [new EmbedBuilder().setColor('#FF4500').setTitle(`${EMOJIS.USERS} Katılımcılar`).setDescription(list).setFooter({ text: `${players.length} oyuncu` })], flags: 64 });
    }

    // ═══ LOBİYİ SIFIRLA (ADMIN) ═══
    async handleCancelButton(interaction: any) {
        const gameId = parseInt(interaction.customId.split('_')[2]);
        const game = hgDb.getGame(gameId);
        if (!game || game.status !== 'waiting') return interaction.reply({ content: `${EMOJIS.ERROR} İptal edilecek beklemede olan bir oyun bulunamadı.`, flags: 64 });

        // Yetki kontrolü
        const member = interaction.member;
        if (!member || (!member.permissions.has('Administrator') && !this.client.config?.bot?.owners?.includes(interaction.user.id))) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Sadece yöneticiler lobiyi iptal edebilir!`, flags: 64 });
        }

        await interaction.deferUpdate().catch(() => { });
        const count = hgDb.getPlayerCount(gameId);
        await this.cancelActiveGame(gameId);

        try {
            await interaction.message.edit(this._buildLobbyPayload(gameId, game.host_id, count, 'cancelled', interaction.user.username)).catch(() => { });
        } catch (e) { }
    }

    // ═══ OYUNU BAŞLAT (ADMIN) ═══
    async handleStartGame(interaction: any) {
        const gameId = parseInt(interaction.customId.split('_')[2]);
        const game = hgDb.getGame(gameId);
        if (!game || game.status !== 'waiting') return interaction.reply({ content: `${EMOJIS.getEmoji('ERROR')} Oyun bulunamadı.`, flags: 64 });

        // Yetki kontrolü
        const member = interaction.member;
        if (!member || (!member.permissions.has('Administrator') && !this.client.config?.bot?.owners?.includes(interaction.user.id))) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Sadece yöneticiler oyunu başlatabilir!`, flags: 64 });
        }

        const count = hgDb.getPlayerCount(gameId);
        if (count < 4) return interaction.reply({ content: `${EMOJIS.ERROR} Takım sistemi için minimum 4 oyuncu gerekli!`, flags: 64 });

        // Lobiyi zaman aşımından kurtar
        const data = this.turnData.get(gameId);
        if (data?.lobbyTimeout) clearTimeout(data.lobbyTimeout);

        await interaction.deferUpdate().catch(() => { });
        hgDb.updateGameStatus(gameId, 'running');

        // Butonları devre dışı bırak (V2 güvenli)
        try {
            await interaction.message.edit(this._buildLobbyPayload(gameId, game.host_id, count, 'started')).catch(() => { });
        } catch (e) { }

        // İstatistik güncelle
        const players = hgDb.getPlayers(gameId);
        for (const p of players) hgDb.incrementGamesPlayed(p.user_id, game.guild_id);

        // ═══ TAKIMLARI OLUŞTUR (2'li gruplar) ═══
        const shuffledPlayers = shuffle([...players]);
        const teamLines = [];
        let teamNum = 0;
        for (let i = 0; i < shuffledPlayers.length; i += 2) {
            teamNum++;
            const teamId = hgDb.createTeam(gameId, teamNum);
            hgDb.setPlayerTeam(gameId, shuffledPlayers[i].user_id, teamId);
            if (shuffledPlayers[i + 1]) {
                hgDb.setPlayerTeam(gameId, shuffledPlayers[i + 1].user_id, teamId);
                teamLines.push(`Takım ${teamNum}: <@${shuffledPlayers[i].user_id}>, <@${shuffledPlayers[i + 1].user_id}>`);
            } else {
                teamLines.push(`Takım ${teamNum}: <@${shuffledPlayers[i].user_id}>`);
            }
        }

        const ch = interaction.channel;
        const teamEmbed = new EmbedBuilder()
            .setColor('#FF4500')
            .setTitle('🏹 AÇLIK OYUNLARI — TAKIMLAR')
            .setDescription(`${EMOJIS.getEmoji('HORN')} **AÇLIK OYUNLARI BAŞLADI!**\n**${count}** oyuncu, **${teamNum}** takım halinde arenaya girdi!\n\n**${EMOJIS.getEmoji('HUG')} Takımlar:**\n${teamLines.join('\n')}\n\n> *"Şans her zaman sizden yana olsun."*\n${EMOJIS.LOADING} İlk tur birkaç saniye içinde başlayacak...`)
            .setTimestamp();

        await ch.send({ embeds: [teamEmbed] });

        await this.delay(5000);
        await this.runGameLoop(gameId);
    }

    // ═══ OYUN DÖNGÜSÜ ═══
    async runGameLoop(gameId: any) {
        let turn = 0;
        while (true) {
            turn++;
            const alive = hgDb.getAlivePlayers(gameId);
            const aliveTeamCount = hgDb.getAliveTeamCount(gameId);
            if (aliveTeamCount <= 1 || alive.length <= 1 || turn > 50) break;

            hgDb.updateGameRound(gameId, turn, 'day');
            await this.runTurn(gameId, turn, alive);

            if (hgDb.getAliveTeamCount(gameId) <= 1) break;
            await this.delay(5000);
        }
        await this.endGameResult(gameId);
    }

    // ═══ TUR ÇALIŞTIR ═══
    async runTurn(gameId: any, turn: any, alivePlayers: any) {
        const game = hgDb.getGame(gameId);
        const channel = await this.client.channels.fetch(game.channel_id).catch(() => null);
        if (!channel) return;

        // 3-4 random kişiyi seç
        let actingCount = Math.floor(Math.random() * 2) + 3; // 3 veya 4
        if (actingCount > alivePlayers.length) actingCount = alivePlayers.length;

        const actingPlayers = shuffle([...alivePlayers]).slice(0, actingCount);

        // Her seçilen oyuncuya rastgele (ve benzersiz) hedef ata
        const shuffled = shuffle([...actingPlayers]);
        const targets = new Map();
        const assignedTargets = new Set();

        for (let i = 0; i < shuffled.length; i++) {
            const player = shuffled[i];
            const playerTeamId = hgDb.getPlayerTeamId(gameId, player.user_id);

            // Düşmanları (takım arkadaşı olmayanları) bul
            const enemies = alivePlayers.filter((t: any) =>
                t.user_id !== player.user_id &&
                hgDb.getPlayerTeamId(gameId, t.user_id) !== playerTeamId
            );

            // Henüz hedef olarak atanmamış düşmanları bul
            const unassignedEnemies = enemies.filter((t: any) => !assignedTargets.has(t.user_id));

            if (unassignedEnemies.length > 0) {
                const target = pick(unassignedEnemies);
                targets.set(player.user_id, target);
                assignedTargets.add(target.user_id);
            }
        }

        // DM'leri gönder ve seçimleri topla
        if (actingPlayers.length > 0) {
            const actingMentions = actingPlayers.map(p => `<@${p.user_id}>`).join(', ');
            await channel.send({ content: `**${EMOJIS.getEmoji('BRAIN')} Eylem Seçmesi Gereken Oyuncular:**\n${actingMentions}` });
        }
        const choices = await this.collectChoices(gameId, turn, alivePlayers, actingPlayers, targets);

        // Turu çöz
        await this.resolveTurn(gameId, turn, alivePlayers, choices, targets, channel);
    }

    // ═══ SEÇİMLERİ TOPLA (DM) ═══
    async collectChoices(gameId: any, turn: any, alivePlayers: any, actingPlayers: any, targets: any) {
        return new Promise(async (resolve) => {
            const choices = new Map();
            const expectedCount = alivePlayers.length;

            // TurnData kaydet
            this.turnData.set(gameId, { turn, choices, expectedCount, resolve: null });

            // Oynamayan oyuncular için rastgele safe action ata
            for (const player of alivePlayers) {
                if (!actingPlayers.some((p: any) => p.user_id === player.user_id)) {
                    choices.set(player.user_id, { type: 'safe', text: pick(SAFE_ACTIONS) });
                }
            }

            // Her seçilen oyuncuya DM gönder
            for (const player of actingPlayers) {
                try {
                    const user = await this.client.users.fetch(player.user_id).catch(() => null);
                    if (!user) { choices.set(player.user_id, { type: 'safe', text: pick(SAFE_ACTIONS) }); continue; }

                    const target = targets.get(player.user_id);
                    const safeOptions = shuffle([...SAFE_ACTIONS]).slice(0, 2);

                    if (target) {
                        const attackIdx = Math.floor(Math.random() * ATTACKS.length);
                        const attack = ATTACKS[attackIdx];
                        const attackLabel = attack.label.replace('{target}', target.username);

                        const menu = new StringSelectMenuBuilder()
                            .setCustomId(`hg_action_${gameId}_${turn}`)
                            .setPlaceholder('Bu tur için eylemini seç (sonuç turda açıklanır)')
                            .addOptions(
                                { label: safeOptions[0], value: `safe_0_${safeOptions[0]}`, emoji: `${EMOJIS.getEmoji('PORTAL')}` },
                                { label: safeOptions[1], value: `safe_1_${safeOptions[1]}`, emoji: `${EMOJIS.getEmoji('PORTAL')}` },
                                { label: attackLabel, value: `attack_${target.user_id}_${attackIdx}`, emoji: `${EMOJIS.getEmoji('DAGGER')}` }
                            );

                        const row = new ActionRowBuilder().addComponents(menu);
                        const embed = new EmbedBuilder()
                            .setColor('#FF4500')
                            .setTitle(`🏹 Tur ${turn} için hamleni seç!`)
                            .setDescription(`Hedef: **${target.username}**\nSeçimin kaydedilir; sonucun ne olduğu tur mesajında açıklanır.`);

                        await user.send({ embeds: [embed], components: [row] }).catch(() => {
                            choices.set(player.user_id, { type: 'safe', text: pick(SAFE_ACTIONS) });
                        });
                    } else {
                        // Hedef bulunamadıysa
                        const menu = new StringSelectMenuBuilder()
                            .setCustomId(`hg_action_${gameId}_${turn}`)
                            .setPlaceholder('Bu tur için eylemini seç')
                            .addOptions(
                                { label: safeOptions[0], value: `safe_0_${safeOptions[0]}`, emoji: `${EMOJIS.getEmoji('PORTAL')}` },
                                { label: safeOptions[1], value: `safe_1_${safeOptions[1]}`, emoji: `${EMOJIS.getEmoji('PORTAL')}` }
                            );

                        const row = new ActionRowBuilder().addComponents(menu);
                        const embed = new EmbedBuilder()
                            .setColor('#FF4500')
                            .setTitle(`🏹 Tur ${turn} için hamleni seç!`)
                            .setDescription(`Bu tur saldırabileceğin uygun bir hedef bulunamadı.\nSeçimin kaydedilir; sonucun ne olduğu tur mesajında açıklanır.`);

                        await user.send({ embeds: [embed], components: [row] }).catch(() => {
                            choices.set(player.user_id, { type: 'safe', text: pick(SAFE_ACTIONS) });
                        });
                    }
                } catch (e) {
                    choices.set(player.user_id, { type: 'safe', text: pick(SAFE_ACTIONS) });
                }
            }

            // Seçim yapılmadan önce tamamlandıysa (örneğin bot tarafından otomatik doldurulduysa)
            if (choices.size >= expectedCount) {
                this.turnData.delete(gameId);
                return resolve(choices);
            }

            // Resolve callback'i kaydet
            this.turnData.get(gameId).resolve = resolve;

            // Timeout: 30 saniye
            const timeout = setTimeout(() => {
                const data = this.turnData.get(gameId);
                if (!data) return;
                // Seçim yapmayanlar için rastgele safe action ata
                for (const p of alivePlayers) {
                    if (!data.choices.has(p.user_id)) {
                        data.choices.set(p.user_id, { type: 'safe', text: pick(SAFE_ACTIONS) });
                    }
                }
                this.turnData.delete(gameId);
                resolve(data.choices);
            }, 30000);

            this.turnData.get(gameId).timeout = timeout;
        });
    }

    // ═══ OYUNCU SEÇİMİ (DM SELECT MENU) ═══
    async handleActionChoice(interaction: any) {
        const parts = interaction.customId.split('_'); // hg_action_gameId_turn
        const gameId = parseInt(parts[2]);
        const data = this.turnData.get(gameId);

        if (!data) return interaction.reply({ content: `${EMOJIS.CLOCK} Bu tur için süre doldu!`, flags: 64 });

        const userId = interaction.user.id;

        const value = interaction.values[0];
        if (value.startsWith('attack_')) {
            const attackParts = value.split('_'); // attack_targetId_attackIdx
            const targetId = attackParts[1];
            const attackIdx = parseInt(attackParts[2]) || 0;
            data.choices.set(userId, { type: 'attack', targetId, attackIdx });
        } else {
            // safe_X_actionText
            const actionText = value.substring(value.indexOf('_', 5) + 1);
            data.choices.set(userId, { type: 'safe', text: actionText });
        }

        try {
            await interaction.reply({ content: `${EMOJIS.SUCCESS} Seçiminiz kaydedildi! Süre dolana kadar değiştirebilirsiniz.`, flags: 64 });
        } catch (e) { }

        // Tüm seçimler tamamlandı mı?
        if (data.choices.size >= data.expectedCount) {
            clearTimeout(data.timeout);
            const resolve = data.resolve;
            const choices = data.choices;
            this.turnData.delete(gameId);
            if (resolve) resolve(choices);
        }
    }

    // ═══ TUR SONUÇLARI ═══
    async resolveTurn(gameId: any, turn: any, alivePlayers: any, choices: any, targets: any, channel: any) {
        const game = hgDb.getGame(gameId);
        const lines = [];
        const combatLines = [];
        const deaths = new Set();
        const killers = new Map(); // victimId -> killerId

        // Önce safe action'ları listele
        for (const player of alivePlayers) {
            const choice = choices.get(player.user_id);
            if (!choice || choice.type === 'safe') {
                const text = choice?.text || pick(SAFE_ACTIONS);
                lines.push(`${player.username} ${text}`);
            }
        }

        // Saldırıları işle
        const attackers = [];
        for (const player of alivePlayers) {
            const choice = choices.get(player.user_id);
            if (choice && choice.type === 'attack') {
                attackers.push({ player, targetId: choice.targetId, attackIdx: choice.attackIdx || 0 });
            }
        }

        for (const { player, targetId, attackIdx } of attackers) {
            if (deaths.has(player.user_id)) continue; // Saldıran zaten öldüyse atla
            if (deaths.has(targetId)) continue; // Hedef zaten öldüyse atla

            const target = alivePlayers.find((p: any) => p.user_id === targetId);
            if (!target) continue;

            const attack = ATTACKS[attackIdx] || ATTACKS[0];

            // Kill şansı: %45
            if (Math.random() < 0.45) {
                // ÖLDÜRME — seçilen saldırının kill metni
                const text = attack.kill.replace(/\{a\}/g, `<@${player.user_id}>`).replace(/\{v\}/g, `<@${targetId}>`);
                combatLines.push(`${EMOJIS.getEmoji('SKULL')} ${text} ${EMOJIS.getEmoji('SKULL')}`);
                deaths.add(targetId);
                killers.set(targetId, player.user_id);
            } else {
                // ISKALADI — seçilen saldırının miss metni
                const text = attack.miss.replace(/\{a\}/g, `<@${player.user_id}>`).replace(/\{v\}/g, `<@${targetId}>`);
                combatLines.push(`${EMOJIS.FIRE} ${text}`);
            }
        }

        // DB güncellemeleri
        for (const deadId of deaths) {
            const killerId = killers.get(deadId);
            hgDb.killPlayer(gameId, deadId, turn, 'day', 'Savaşta elendi', killerId);
            hgDb.incrementDeaths(deadId, game.guild_id);
            if (killerId) {
                hgDb.addKill(gameId, killerId);
                hgDb.incrementKills(killerId, game.guild_id);
            }
        }

        // Kanal mesajı (düz metin)
        const messageLines = [];
        messageLines.push(`${EMOJIS.TARGET} **Tur ${turn}**\n`);

        if (lines.length > 0) messageLines.push(lines.join('\n'));
        if (lines.length > 0 && combatLines.length > 0) messageLines.push('');
        if (combatLines.length > 0) messageLines.push(combatLines.join('\n'));

        if (messageLines.length === 1) messageLines.push('*Sessiz bir tur geçti...*');

        await channel.send({ content: messageLines.join('\n') });
    }

    // ═══ OYUN BİTİŞİ ═══
    async endGameResult(gameId: any) {
        const game = hgDb.getGame(gameId);
        if (!game) return;
        const channel = await this.client.channels.fetch(game.channel_id).catch(() => null);
        if (!channel) return;

        const alive = hgDb.getAlivePlayers(gameId);
        const allPlayers = hgDb.getPlayers(gameId);
        const totalKills = allPlayers.reduce((s: any, p: any) => s + p.kills, 0);
        const aliveTeams = hgDb.getAliveTeams(gameId);

        if (aliveTeams.length === 1) {
            const winningTeam = aliveTeams[0];
            const teamPlayers = hgDb.getTeamPlayers(winningTeam.id);

            // Tüm takım üyelerine kazanma kaydet
            for (const p of teamPlayers) {
                hgDb.setWinnerPlacement(gameId, p.user_id);
                hgDb.incrementWins(p.user_id, game.guild_id);
            }
            hgDb.endGame(gameId, teamPlayers.map((p: any) => p.user_id).join(','), 0, totalKills);

            const winnerMentions = teamPlayers.map((p: any) => `<@${p.user_id}>`).join(' & ');
            const topKillers = allPlayers.filter((p: any) => p.kills > 0).sort((a: any, b: any) => b.kills - a.kills).slice(0, 5);
            const killBoard = topKillers.length > 0
                ? topKillers.map((p: any, i: any) => `${[`${EMOJIS.getEmoji('MEDAL_GOLD')}`, `${EMOJIS.getEmoji('MEDAL_SILVER')}`, `${EMOJIS.getEmoji('MEDAL_BRONZE')}`, '4️⃣', '5️⃣'][i]} **${p.username}** — ${p.kills} kill`).join('\n')
                : '*Kill yapılmadı*';

            const winEmbed = new EmbedBuilder()
                .setColor('#FFD700')
                .setTitle('🏆 HUNGER GAMES — KAZANAN TAKIM!')
                .setDescription(`<:kral:1522213023266246666> **Takım ${winningTeam.team_number}** tüm rakiplerini yenip galip ayrıldı!\n\n${EMOJIS.getEmoji('HUG')} ${winnerMentions}\n\n${EMOJIS.USERS} **Oyuncu:** ${game.player_count}\n${EMOJIS.CHART} **Tur:** ${game.current_round}\n\n**${EMOJIS.getEmoji('DAGGER')} Kill Sıralaması:**\n${killBoard}`)
                .setTimestamp();

            await channel.send({ embeds: [winEmbed] });
        } else if (alive.length <= 1 && alive.length > 0) {
            const winner = alive[0];
            hgDb.setWinnerPlacement(gameId, winner.user_id);
            hgDb.endGame(gameId, winner.user_id, 0, totalKills);
            hgDb.incrementWins(winner.user_id, game.guild_id);
            await channel.send({ content: `${EMOJIS.TROPHY} **HUNGER GAMES — KAZANAN!**\n\n<:kral:1522213023266246666> <@${winner.user_id}> galip ayrıldı!` });
        } else {
            hgDb.endGame(gameId, null, 0, totalKills);
            await channel.send({ content: `${EMOJIS.getEmoji('BOW')} **AÇLIK OYUNLARI BİTTİ** — Kazanan yok!` });
        }
        this.turnData.delete(gameId);
    }

    async cancelActiveGame(gameId: any) {
        const data = this.turnData.get(gameId);
        if (data?.timeout) clearTimeout(data.timeout);
        if (data?.lobbyTimeout) clearTimeout(data.lobbyTimeout);
        this.turnData.delete(gameId);
        hgDb.cancelGame(gameId);
    }

    delay(ms: any) { return new Promise(r => setTimeout(r, ms)); }
    cleanup() { for (const [, d] of this.turnData) { if (d?.timeout) clearTimeout(d.timeout); } this.turnData.clear(); }
}

export = HungerGamesManager;
