import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField, type GuildMember } from 'discord.js';
import EMOJIS = require('./emojis');

/**
 * Kullanıcının sunucuda yetkili (Admin/Mod) olup olmadığını kontrol eder
 */
function isMemberStaff(member?: GuildMember | null): boolean {
    if (!member) return false;
    if (member.guild && member.guild.ownerId === member.id) return true;
    if (!member.permissions) return false;

    return member.permissions.has(PermissionsBitField.Flags.Administrator) ||
           member.permissions.has(PermissionsBitField.Flags.ManageGuild) ||
           member.permissions.has(PermissionsBitField.Flags.BanMembers) ||
           member.permissions.has(PermissionsBitField.Flags.KickMembers) ||
           member.permissions.has(PermissionsBitField.Flags.ManageMessages) ||
           member.permissions.has(PermissionsBitField.Flags.ModerateMembers) ||
           member.permissions.has(PermissionsBitField.Flags.ManageRoles);
}

// {p} = prefix placeholder — sunucunun gerçek prefix'i ile runtime'da değiştirilir
const CATEGORIES = [
    {
        key: 'main',
        label: 'Ana Sayfa',
        emoji: '<:nc_home:1586395822856343613>',
        description: 'Tüm yardım kategorilerini ve sistem özetlerini gör'
    },
    {
        key: 'moderasyon',
        label: 'Moderasyon & Güvenlik',
        emoji: `${EMOJIS.SHIELD}`,
        color: 0xED4245,
        staffOnlyCategory: true,
        description: 'Ban, kick, mute, jail, temizle ve koruma sistemlerini yönetir.',
        commands: [
            { name: '{p}ban @üye [sebep] | {p}unban <id>', desc: 'Kullanıcıyı süresiz/süreli yasaklar veya banı kaldırır.', staffOnly: true },
            { name: '{p}kick @üye [sebep]', desc: 'Kullanıcıyı sunucudan atar.', staffOnly: true },
            { name: '{p}mute @üye <süre> | {p}unmute @üye', desc: 'Metin kanallarında susturur veya susturmayı kaldırır.', staffOnly: true },
            { name: '{p}jail @üye <süre> | {p}unjail @üye', desc: 'Kullanıcıyı karantinaya/hapse atar veya hapisten çıkarır.', staffOnly: true },
            { name: '{p}temizle <sayı>', desc: 'Kanaldaki mesajları toplu siler (1-100).', staffOnly: true },
            { name: '{p}slowmod <süre>', desc: 'Kanalda mesaj yazma süresi kısıtlaması uygular.', staffOnly: true },
            { name: '{p}lock | {p}unlock', desc: 'Kanalı mesaj gönderimine kilitler veya açar.', staffOnly: true },
            { name: '{p}snipe', desc: 'Son silinen mesajı ve yazarını gösterir.' },
            { name: '{p}koruma', desc: 'Spam, reklam ve bot koruma panelini yönetir.', staffOnly: true },
            { name: '/clear | /slowmod', desc: 'Slash komutlarıyla mesaj temizleme ve yavaş mod.', staffOnly: true }
        ]
    },
    {
        key: 'istatistik',
        label: 'İstatistik & Sıralama',
        emoji: `${EMOJIS.CHART}`,
        color: 0x3498DB,
        description: 'Ses/mesaj sıralamaları ve kullanıcı istatistik kartlarını gösterir.',
        commands: [
            { name: '/ses-top | /mesaj-top', desc: 'Sunucunun en aktif ses ve mesaj sıralamasını gösterir.' },
            { name: '/ses [@üye] | /mesaj [@üye]', desc: 'Kullanıcının detaylı ses/mesaj istatistik kartını oluşturur.' },
            { name: '/istatistik kur | kapat', desc: 'Sesli üye sayacı ve istatistik kanallarını kurar/kapatır.', staffOnly: true }
        ]
    },
    {
        key: 'level',
        label: 'Seviye (Level) Sistemi',
        emoji: `${EMOJIS.TREND}`,
        color: 0x9B59B6,
        description: 'Seviye kartı, XP kazanımı, sıralama ve seviye ödüllerini yönetir.',
        commands: [
            { name: '{p}level [@üye]', desc: 'Gelişmiş seviye ve XP kartınızı görüntüler.' },
            { name: '{p}level-ayar', desc: 'Level atlama duyuru kanalını ve ödül rollerini ayarlar.', staffOnly: true },
            { name: '/set-level @üye <seviye>', desc: 'Kullanıcının seviyesini manuel olarak ayarlar.', staffOnly: true }
        ]
    },
    {
        key: 'cekilisOyun',
        label: 'Çekiliş & Oyunlar',
        emoji: '🎁',
        color: 0xF1C40F,
        description: 'Çekiliş, Hunger Games, ücretsiz oyun bildirimleri ve mini oyunlar.',
        commands: [
            { name: '/giveaway', desc: 'Gelişmiş çekiliş başlatma panelini açar.', staffOnly: true },
            { name: '{p}hunger-games', desc: 'Açlık Oyunları (Hunger Games) simülasyonunu başlatır.' },
            { name: '/freegames', desc: 'Epic Games & Steam ücretsiz oyun bildirimlerini kurar.', staffOnly: true },
            { name: '{p}emoji-bilmece', desc: 'Emoji tahmin oyunu başlatır.' },
            { name: '{p}matematik', desc: 'Hızlı matematik oyunu başlatır.' },
            { name: '{p}kelime-turetmece', desc: 'Kanalda kelime türetmece oyunu başlatır.' }
        ]
    },
    {
        key: 'ticket',
        label: 'Ticket & Destek',
        emoji: `${EMOJIS.TICKET}`,
        color: 0x1ABC9C,
        description: 'Destek talebi oluşturma, yetkili ticket yönetimi ve log ayarları.',
        commands: [
            { name: '/ticket-setup', desc: 'Destek talebi butonlu paneli kanala kurar.', staffOnly: true },
            { name: '{p}ticket', desc: 'Ticket komutları ve durum bilgisini gösterir.' }
        ]
    },
    {
        key: 'kayit',
        label: 'Kayıt & Oto Rol',
        emoji: `${EMOJIS.LIST}`,
        color: 0x57F287,
        description: 'Üye kayıt, hoşgeldin mesajı, otorol ve özel ses odası ayarları.',
        commands: [
            { name: '/kayit-ayarla', desc: 'Erkek/Kadın kayıt sistemi rollerini ve kanallarını kurar.', staffOnly: true },
            { name: '{p}kayit @üye <isim> | {p}kayitsiz', desc: 'Üyeyi sunucuya kaydeder veya kayıtsıza atar.', staffOnly: true },
            { name: '/hosgeldin-ayarla | /otorol-ayarla', desc: 'Karşılama mesajı ve otomatik rol sistemini kurar.', staffOnly: true },
            { name: '/ozel-oda | /oto-ses', desc: 'Katılınca Oluştur otomatik özel ses odalarını kurar.', staffOnly: true }
        ]
    },
    {
        key: 'ekonomi',
        label: 'Ekonomi & Mağaza',
        emoji: `${EMOJIS.COIN}`,
        color: 0xE67E22,
        description: 'Bakiye, günlük ödül, para transferi ve casino bahis oyunları.',
        commands: [
            { name: '{p}cash [@üye] | {p}daily', desc: 'Bakiyenizi görüntüler veya günlük ödülünüzü alırsınız.' },
            { name: '{p}send-cash @üye <miktar>', desc: 'Başka bir kullanıcıya para gönderir.' },
            { name: '{p}blackjack <bahis>', desc: 'Blackjack (21) casino oyunu oynarsınız.' },
            { name: '{p}slot <bahis> | {p}cf <bahis>', desc: 'Slot makinesi ve yazı-tura bahis oyunları oynarsınız.' }
        ]
    },
    {
        key: 'genel',
        label: 'Genel & Bilgi',
        emoji: `${EMOJIS.GLOBE}`,
        color: 0x5865F2,
        description: 'Bot/sunucu bilgisi, avatar, profiller ve genel komutlar.',
        commands: [
            { name: '/bot-info | /server-info', desc: 'Bot ve sunucu istatistik ve bilgilerini gösterir.' },
            { name: '/avatar [@üye] | /profile [@üye]', desc: 'Kullanıcının avatarını ve profil kartını görüntüler.' },
            { name: '/ping | /emojiler', desc: 'Bot gecikmesini ve sunucu emojilerini listeler.' },
            { name: '{p}afk [sebep]', desc: 'AFK moduna geçmenizi sağlar.' },
            { name: '{p}git @üye | {p}cek @üye', desc: 'Sesteki üyenin yanına gitme veya çekme isteği yollar.' }
        ]
    }
];

