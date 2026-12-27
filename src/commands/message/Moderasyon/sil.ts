import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'sil',
    description: 'Mesaj temizleme/silme komutları',
    category: 'Moderasyon',
    aliases: ['temizle', 'clear'],
    permissions: [PermissionFlagsBits.ManageMessages],

    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü (Yönetici, Mesajları Yönet yetkisi veya Bot Sahibi)
            const OWNER_IDS = ['854601422150696960'];
            const hasPerm = message.member.permissions.has(PermissionFlagsBits.ManageMessages) || OWNER_IDS.includes(message.author.id);

            if (!hasPerm) {
                const reply = await message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısınız!`);
                setTimeout(() => {
                    message.delete().catch(() => {});
                    reply.delete().catch(() => {});
                }, 3000);
                return;
            }

            // 1. Komut parametresi yoksa varsayılan veya yardım göster
            if (!args[0]) {
                return showHelp(message);
            }

            const firstArg = args[0].toLowerCase();

            // Eğer sayı girildiyse varsayılan silme çalışsın (Örn: .sil 50)
            if (!isNaN(firstArg)) {
                return await clearDefault(message, parseInt(String(firstArg)));
            }

            // Alt komutları işle
            switch (firstArg) {
                case 'bot':
                    await clearBotMessages(message, args[1]);
                    break;

                case 'user':
                case 'kullanıcı':
                case 'üye':
                    await clearUserMessages(message, args[1], args[2]);
                    break;

                case 'embeds':
                case 'embed':
                    await clearEmbeds(message, args[1]);
                    break;

                case 'files':
                case 'dosya':
                case 'dosyalar':
                    await clearFiles(message, args[1]);
                    break;

                case 'links':
                case 'link':
                case 'linkler':
                    await clearLinks(message, args[1]);
                    break;

                case 'pins':
                case 'sabitler':
                    await clearPins(message, args[1]);
                    break;

                case 'all':
                case 'hepsi':
                case 'tümü':
                    await clearAllMessages(message, args[1]);
                    break;

                case 'help':
                case 'yardım':
                    await showHelp(message);
                    break;

                default:
                    await showHelp(message);
            }

        } catch (error: any) {
            console.error('❌ Sil komutu hatası:', error);
            message.reply(`${EMOJIS.ERROR} Bir hata oluştu!`).then((msg: any) => {
                setTimeout(() => msg.delete().catch(() => {}), 5000);
            });
        }
    }
};

// YARDIM MENÜSÜ
async function showHelp(message: any) {
    const prefix = message.prefix || '.';
    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle('🧹 Mesaj Silme (.sil) Komutları')
        .setDescription(`${EMOJIS.PIN} **Not:** Sabitlenmiş (pinned) mesajlar silinme işlemlerinden **otomatik olarak korunur**.`)
        .addFields(
            {
                name: `${EMOJIS.BOLT} Hızlı Silme`,
                value: `\`${prefix}sil <miktar>\`\nSon mesajları siler (1-100)\n\`${prefix}sil all [miktar]\`\nMesajları toplu siler`,
                inline: false
            },
            {
                name: `${EMOJIS.BOT} Bot Mesajları`,
                value: `\`${prefix}sil bot [miktar]\`\nBot mesajlarını siler`,
                inline: true
            },
            {
                name: `${EMOJIS.USER} Kullanıcı Mesajları`,
                value: `\`${prefix}sil user @kullanıcı [miktar]\`\nBelirtilen kullanıcının mesajlarını siler`,
                inline: true
            },
            {
                name: `${EMOJIS.LINK} Link & Dosyalar`,
                value: `\`${prefix}sil links [miktar]\`\nLink içeren mesajları siler\n\`${prefix}sil files [miktar]\`\nDosya içeren mesajları siler`,
                inline: false
            },
            {
                name: '📎 Embed & Sabitlenmiş',
                value: `\`${prefix}sil embeds [miktar]\`\nEmbed mesajları siler\n\`${prefix}sil pins [miktar]\`\nSabitlenmiş mesajları kaldırır ve siler`,
                inline: false
            }
        )
        .setFooter({ text: `Örnek: ${prefix}sil 50 veya ${prefix}sil bot 20` })
        .setTimestamp();

    await message.channel.send({ embeds: [embed] });
}

