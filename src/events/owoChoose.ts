import EMOJIS = require('../utils/emojis');
/**
 * OwO Choose Otomatik Silme Sistemi
 * 
 * Kullanıcı "wchoose isim1,isim2,isim3,..." yazdığında listeyi kaydeder.
 * OwO botu cevap verdiğinde seçilen ismi listeden silip güncellenmiş listeyi
 * code block formatında geri atar.
 */

const OWO_BOT_ID = '408785106942164992';

// Aktif oyunları bellekte tut (userId -> { channelId, text, displayName })
const activeGames = new Map();

export = {
    name: 'messageCreate',
    once: false,

    async execute(message: any) {
        // Bot mesajlarını kontrol et (sadece OwO botu)
        if (message.author.id === OWO_BOT_ID) {
            return handleOwoResponse(message);
        }

        // Kullanıcı mesajlarını kontrol et
        if (message.author.bot) return;

        const content = message.content.trim();

        // wchoose ile başlayan mesajları yakala
        if (content.toLowerCase().startsWith('wchoose ')) {
            const text = content.slice('wchoose '.length).trim();
            if (!text) return;

            // Kullanıcının oyununu kaydet
            activeGames.set(message.author.id, {
                channelId: message.channel.id,
                text: text,
                displayName: message.member?.displayName || message.author.username
            });
            
            // Onay mesajı gönderebiliriz ama isteğe bağlı, loglayalım
            console.log(`wchoose oyunu başlatıldı: ${message.author.username}`);
        }
    }
};

async function handleOwoResponse(message: any) {
    // OwO bot'un choose yanıtı formatı: **🎲 | `iRaxsy**, I like **joz3**!
    if (!message.content.includes('<:nc_dice:1586817933689229494> |')) return;

    // Seçilen ismi çıkar: son **...** arasındaki değer
    const boldMatches = message.content.match(/\*\*([^*]+)\*\*/g);
    if (!boldMatches || boldMatches.length < 2) return;

    // Son bold değer seçilen isimdir
    const chosenName = boldMatches[boldMatches.length - 1].replace(/\*\*/g, '').trim();
    if (!chosenName) return;

    // İlk bold değerden kullanıcı adını çıkar
    const mentionedName = boldMatches[0].replace(/\*\*/g, '').replace(/`/g, '').trim();

    // Hangi kullanıcıya ait olduğunu bul
    let foundUserId = null;

    for (const [userId, gameData] of activeGames.entries()) {
        // Aynı kanalda mı kontrol et
        if (gameData.channelId !== message.channel.id) continue;

        // Kullanıcı adı eşleşiyor mu (OwO bazen geri ismin bir kısmını veya display name'i yazar)
        if (mentionedName.includes(gameData.displayName) ||
            gameData.displayName.includes(mentionedName.replace('<:nc_dice:1586817933689229494> |', '').trim())) {
            foundUserId = userId;
            break;
        }
    }

    // Kullanıcı bulunamazsa kanalda en son wchoose yazan kişiyi al (fallback)
    if (!foundUserId) {
        for (const [userId, gameData] of activeGames.entries()) {
            if (gameData.channelId === message.channel.id) {
                foundUserId = userId;
                break;
            }
        }
    }

    if (!foundUserId) return;

    const gameData = activeGames.get(foundUserId);
    if (!gameData) return;

    // Mevcut text'ten seçilen ismi sil
    const names = gameData.text.split(',').map((n: any) => n.trim()).filter((n: any) => n.length > 0);

    // Seçilen ismi bul ve sil (büyük/küçük harf duyarsız)
    const index = names.findIndex((n: any) => n.toLowerCase() === chosenName.toLowerCase());

    if (index === -1) {
        // Seçilen isim listede yok
        return;
    }

    // İsmi listeden kaldır
    names.splice(index, 1);

    if (names.length === 0) {
        // Liste bitti
        await message.channel.send(`${EMOJIS.SUCCESS} **Tüm isimler seçildi! Liste boş.**`).catch(() => {});
        activeGames.delete(foundUserId);
        return;
    }

    // Güncellenmiş listeyi oluştur
    const updatedText = names.join(',');

    // Güncellenmiş text'i code block formatında gönder
    await message.channel.send(`\`\`\`\nwchoose ${updatedText}\n\`\`\``).catch(() => {});

    // Oyun verisini güncelle
    gameData.text = updatedText;
    activeGames.set(foundUserId, gameData);
}
