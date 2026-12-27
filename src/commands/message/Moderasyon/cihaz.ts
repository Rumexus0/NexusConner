import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'cihaz',
    description: 'Kullanıcının cihaz bilgilerini gösterir',
    category: 'Kullanıcı',
    usage: `.cihaz [@kullanıcı|ID]`,
    aliases: ['device', 'platform'],
    permissions: ['MANAGE_MESSAGES'],
    cooldown: 5,

    async execute(client: any, message: any, args: any) {
        try {
            // Önce message objesinin varlığını kontrol et
            if (!message || typeof message.reply !== 'function') {
                console.error('HATA: Geçersiz message objesi veya reply fonksiyonu yok');
                return;
            }

            // Yetki kontrolü eklendi
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
                return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısınız.`);
            }

            // args kontrolü - eğer undefined ise boş array yap
            if (!args) args = [];

            // Güvenli mention kontrolü
            let targetUser;

            // 1. Mention kontrolü - message.mentions kontrolü
            if (message.mentions && message.mentions.users && message.mentions.users.size > 0) {
                targetUser = message.mentions.users.first();
            }
            // 2. ID ile kullanıcı arama - args[0] kontrolü
            else if (args && args.length > 0 && args[0]) {
                try {
                    // ID'yi temizle (eğer <@!123456> formatında ise)
                    const userId = args[0].replace(/[<@!>]/g, '');

                    // ID geçerli mi kontrol et
                    if (!/^\d+$/.test(userId)) {
                        throw new Error('Geçersiz ID formatı');
                    }

                    targetUser = await client.users.fetch(userId);
                } catch (error) {
                    console.error('Kullanıcı fetch hatası:', error);
                    // ID geçersizse komutu kullananı hedefle
                    targetUser = message.author;
                }
            }
            // 3. Hiçbir şey belirtilmemişse komutu kullanan
            else {
                targetUser = message.author;
            }

            // Sunucu kontrolü
            if (!message.guild) {
                return message.reply(`${EMOJIS.ERROR} Bu komut sadece sunucularda kullanılabilir!`);
            }

            // Üyeyi sunucudan al
            const member = await message.guild.members.fetch(targetUser.id).catch((error: any) => {
                console.error('Üye fetch hatası:', error);
                return null;
            });

            if (!member) {
                return message.reply(`${EMOJIS.ERROR} Bu kullanıcı sunucuda bulunamadı!`);
            }

            // Hızlı yanıt gönder
            const loadingMsg = await message.reply(`${EMOJIS.SEARCH} Cihaz bilgileri aranıyor...`).catch((error: any) => {
                console.error('Mesaj gönderme hatası:', error);
                return null;
            });

            if (!loadingMsg) return;

            // Kısa bekleme
            await new Promise(resolve => setTimeout(resolve, 500));

            // Presence kontrolü
            const platforms = member.presence?.clientStatus || {};
            const platformCount = Object.keys(platforms).length;

            // Platform metni oluştur
            const platformText = getPlatformsText(platforms);

            // Durum bilgisi
            const status = member.presence?.status || 'offline';
            const statusText = getStatusText(status);

            // Aktiviteler
            let activitiesText = 'Yok';
            if (member.presence?.activities && member.presence.activities.length > 0) {
                const activities = member.presence.activities.map((activity: any) => {
                    switch (activity.type) {
                        case 0: return `<:nc_game:1586389456552726688> Oynuyor: ${activity.name}`;
                        case 2: return `🎧 Dinliyor: ${activity.name}`;
                        case 3: return `📺 İzliyor: ${activity.name}`;
                        case 4: return `<:nc_edit:1586389441751031899> Durum: ${activity.state || ''}`;
                        default: return activity.name;
                    }
                });
                activitiesText = activities.join('\n');
            }

            const embed = new EmbedBuilder()
                .setColor(platformCount > 0 ? '#00ff00' : '#ff0000')
                .setTitle(`📱 ${targetUser.username} - Cihaz Bilgileri`)
                .setDescription(`${targetUser} kullanıcısının cihaz analizi`)
                .addFields(
                    {
                        name: `${EMOJIS.CHART} Aktif Platformlar`,
                        value: platformText || 'Bilinmiyor',
                        inline: true
                    },
                    {
                        name: `${EMOJIS.SEARCH} Durum`,
                        value: statusText,
                        inline: true
                    },
                    {
                        name: `${EMOJIS.GAME} Aktiviteler`,
                        value: activitiesText.substring(0, 1000) || 'Yok',
                        inline: false
                    },
                    {
                        name: `${EMOJIS.USER} Kullanıcı Bilgisi`,
                        value: `• ID: \`${targetUser.id}\`\n• Hesap: <t:${Math.floor(targetUser.createdTimestamp / 1000)}:R>\n• Sunucu: <t:${Math.floor(member.joinedTimestamp / 1000)}:R>`,
                        inline: false
                    }
                )
                .setThumbnail(targetUser.displayAvatarURL({ size: 256 }))
                .setFooter({
                    text: `Moderatör: ${message.author.tag}`,
                    iconURL: message.author.displayAvatarURL()
                })
                .setTimestamp();

            // Butonları oluştur (basit versiyon)
            const row = new ActionRowBuilder<any>()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`cihaz_refresh_${targetUser.id}`)
                        .setLabel('🔄 Yenile')
                        .setStyle(ButtonStyle.Primary)
                );

            // Mesajı güncelle
            await loadingMsg.edit({
                content: null,
                embeds: [embed],
                components: [row]
            }).catch((error: any) => {
                console.error('Mesaj güncelleme hatası:', error);
            });

        } catch (error) {
            console.error('Cihaz komutu hatası:', error);

            // Hata mesajını göndermeye çalış
            try {
                if (message && typeof message.reply === 'function') {
                    await message.reply(`${EMOJIS.ERROR} Komut çalıştırılırken bir hata oluştu!`);
                }
            } catch (replyError) {
                console.error('Hata mesajı gönderilemedi:', replyError);
            }
        }
    }
};

// Yardımcı fonksiyonlar
function getPlatformsText(platforms: any) {
    if (!platforms) return '📵 Bilgi alınamadı';

    const texts = [];
    if (platforms.desktop) texts.push('🖥️ Masaüstü');
    if (platforms.mobile) texts.push('📱 Mobil');
    if (platforms.web) texts.push(`${EMOJIS.GLOBE} Web`);

    return texts.length > 0 ? texts.join('\n') : '📵 Çevrimdışı';
}

function getStatusText(status: any) {
    const statusMap: Record<string, string> = {
        'online': '<:nc_dot_green:1586389435451445310> Çevrimiçi',
        'idle': '<:nc_dot_yellow:1586395818120970260> Boşta',
        'dnd': '<:nc_dot_red:1586389438551040093> Rahatsız Etmeyin',
        'offline': '<:nc_dot_gray:1586817898092036236> Çevrimdışı'
    };
    return statusMap[status] || '⚪ Bilinmiyor';
}