// ⚡ VARSAYILAN TEMİZLEME (SON MESAJLAR - SABİTLENMİŞLER KORUNUR)
async function clearDefault(message: any, amount = 50) {
    try {
        const limit = Math.min(Math.max(parseInt(String(amount)) || 50, 1), 100);

        // Mesajları çek (+1 komut mesajı için)
        const fetched = await message.channel.messages.fetch({ limit: Math.min(limit + 1, 100) });
        
        // Sabitlenmiş mesajları ve komutun kendisini ayırt et, sadece sabitlenmemişleri al
        const toDelete = fetched.filter((msg: any) => !msg.pinned);

        const deleted = await message.channel.bulkDelete(toDelete, true);

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${deleted.size}** adet mesaj silindi! ${EMOJIS.PIN} *(Sabitlenmiş mesajlar korundu)*`);
        setTimeout(() => report.delete().catch(() => {}), 4000);

    } catch (error: any) {
        console.error('clearDefault error:', error);
        message.reply(`${EMOJIS.ERROR} Mesajlar silinirken hata oluştu! 14 günden eski mesajlar toplu silinemez.`).then((m: any) => setTimeout(() => m.delete().catch(() => {}), 5000));
    }
}

// 🤖 BOT MESAJLARINI TEMİZLE (SABİTLENMİŞLER KORUNUR)
async function clearBotMessages(message: any, amount = 50) {
    try {
        const limit = parseInt(String(amount)) || 50;
        const fetched = await message.channel.messages.fetch({ limit: 100 });
        const botMessages = fetched.filter((msg: any) => msg.author.bot && !msg.pinned);

        const toDelete = (Array.from(botMessages.values()) as any[]).slice(0, limit);
        const deleted = await message.channel.bulkDelete(toDelete, true);

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${deleted.size}** adet bot mesajı silindi! ${EMOJIS.PIN} *(Sabitlenmiş mesajlar korundu)*`);
        setTimeout(() => {
            message.delete().catch(() => {});
            report.delete().catch(() => {});
        }, 4000);

    } catch (error: any) {
        message.reply(`${EMOJIS.ERROR} Bot mesajları silinirken hata oluştu!`);
    }
}

