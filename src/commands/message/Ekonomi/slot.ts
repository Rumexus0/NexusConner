import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import * as pgDb from '../../../handlers/pgClient';

const cooldowns = new Map();
const userSpamCount = new Map(); // Spam mesajı için sayaç
const activeCooldownWarnings = new Set(); // Cooldown mesajı bir kez atılsın diye
const activeSpamWarnings = new Set(); // Spam mesajı bir kez atılsın diye

export = {
    name: 's',
    aliases: ['slot', 'slots'],
    description: 'Slot makinesi oynatır',
    category: 'Oyun',

    async execute(message: any, args: any) {
        // Emojileri ismine göre bulma fonksiyonu
        const getEmoji = (name: any, fallback: any) => {
            // Botun görebildiği tüm emojiler arasından isme göre arıyoruz
            const emoji = message.client.emojis.cache.find((e: any) => e.name === name);
            if (emoji) return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
            return fallback; // Eğer emoji bulunamazsa standart emojiyi kullanır
        };

        const nexuscoin = '<:nexuscoin:1523468238217019432>';

        const cooldownTime = 10000; // 10 saniye (milisaniye cinsinden)
        const now = Date.now();
        const userId = message.author.id;

        // --- SPAM (RATE LIMIT) KONTROLÜ ---
        // Kullanıcının spam sayacını artır
        let count = userSpamCount.get(userId) || 0;
        count++;
        userSpamCount.set(userId, count);

        // 3 saniye sonra spam sayacını bir azalt
        setTimeout(() => {
            if (userSpamCount.has(userId)) {
                let currentCount = userSpamCount.get(userId);
                if (currentCount > 0) userSpamCount.set(userId, currentCount - 1);
            }
        }, 3000);

        // Eğer çok fazla (3 veya daha fazla) ardışık komut girerse spam uyarısı ver
        if (count >= 3) {
            if (!activeSpamWarnings.has(userId)) {
                activeSpamWarnings.add(userId);
                message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**, Lütfen yavaşla~ Benim için biraz fazla hızlısın :c`).then((msg: any) => {
                    setTimeout(() => {
                        msg.delete().catch(() => {});
                        activeSpamWarnings.delete(userId); // Mesaj silinince kilidi aç
                    }, 4000); // 4 saniye sonra sil
                });
            }
            return; // Komutu tamamen sessizce yok say
        }

        // --- NORMAL COOLDOWN KONTROLÜ (10 Saniye) ---
        if (cooldowns.has(userId)) {
            const expirationTime = cooldowns.get(userId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(userId)) {
                    activeCooldownWarnings.add(userId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs); // Geri sayım bittiği an uyarı mesajını sil
                    });
                }
                return; // Zaten uyarı atıldıysa sessizce yok say
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => {
            cooldowns.delete(userId);
            activeCooldownWarnings.delete(userId); // Cooldown bitince kilidi aç
        }, cooldownTime);

        // --- BAHİS SİSTEMİ (Cooldown'dan sonra) ---
        let betAmount = 0;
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

        const kiraz = '<:slot_kiraz:1523524219814543422>';
        const plus = '<:slot_plus:1523524260117745724>';
        const cilek = '<:slot_cilek:1523524293856591982>';
        const bar = '<:slot_bar:1523524332528341122>';
        const muz = '<:slot_muz:1523524374043295824>';
        const slotAnim = '<a:slot_animation:1523524401923100764>';

        // Mesaj Formatlayıcı
        const formatMessage = (r1: any, r2: any, r3: any, isFinished: any, isWin: any, winAmount: any, winReason: any) => {
            let status = '';
            let color = '#2B2D31';
            
            if (isFinished) {
                if (isWin) {
                    status = `**${winAmount}** ${nexuscoin} kazandı!`;
                    color = '#57F287';
                } else {
                    status = `ve hepsini kaybetti... :c`;
                    color = '#ED4245';
                }
            }

            let desc = `**  \`___SLOTS___\`**\n\` \` ${r1} ${r2} ${r3} \` \` **${message.author.username}** **${betAmount.toLocaleString()}** ${nexuscoin} oynadı\n  \`|         |\`   ${status}\n  \`|         |\``;
            if (isFinished && isWin && winReason) {
                desc += `\n> ${EMOJIS.SPARKLE} *${winReason}*`;
            }

            return new EmbedBuilder()
                .setColor(color as any)
                .setDescription(desc);
        };

        // Bahis miktarını düşür
        if (!(await pgDb.removeBalance(userId, betAmount))) {
            return message.reply(`${EMOJIS.ERROR} İşlem sırasında bir hata oluştu, lütfen tekrar dene.`);
        }

        const loadingMsg = await message.channel.send({ embeds: [formatMessage(slotAnim, slotAnim, slotAnim, false, 0, '', 0)] });

        // TABLOYA GÖRE SLOT MANTIĞI
        const chance = Math.random() * 100;
        let results: string[] = [];
        let multiplier = 0;
        let winReason = '';

        const getRandomAny = (exclude: string[] = []) => {
            const symbols = [muz, cilek, kiraz, bar, plus];
            const valid = symbols.filter(s => !exclude.includes(s));
            return valid[Math.floor(Math.random() * valid.length)];
        };

        if (chance <= 0.5) {
            // %0.5 - BAR BAR BAR
            results = [bar, bar, bar];
            multiplier = 25;
            winReason = 'JACKPOT! 3x Bar!';
        } else if (chance <= 1.3) { // 0.5 + 0.8 = 1.3
            // %0.8 - PLUS PLUS PLUS
            results = [plus, plus, plus];
            multiplier = 12;
            winReason = 'BÜYÜK KAZANÇ! 3x Plus!';
        } else if (chance <= 3.3) { // 1.3 + 2.0 = 3.3
            // %2.0 - MUZ MUZ MUZ
            results = [muz, muz, muz];
            multiplier = 6;
            winReason = '3x Muz!';
        } else if (chance <= 7.3) { // 3.3 + 4.0 = 7.3
            // %4.0 - ÇİLEK ÇİLEK ÇİLEK
            results = [cilek, cilek, cilek];
            multiplier = 4;
            winReason = '3x Çilek!';
        } else if (chance <= 15.3) { // 7.3 + 8.0 = 15.3
            // %8.0 - KİRAZ KİRAZ KİRAZ
            results = [kiraz, kiraz, kiraz];
            multiplier = 2;
            winReason = '3x Kiraz!';
        } else if (chance <= 47.3) { // 15.3 + 32.0 = 47.3
            // %25.0 - HERHANGİ İKİ AYNI
            multiplier = 1;
            winReason = 'İki eşleşme! (Amorti)';
            
            // Rastgele 1 eşleşen, 1 farklı sembol seç
            const sym1 = getRandomAny();
            const sym2 = getRandomAny([sym1]);
            
            // İki eşleşenin nerede duracağını belirle
            const pos = Math.floor(Math.random() * 3);
            if (pos === 0) results = [sym1, sym1, sym2];
            else if (pos === 1) results = [sym1, sym2, sym1];
            else results = [sym2, sym1, sym1];
        } else {
            // %63.5 - ÜÇÜ FARKLI
            multiplier = 0;
            const sym1 = getRandomAny();
            const sym2 = getRandomAny([sym1]);
            const sym3 = getRandomAny([sym1, sym2]);
            results = [sym1, sym2, sym3];
        }

        const isWin = multiplier > 0;
        const winAmount = Math.floor(betAmount * multiplier);
        const winAmountText = winAmount.toLocaleString();

        // --- HEYECANLI ANİMASYON ---

        // Adım 1: 1 saniye sonra sadece 1. EMOJİ belli olsun
        setTimeout(async () => {
            await loadingMsg.edit({ embeds: [formatMessage(results[0], slotAnim, slotAnim, false, 0, '', 0)] }).catch(() => { });

            // Adım 2: 700ms sonra 3. EMOJİ belli olsun (2. hala dönüyor)
            setTimeout(async () => {
                await loadingMsg.edit({ embeds: [formatMessage(results[0], slotAnim, results[2], false, 0, '', 0)] }).catch(() => { });

                // Adım 3: 1 saniye sonra 2. EMOJİ (son emoji) belli olsun ve oyun bitsin
                setTimeout(async () => {
                    if (isWin && winAmount > 0) {
                        await pgDb.addBalance(userId, winAmount);
                    }
                    await loadingMsg.edit({ embeds: [formatMessage(results[0], results[1], results[2], true, isWin, winAmountText, winReason)] }).catch(() => { });
                }, 1000);
            }, 700);
        }, 1000);
    }
};