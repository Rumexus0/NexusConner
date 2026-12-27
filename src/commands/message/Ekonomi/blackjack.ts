import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import * as pgDb from '../../../handlers/pgClient'; // Veritabanı (PostgreSQL + SQLite fallback)

const cooldowns = new Map();
const userSpamCount = new Map();
const activeCooldownWarnings = new Set();
const activeSpamWarnings = new Set();




export = {
    name: 'bj',
    description: 'Blackjack oyna! 21\'e en yakın olan kazanır.',
    aliases: ['blackjack', '21'],
    category: 'Oyun',

    async execute(message: any, args: any) {
        const getEmoji = (name: any, fallback: any) => {
            const emoji = message.client.emojis.cache.find((e: any) => e.name === name);
            if (emoji) return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
            return fallback;
        };

        const nexuscoin = '<:nexuscoin:1523468238217019432>';
        const userId = message.author.id;
        const now = Date.now();

        // Veritabanından aktif oyun kontrolü
        const oldGame = await pgDb.getBlackjackGame(userId);

        // --- SPAM VE COOLDOWN (Her zaman önce çalışır) ---
        const cooldownTime = 10000;
        let count = userSpamCount.get(userId) || 0;
        count++;
        userSpamCount.set(userId, count);
        setTimeout(() => {
            if (userSpamCount.has(userId)) {
                let c = userSpamCount.get(userId);
                if (c > 0) userSpamCount.set(userId, c - 1);
            }
        }, 3000);

        if (count >= 3) {
            if (!activeSpamWarnings.has(userId)) {
                activeSpamWarnings.add(userId);
                message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**, Lütfen yavaşla~ Benim için biraz fazla hızlısın :c`).then((msg: any) => {
                    setTimeout(() => { msg.delete().catch(() => {}); activeSpamWarnings.delete(userId); }, 4000);
                });
            }
            return;
        }

        if (cooldowns.has(userId)) {
            const expirationTime = cooldowns.get(userId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(userId)) {
                    activeCooldownWarnings.add(userId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs);
                    });
                }
                return;
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => { cooldowns.delete(userId); activeCooldownWarnings.delete(userId); }, cooldownTime);

        // --- BAHİS SİSTEMİ (Cooldown'dan sonra) ---
        let betAmount = 0;
        if (oldGame) {
            betAmount = parseInt(oldGame.betAmount) || 0;
        } else {
            const currentBalance = await pgDb.getBalance(userId);

            if (!args[0]) {
                betAmount = 1;
            } else if (args[0].toLowerCase() === 'all') {
                if (currentBalance <= 0) {
                    return message.reply(`${EMOJIS.ERROR} Yetersiz bakiye! Mevcut bakiyen: **${currentBalance.toLocaleString()}** ${nexuscoin}`);
                }
                betAmount = Math.min(currentBalance, 250000);
            } else {
                betAmount = parseInt(args[0]);
                if (betAmount > 250000) {
                    return message.reply(`${EMOJIS.ERROR} Maksimum bahis miktarı **250.000** ${nexuscoin} olabilir!`);
                }
            }
            
            if (isNaN(betAmount) || betAmount <= 0) {
                return message.reply(`${EMOJIS.ERROR} Geçerli bir bahis miktarı girmelisin!`);
            }
            
            if (currentBalance < betAmount) {
                return message.reply(`${EMOJIS.ERROR} Yetersiz bakiye! Mevcut bakiyen: **${currentBalance.toLocaleString()}** ${nexuscoin}`);
            }
        }

        // ===== KART DESTESİ EMOJİLERİ =====
        const cardEmojiMap = {
            'A_spades': '🂡', '2_spades': '🂢', '3_spades': '🂣', '4_spades': '🂤', '5_spades': '🂥', '6_spades': '🂦', '7_spades': '🂧', '8_spades': '🂨', '9_spades': '🂩', '10_spades': '🂪', 'J_spades': '🂫', 'Q_spades': '🂬', 'K_spades': '🂭',
            'A_hearts': '🂱', '2_hearts': '🂲', '3_hearts': '🂳', '4_hearts': '🂴', '5_hearts': '🂵', '6_hearts': '🂶', '7_hearts': '🂷', '8_hearts': '🂸', '9_hearts': '🂹', '10_hearts': '🂺', 'J_hearts': '🂻', 'Q_hearts': '🂼', 'K_hearts': '🂽',
            'A_diamonds': '🃁', '2_diamonds': '🃂', '3_diamonds': '🃃', '4_diamonds': '🃄', '5_diamonds': '🃅', '6_diamonds': '🃆', '7_diamonds': '🃇', '8_diamonds': '🃈', '9_diamonds': '🃉', '10_diamonds': '🃊', 'J_diamonds': '🃋', 'Q_diamonds': '🃌', 'K_diamonds': '🃍',
            'A_clubs': '🃑', '2_clubs': '🃒', '3_clubs': '🃓', '4_clubs': '🃔', '5_clubs': '🃕', '6_clubs': '🃖', '7_clubs': '🃗', '8_clubs': '🃘', '9_clubs': '🃙', '10_clubs': '🃚', 'J_clubs': '🃛', 'Q_clubs': '🃜', 'K_clubs': '🃝'
        };

        const hiddenCard = getEmoji('card_back', '🂠');

        function displayCard(card: any) {
            const emojiName = `${card.rank}_${card.suit}`;
            return getEmoji(emojiName, (cardEmojiMap as Record<string, string>)[emojiName] || '🃏');
        }

        function calculateHand(hand: any) {
            let value = 0, aces = 0;
            for (const card of hand) {
                if (card.rank === 'A') { aces++; value += 11; }
                else if (['K', 'Q', 'J'].includes(card.rank)) { value += 10; }
                else { value += parseInt(card.rank); }
            }
            while (value > 21 && aces > 0) { value -= 10; aces--; }
            return value;
        }

        function displayHand(hand: any, hideLast = false) {
            let cards = hand.map((card: any) => displayCard(card));
            if (hideLast) cards[cards.length - 1] = hiddenCard;
            return cards.join(' ');
        }

        // --- AKTİF OYUN KONTROLÜ ---
        let deck: any[] = [];
        let playerHand: any[] = [];
        let dealerHand: any[] = [];
        let isContinuedGame = false;

        if (oldGame) {
            deck = oldGame.deck;
            playerHand = oldGame.playerHand;
            dealerHand = oldGame.dealerHand;
            isContinuedGame = true;
        } else {
            // Yeni Oyun
            const suits = ['spades', 'clubs', 'hearts', 'diamonds'];
            const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
            let currentId = 1;
            for (const suit of suits) {
                for (const rank of ranks) {
                    deck.push({ rank, suit, id: currentId });
                    currentId++;
                }
            }
            // Karıştırma
            for (let i = deck.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [deck[i], deck[j]] = [deck[j], deck[i]];
            }

            playerHand = [deck.pop(), deck.pop()];
            dealerHand = [deck.pop(), deck.pop()];
            
            // Yeni oyun başladığı için bakiyeden düş
            if (!(await pgDb.removeBalance(userId, betAmount))) {
                return message.reply(`${EMOJIS.ERROR} İşlem sırasında bir hata oluştu, lütfen tekrar dene.`);
            }
        }

        function drawCard() { return deck.pop(); }

        // OwO bj stili embed
        function buildEmbed(showDealer = false, result: any = null, customPlayerDisplay = null, customDealerDisplay = null) {
            const pValue = customPlayerDisplay ? calculateHand(playerHand.slice(0, -1)) : calculateHand(playerHand);

            let dealerDisplay, dealerScoreText;
            if (customDealerDisplay) {
                dealerDisplay = customDealerDisplay;
                const visibleValue = calculateHand(dealerHand.slice(0, -1));
                dealerScoreText = `[${visibleValue}+?]`;
            } else if (showDealer) {
                dealerDisplay = displayHand(dealerHand);
                dealerScoreText = `[${calculateHand(dealerHand)}]`;
            } else {
                let cards = dealerHand.map((card, index) => index === 1 ? hiddenCard : displayCard(card));
                dealerDisplay = cards.join(' ');
                
                const visibleCards = dealerHand.filter((_, index) => index !== 1);
                const visibleValue = calculateHand(visibleCards);
                dealerScoreText = `[${visibleValue}+?]`;
            }

            const playerDisplay = customPlayerDisplay ? customPlayerDisplay : displayHand(playerHand);
            const playerScoreText = (pValue === 21) ? `[${pValue}]*` : `[${pValue}]`;

            let color = '#2B2D31';
            let statusText = `-# ${EMOJIS.getEmoji('DICE')} ~ oyun devam ediyor`;
            if (isContinuedGame && !result) {
                statusText = `-# ${EMOJIS.getEmoji('DICE')} ~ önceki oyuna devam ediliyor`;
            }

            if (result) {
                if (result.type === 'win') { color = '#57F287'; statusText = result.detail || `-# **${(betAmount * 2).toLocaleString()}** ${nexuscoin} kazandın!`; }
                else if (result.type === 'lose') { color = '#ED4245'; statusText = result.detail || `-# **${betAmount.toLocaleString()}** ${nexuscoin} kaybettin...`; }
                else if (result.type === 'tie') { color = '#FEE75C'; statusText = result.detail || `-# Berabere! Bahsin iade edildi.`; }
                else if (result.type === 'blackjack') { color = '#FFD700'; statusText = result.detail || `-# 🃏 BLACKJACK! **${(betAmount * 2).toLocaleString()}** ${nexuscoin} kazandın!`; }
                else if (result.type === 'timeout') { color = '#95A5A6'; statusText = result.detail || `**${EMOJIS.getEmoji('STOPWATCH')} |** Bu oturumun süresi doldu. Devam etmek için komutu tekrar yazın.`; }
            }

            return new EmbedBuilder()
                .setColor(color as any)
                .setDescription(`**${message.author.username}**, blackjack oynamak için ${betAmount.toLocaleString()} bahis yatırdın`)
                .addFields(
                    { name: `Kurpiyer  ${dealerScoreText}`, value: dealerDisplay, inline: true },
                    { name: `${message.author.username}  ${playerScoreText}`, value: playerDisplay, inline: true },
                    { name: '\u200b', value: statusText, inline: false }
                );
        }

        function sleep(ms: any) { return new Promise(resolve => setTimeout(resolve, ms)); }

        // Dealer oynama ve animasyon
        async function dealerPlay(gameMsg: any, playerBusted: any) {
            await pgDb.deleteBlackjackGame(userId); // Oyun bittiğinde veritabanından sil
            await gameMsg.reactions.removeAll().catch(() => {});

            await gameMsg.edit({ embeds: [buildEmbed(false)] }).catch(() => {});
            await sleep(600);
            await gameMsg.edit({ embeds: [buildEmbed(true)] }).catch(() => {});
            await sleep(600);

            if (!playerBusted) {
                while (calculateHand(dealerHand) < 17) {
                    dealerHand.push(drawCard());
                    // Normal kapalı (arkası dönük) gösterme (beklerken flip animasyonu gibi)
                    await gameMsg.edit({ embeds: [buildEmbed(true, null, null, displayHand(dealerHand, true))] }).catch(() => {});
                    await sleep(600);
                    // Normal statik gösterme
                    await gameMsg.edit({ embeds: [buildEmbed(true)] }).catch(() => {});
                    await sleep(500);
                }
            }

            const finalP = calculateHand(playerHand);
            const finalD = calculateHand(dealerHand);

            let result;
            if (playerBusted) { result = { type: 'lose', detail: `-# ${EMOJIS.getEmoji('SKULL')} ~ **BATTIN!** **${betAmount.toLocaleString()}** ${nexuscoin} kaybettin...` }; }
            else if (finalD > 21) { 
                result = { type: 'win', detail: `-# 🎰 ~ Kurpiyer **BATTI!** **${(betAmount * 2).toLocaleString()}** ${nexuscoin} kazandın!` }; 
                await pgDb.addBalance(userId, betAmount * 2);
            }
            else if (finalP > finalD) { 
                result = { type: 'win' }; 
                await pgDb.addBalance(userId, betAmount * 2);
            }
            else if (finalP === finalD) { 
                result = { type: 'tie' }; 
                await pgDb.addBalance(userId, betAmount);
            }
            else { result = { type: 'lose' }; }

            await gameMsg.edit({ embeds: [buildEmbed(true, result)] }).catch(() => {});
        }

        // --- SADECE YENİ OYUNDA DOĞAL BLACKJACK KONTROLÜ ---
        if (!isContinuedGame) {
            const pInit = calculateHand(playerHand);
            const dInit = calculateHand(dealerHand);

            if (pInit === 21 || dInit === 21) {
                let result;
                if (pInit === 21 && dInit === 21) { 
                    result = { type: 'tie', detail: `-# ⚖️ ~ İki taraf da Blackjack! Berabere!` }; 
                    await pgDb.addBalance(userId, betAmount);
                }
                else if (pInit === 21) { 
                    result = { type: 'blackjack' }; 
                    await pgDb.addBalance(userId, betAmount * 2);
                }
                else { result = { type: 'lose', detail: `-# ${EMOJIS.getEmoji('SKULL')} ~ Kurpiyer Blackjack yaptı! **${betAmount.toLocaleString()}** ${nexuscoin} kaybettin...` }; }
                await message.channel.send({ embeds: [buildEmbed(true, result)] });
                return;
            }
        }

        // Oyun mesajını gönder
        const gameMsg = await message.channel.send({ embeds: [buildEmbed(false)] });

        await gameMsg.react('👊');
        await gameMsg.react('🛑');

        const filter = (reaction: any, user: any) => ['👊', '🛑'].includes(reaction.emoji.name) && user.id === message.author.id;
        const collector = gameMsg.createReactionCollector({ filter, time: 60000 }); // OwO gibi 60 sn timeout

        // Veritabanına kaydet
        await pgDb.saveBlackjackGame(userId, deck, playerHand, dealerHand, betAmount);

        let gameEnded = false;
        let isProcessing = false; // Spam koruması için kilit

        collector.on('collect', async (reaction: any, user: any) => {
            if (gameEnded || isProcessing) return;
            isProcessing = true;
            try { await reaction.users.remove(user.id); } catch (e) {}

            if (reaction.emoji.name === '👊') {
                playerHand.push(drawCard());

                // Kart çevirme animasyonu - card_back belirir sonra açılır
                await gameMsg.edit({ embeds: [buildEmbed(false, null, displayHand(playerHand, true))] }).catch(() => {});
                await sleep(600);

                // Kart açılır
                await gameMsg.edit({ embeds: [buildEmbed(false)] }).catch(() => {});

                const pValue = calculateHand(playerHand);
                if (pValue > 21) { 
                    gameEnded = true; collector.stop('bust'); await dealerPlay(gameMsg, true); 
                    isProcessing = false; return; 
                }

                if (pValue === 21) { 
                    gameEnded = true; collector.stop('21'); await dealerPlay(gameMsg, false); 
                    isProcessing = false; return; 
                }

                // Güncel durumu hemen DB'ye kaydet (Sadece oyuncunun elini güncelliyoruz)
                await pgDb.saveBlackjackGame(userId, deck, playerHand, dealerHand, betAmount);
                
            } else if (reaction.emoji.name === '🛑') {
                gameEnded = true;
                collector.stop('stand');
                await dealerPlay(gameMsg, false);
            }
            
            isProcessing = false; // İşlem bitti, kilidi aç
        });

        collector.on('end', async (collected: any, reason: any) => {
            if (gameEnded) return; // Eğer oyun zaten bitmişse (hit/stand ile) hiçbir şey yapma
            
            // Eğer süre dolmuşsa (60 sn) -> Oyun DURAKLATILIR. (Veritabanından SİLİNMEZ).
            if (reason === 'time') {
                gameEnded = true;
                await gameMsg.reactions.removeAll().catch(() => {});
                
                // Oyuncuya devam edebileceğini belirten mesajı at (OwO stili)
                await gameMsg.edit({ content: `**${EMOJIS.CLOCK} |** Bu oturumun süresi doldu. Devam etmek için komutu tekrar yazın.`, embeds: [buildEmbed(false, { type: 'timeout' })] }).catch(() => {});
            }
        });
    }
};