// 👤 KULLANICI MESAJLARINI TEMİZLE (SABİTLENMİŞLER KORUNUR)
async function clearUserMessages(message: any, userArg: any, amount = 50) {
    try {
        const user = message.mentions.users.first();
        if (!user) {
            return message.reply(`${EMOJIS.ERROR} Lütfen bir kullanıcı etiketleyin!`).then((m: any) => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        const limit = parseInt(String(amount)) || 50;
        const fetched = await message.channel.messages.fetch({ limit: 100 });
        const userMessages = fetched.filter((msg: any) => msg.author.id === user.id && !msg.pinned);

        const toDelete = (Array.from(userMessages.values()) as any[]).slice(0, limit);
        const deleted = await message.channel.bulkDelete(toDelete, true);

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${user.username}** kullanıcısına ait **${deleted.size}** adet mesaj silindi! ${EMOJIS.PIN} *(Sabitlenmiş mesajlar korundu)*`);
        setTimeout(() => {
            message.delete().catch(() => {});
            report.delete().catch(() => {});
        }, 4000);

    } catch (error: any) {
        message.reply(`${EMOJIS.ERROR} Kullanıcı mesajları silinirken hata oluştu!`);
    }
}

// 📎 EMBED İÇEREN MESAJLARI TEMİZLE (SABİTLENMİŞLER KORUNUR)
async function clearEmbeds(message: any, amount = 50) {
    try {
        const limit = parseInt(String(amount)) || 50;
        const fetched = await message.channel.messages.fetch({ limit: 100 });
        const embedMessages = fetched.filter((msg: any) => msg.embeds.length > 0 && !msg.pinned);

        const toDelete = (Array.from(embedMessages.values()) as any[]).slice(0, limit);
        const deleted = await message.channel.bulkDelete(toDelete, true);

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${deleted.size}** adet embed içeren mesaj silindi! ${EMOJIS.PIN} *(Sabitlenmiş mesajlar korundu)*`);
        setTimeout(() => {
            message.delete().catch(() => {});
            report.delete().catch(() => {});
        }, 4000);

    } catch (error: any) {
        message.reply(`${EMOJIS.ERROR} Embed mesajları silinirken hata oluştu!`);
    }
}

// 📁 DOSYA İÇEREN MESAJLARI TEMİZLE (SABİTLENMİŞLER KORUNUR)
async function clearFiles(message: any, amount = 50) {
    try {
        const limit = parseInt(String(amount)) || 50;
        const fetched = await message.channel.messages.fetch({ limit: 100 });
        const fileMessages = fetched.filter((msg: any) => msg.attachments.size > 0 && !msg.pinned);

        const toDelete = (Array.from(fileMessages.values()) as any[]).slice(0, limit);
        const deleted = await message.channel.bulkDelete(toDelete, true);

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${deleted.size}** adet dosya içeren mesaj silindi! ${EMOJIS.PIN} *(Sabitlenmiş mesajlar korundu)*`);
        setTimeout(() => {
            message.delete().catch(() => {});
            report.delete().catch(() => {});
        }, 4000);

    } catch (error: any) {
        message.reply(`${EMOJIS.ERROR} Dosya mesajları silinirken hata oluştu!`);
    }
}

// 🔗 LİNK İÇEREN MESAJLARI TEMİZLE (SABİTLENMİŞLER KORUNUR)
async function clearLinks(message: any, amount = 50) {
    try {
        const limit = parseInt(String(amount)) || 50;
        const fetched = await message.channel.messages.fetch({ limit: 100 });
        const linkMessages = fetched.filter((msg: any) =>
            !msg.pinned && msg.content.match(/(https?:\/\/[^\s]+)|(discord\.gg\/[^\s]+)|(discordapp\.com\/[^\s]+)/gi)
        );

        const toDelete = (Array.from(linkMessages.values()) as any[]).slice(0, limit);
        const deleted = await message.channel.bulkDelete(toDelete, true);

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${deleted.size}** adet link içeren mesaj silindi! ${EMOJIS.PIN} *(Sabitlenmiş mesajlar korundu)*`);
        setTimeout(() => {
            message.delete().catch(() => {});
            report.delete().catch(() => {});
        }, 4000);

    } catch (error: any) {
        message.reply(`${EMOJIS.ERROR} Link mesajları silinirken hata oluştu!`);
    }
}

// 📌 SABİTLENMİŞ MESAJLARI TEMİZLE (Özel olarak .sil pins çağrıldığında)
async function clearPins(message: any, amount = 50) {
    try {
        const limit = parseInt(String(amount)) || 50;
        const pinnedMessages = await message.channel.messages.fetchPinned();

        let deleted = 0;
        const toDelete = (Array.from(pinnedMessages.values()) as any[]).slice(0, limit);

        for (const msg of toDelete) {
            try {
                await msg.unpin();
                await msg.delete().catch(() => {});
                deleted++;
                await delay(100);
            } catch (e: any) { /* ignore */ }
        }

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${deleted}** adet sabitlenmiş mesaj kaldırıldı ve silindi!`);
        setTimeout(() => {
            message.delete().catch(() => {});
            report.delete().catch(() => {});
        }, 4000);

    } catch (error: any) {
        message.reply(`${EMOJIS.ERROR} Sabitlenmiş mesajlar silinirken hata oluştu!`);
    }
}

// ⚡ TÜM MESAJLARI TEMİZLE (SABİTLENMİŞLER KORUNUR)
async function clearAllMessages(message: any, amount = 50) {
    try {
        const limit = Math.min(Math.max(parseInt(String(amount)) || 50, 1), 100);
        const fetched = await message.channel.messages.fetch({ limit: Math.min(limit + 1, 100) });
        const toDelete = fetched.filter((msg: any) => !msg.pinned);

        const deleted = await message.channel.bulkDelete(toDelete, true);

        const report = await message.channel.send(`${EMOJIS.SUCCESS} **${deleted.size}** adet mesaj silindi! ${EMOJIS.PIN} *(Sabitlenmiş mesajlar korundu)*`);
        setTimeout(() => report.delete().catch(() => {}), 4000);

    } catch (error: any) {
        message.reply(`${EMOJIS.ERROR} Mesajlar silinirken hata oluştu!`);
    }
}

// ⏳ RATE LİMİT İÇİN BEKLEME
function delay(ms: any) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