/**
 * Komut adındaki {p} placeholder'ını sunucunun gerçek prefix'i ile değiştirir
 */
function applyPrefix(text: string, prefix: string): string {
    return text.replace(/\{p\}/g, prefix);
}

function generateEmbed(currentKey = 'main', prefix = 'n+', isStaff = false) {
    const cat = CATEGORIES.find(c => c.key === currentKey) || CATEGORIES[0];

    if (cat.key === 'main') {
        const availableCats = CATEGORIES.filter(c => c.key !== 'main' && (isStaff || !c.staffOnlyCategory));
        const listStr = availableCats.map(c => 
            `${c.emoji} **${c.label}** : ${c.description}`
        ).join('\n');

        return new EmbedBuilder()
            .setColor(0x2F3136)
            .setTitle('Bot Yardım Menüsü')
            .setDescription(
                `Komut kategorisini seçerek ne işe yaradığını ve örnek kullanımları görebilirsin.\n` +
                `Doğrudan açılış: \`${prefix}yardım müzik\`, \`${prefix}yardım istatistik\`\n\n` +
                listStr
            );
    }

    // Yetkili kategorisine yetkisiz erişim kontrolü
    if (cat.staffOnlyCategory && !isStaff) {
        return new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle(`${cat.emoji} ${cat.label}`)
            .setDescription(
                `> *${cat.description}*\n\n` +
                `${EMOJIS.LOCK} **Bu kategoriye erişim izniniz bulunmamaktadır.**\n` +
                `Bu kategorideki komutlar sadece sunucu yetkililerine özeldir.`
            )
            .setFooter({ text: `Sunucu Prefix: ${prefix} • Açılır menüden Ana Sayfaya dönebilirsiniz.` });
    }

    // Yetkisi yetmeyen kullanıcılar için yetkili komutlarını filtrele
    const availableCmds = (cat.commands || []).filter(cmd => isStaff || !cmd.staffOnly);

    if (availableCmds.length === 0) {
        return new EmbedBuilder()
            .setColor(cat.color || 0x2F3136)
            .setTitle(`${cat.emoji} ${cat.label}`)
            .setDescription(
                `> *${cat.description}*\n\n` +
                `${EMOJIS.LOCK} *Bu kategorideki komutlar sadece sunucu yetkililerine özeldir.*`
            )
            .setFooter({ text: `Sunucu Prefix: ${prefix} • Açılır menüden Ana Sayfaya dönebilirsiniz.` });
    }

    const cmdLines = availableCmds.map(cmd => {
        const cmdName = applyPrefix(cmd.name, prefix);
        return `🔹 **\`${cmdName}\`**\n└ *${cmd.desc}*`;
    }).join('\n\n');

    return new EmbedBuilder()
        .setColor(cat.color || 0x2F3136)
        .setTitle(`${cat.emoji} ${cat.label}`)
        .setDescription(
            `> *${cat.description}*\n\n` +
            cmdLines
        )
        .setFooter({ text: `Sunucu Prefix: ${prefix} • Açılır menüden Ana Sayfaya dönebilirsiniz.` });
}

function generateComponents(currentKey = 'main', isStaff = false) {
    const availableCategories = CATEGORIES.filter(cat => isStaff || !cat.staffOnlyCategory);

    const selectOptions = availableCategories.map(cat => ({
        label: cat.label,
        value: `help_cat_${cat.key}`,
        emoji: cat.emoji,
        default: cat.key === currentKey,
        description: cat.description.substring(0, 95)
    }));

    const selectRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('help_menu_select')
            .setPlaceholder(availableCategories.find(c => c.key === currentKey)?.label || 'Ana Sayfa')
            .addOptions(selectOptions)
    );

    return [selectRow];
}

export = {
    CATEGORIES,
    isMemberStaff,
    generateEmbed,
    generateComponents
};
