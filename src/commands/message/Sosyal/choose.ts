import EMOJIS = require('../../../utils/emojis');
const cooldowns = new Map();
const userSpamCount = new Map();
const activeCooldownWarnings = new Set();
const activeSpamWarnings = new Set();

export = {
    name: 'choose',
    description: 'Verilen seçenekler arasından rastgele birini seçer.',
    category: 'Eğlence',
    usage: `.choose <seçenek1>, <seçenek2>`,
    aliases: ['sec', 'seç'],
    
    async execute(message: any, args: any) {
        const cooldownTime = 6000; // 6 saniye
        const now = Date.now();
        const userId = message.author.id;

        // --- SPAM (RATE LIMIT) KONTROLÜ ---
        let count = userSpamCount.get(userId) || 0;
        count++;
        userSpamCount.set(userId, count);

        setTimeout(() => {
            if (userSpamCount.has(userId)) {
                let currentCount = userSpamCount.get(userId);
                if (currentCount > 0) userSpamCount.set(userId, currentCount - 1);
            }
        }, 3000);

        if (count >= 3) {
            if (!activeSpamWarnings.has(userId)) {
                activeSpamWarnings.add(userId);
                message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**, Lütfen yavaşla~ Benim için biraz fazla hızlısın :c`).then((msg: any) => {
                    setTimeout(() => {
                        msg.delete().catch(() => { });
                        activeSpamWarnings.delete(userId);
                    }, 4000);
                });
            }
            return;
        }

        // --- NORMAL COOLDOWN KONTROLÜ ---
        if (cooldowns.has(userId)) {
            const expirationTime = cooldowns.get(userId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(userId)) {
                    activeCooldownWarnings.add(userId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => { }), timeLeftMs);
                    });
                }
                return;
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => {
            cooldowns.delete(userId);
            activeCooldownWarnings.delete(userId);
        }, cooldownTime);

        if (!args.length) {
            return message.reply(`${EMOJIS.ERROR} Lütfen arasından seçim yapmam için seçenekler girin! (Örn: \`${message.prefix || '.'}choose seçenek1, seçenek2\`)`);
        }

        const rawInput = args.join(' ');
        let choices = [];
        
        // Virgül içeriyorsa virgüle göre ayır, yoksa boşluklara göre ayır
        if (rawInput.includes(',')) {
            choices = rawInput.split(',').map((c: any) => c.trim()).filter((c: any) => c.length > 0);
        } else {
            choices = args.map((c: any) => c.trim()).filter((c: any) => c.length > 0);
        }

        if (choices.length < 2) {
            return message.reply(`${EMOJIS.ERROR} Seçim yapabilmem için en az 2 geçerli seçenek belirtmelisin!`);
        }

        // Tamamen eşit ihtimalle bir seçenek belirle
        const randomIndex = Math.floor(Math.random() * choices.length);
        const selected = choices[randomIndex];

        // Ekranda görünen İngilizce kalıplar (OwO botu tarzı)
        const prefixes = [
            "kesinlikle",
            "bence",
            "seçimim",
            "bunu seçerdim:",
            "sanırım",
            "kesinlikle bu olmalı:",
            "diyebilirim ki"
        ];
        
        const randomPrefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        
        // Kullanıcının sunucu içi adı
        const displayName = message.member ? message.member.displayName : message.author.username;

        // Çıktı formatı
        const text = `<:nc_dice:1586817933689229494> | **${displayName}**, ${randomPrefix} **${selected}**!`;
        return message.channel.send(text);
    }
};
