import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = [
    // ——————————————————————————————————————
    //  .koruma (Ana Komut / Bilgi)
    // ——————————————————————————————————————
    {
        name: 'koruma',
        category: 'Moderation',
        description: 'Koruma sisteminin durumunu ve komutlarını gösterir.',
        async execute(message: any, args: any) {
            if (!isAuthorized(message)) {
                return message.reply({ embeds: [errorEmbed('Bu komutu sadece **sunucu sahibi** veya **yönetici** kullanabilir!')] });
            }

            const settings = db.getKorumaSettings(message.guild.id);
            const isEnabled = settings && settings.enabled;
            const logChannel = (settings && settings.log_channel_id) ? `<#${settings.log_channel_id}>` : 'Ayarlanmamış';
            
            const izinliList = db.getKorumaIzinliList(message.guild.id);
            const izinliSayisi = izinliList ? izinliList.length : 0;

            const embed = new EmbedBuilder()
                .setColor(isEnabled ? 0x2ECC71 : 0xE74C3C)
                .setTitle('🛡️ Sunucu Koruma Sistemi')
                .setDescription(`Koruma sistemi şu anda **${isEnabled ? `AKTİF ${EMOJIS.SUCCESS}` : `DEVRE DIŞI ${EMOJIS.ERROR}`}**\n\nBu sistem sunucunuzu izinsiz kanal, rol silme/oluşturma, yetkisiz ban/kick ve ayar değişikliklerine karşı korur.`)
                .addFields(
                    { name: `${EMOJIS.CHART} Durum`, value: `**Log Kanalı:** ${logChannel}\n**İzinli Kişi/Rol:** ${izinliSayisi} adet`, inline: false },
                    { name: `${EMOJIS.SETTINGS} Komutlar`, value: `\`${message.prefix || '.'}koruma-aç\` - Sistemi açar\n\`${message.prefix || '.'}koruma-kapat\` - Sistemi kapatır\n\`${message.prefix || '.'}koruma-log #kanal\` - Log kanalı ayarlar\n\`${message.prefix || '.'}koruma-izin-ekle @kişi/@rol\` - Muaf tutulacakları ekler\n\`${message.prefix || '.'}koruma-izin-sil @kişi/@rol\` - Muafiyeti kaldırır`, inline: false }
                )
                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Koruma Sistemi` });

            return message.reply({ embeds: [embed] });
        }
    },

    // ——————————————————————————————————————
    //  .koruma-aç
    // ——————————————————————————————————————
    {
        name: 'koruma-aç',
        category: 'Moderation',
        description: 'Sunucu koruma sistemini açar.',
        async execute(message: any, args: any) {
            // Sadece sunucu sahibi veya bot sahibi kullanabilir
            if (!isAuthorized(message)) {
                return message.reply({ embeds: [errorEmbed('Bu komutu sadece **sunucu sahibi** kullanabilir!')] });
            }

            db.setKorumaEnabled(message.guild.id, true);

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('🛡️ Koruma Sistemi Açıldı')
                .setDescription([
                    `${EMOJIS.SUCCESS} Sunucu koruma sistemi **aktif** edildi!`,
                    '',
                    '**Korunan İşlemler:**',
                    '• Kanal oluşturma/silme/düzenleme/isim değiştirme/izin değiştirme',
                    '• Rol oluşturma/silme/düzenleme/isim değiştirme/izin değiştirme',
                    '• Sunucu ayarlarını değiştirme',
                    '• Ban, Kick, Timeout',
                    '• Birisine rol alma/verme',
                    '',
                    `${EMOJIS.WARN} **Önemli:** İzinsiz kişilerin yaptığı tüm işlemler otomatik olarak geri alınacaktır.`,
                    '',
                    `${EMOJIS.IDEA} **İpuçları:**`,
                    `• \`.koruma-log #kanal\` — Log kanalı ayarlayın`,
                    `• \`.koruma-izin-ekle @kişi/@rol\` — Güvenilir kişi/rol ekleyin`,
                ].join('\n'))
                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Koruma Sistemi` });

            return message.reply({ embeds: [embed] });
        }
    },

    // ——————————————————————————————————————
    //  .koruma-kapat
    // ——————————————————————————————————————
    {
        name: 'koruma-kapat',
        category: 'Moderation',
        description: 'Sunucu koruma sistemini kapatır.',
        async execute(message: any, args: any) {
            if (!isAuthorized(message)) {
                return message.reply({ embeds: [errorEmbed('Bu komutu sadece **sunucu sahibi** kullanabilir!')] });
            }

            db.setKorumaEnabled(message.guild.id, false);

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C)
                .setTitle('🛡️ Koruma Sistemi Kapatıldı')
                .setDescription(`${EMOJIS.ERROR} Sunucu koruma sistemi **devre dışı** bırakıldı.\n\nArtık izinsiz işlemler engellenmeyecek ve geri alınmayacaktır.`)
                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Koruma Sistemi` });

            return message.reply({ embeds: [embed] });
        }
    },

    // ——————————————————————————————————————
    //  .koruma-log
    // ——————————————————————————————————————
    {
        name: 'koruma-log',
        category: 'Moderation',
        description: 'Koruma sistemi log kanalını ayarlar.',
        async execute(message: any, args: any) {
            if (!isAuthorized(message)) {
                return message.reply({ embeds: [errorEmbed('Bu komutu sadece **sunucu sahibi** kullanabilir!')] });
            }

            const channel = message.mentions.channels.first();
            if (!channel) {
                return message.reply({ embeds: [errorEmbed(`Lütfen bir kanal etiketleyin!\n\n**Kullanım:** \`${message.prefix || '.'}koruma-log #kanal\``)] });
            }

            db.setKorumaLogChannel(message.guild.id, channel.id);

            const embed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setTitle('🛡️ Koruma Log Kanalı Ayarlandı')
                .setDescription(`${EMOJIS.SUCCESS} Koruma sistemi logları artık ${channel} kanalına gönderilecek.\n\nİzinsiz yapılan tüm işlemler bu kanala bildirilecektir.`)
                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Koruma Sistemi` });

            return message.reply({ embeds: [embed] });
        }
    },

    // ——————————————————————————————————————
    //  .koruma-log-sıfırla
    // ——————————————————————————————————————
    {
        name: 'koruma-log-sıfırla',
        category: 'Moderation',
        description: 'Koruma sistemi log kanalını sıfırlar.',
        async execute(message: any, args: any) {
            if (!isAuthorized(message)) {
                return message.reply({ embeds: [errorEmbed('Bu komutu sadece **sunucu sahibi** kullanabilir!')] });
            }

            const settings = db.getKorumaSettings(message.guild.id);
            if (!settings || !settings.log_channel_id) {
                return message.reply({ embeds: [errorEmbed('Zaten bir log kanalı ayarlanmamış!')] });
            }

            db.resetKorumaLogChannel(message.guild.id);

            const embed = new EmbedBuilder()
                .setColor(0xE67E22)
                .setTitle('🛡️ Koruma Log Kanalı Sıfırlandı')
                .setDescription(`${EMOJIS.SUCCESS} Koruma sistemi log kanalı kaldırıldı.\n\n${EMOJIS.WARN} Artık koruma işlemleri loglanmayacaktır. Yeni bir kanal ayarlamak için \`${message.prefix || '.'}koruma-log #kanal\` komutunu kullanın.`)

                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Koruma Sistemi` });

            return message.reply({ embeds: [embed] });
        }
    },

    // ——————————————————————————————————————
    //  .koruma-izin-ekle
    // ——————————————————————————————————————
    {
        name: 'koruma-izin-ekle',
        category: 'Moderation',
        description: 'Koruma sistemine izinli kişi veya rol ekler.',
        async execute(message: any, args: any) {
            if (!isAuthorized(message)) {
                return message.reply({ embeds: [errorEmbed('Bu komutu sadece **sunucu sahibi** kullanabilir!')] });
            }

            const mentionedUser = message.mentions.users.first();
            const mentionedRole = message.mentions.roles.first();

            if (!mentionedUser && !mentionedRole) {
                return message.reply({ embeds: [errorEmbed(`Lütfen bir kişi veya rol etiketleyin!\n\n**Kullanım:** \`${message.prefix || '.'}koruma-izin-ekle @kişi\` veya \`${message.prefix || '.'}koruma-izin-ekle @rol\``)] });
            }

            let targetId, targetType, targetName;

            if (mentionedUser) {
                targetId = mentionedUser.id;
                targetType = 'user';
                targetName = `${mentionedUser} (\`${mentionedUser.tag}\`)`;
            } else {
                targetId = mentionedRole.id;
                targetType = 'role';
                targetName = `${mentionedRole} (\`${mentionedRole.name}\`)`;
            }

            const added = db.addKorumaIzinli(message.guild.id, targetId, targetType, message.author.id);

            if (!added) {
                return message.reply({ embeds: [errorEmbed(`${targetName} zaten izin listesinde!`)] });
            }

            // Mevcut izinli listesini göster
            const list = db.getKorumaIzinliList(message.guild.id);

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setTitle('🛡️ İzin Listesine Eklendi')
                .setDescription(`<:nc_success:1586389522743164950> ${targetName} koruma izin listesine **eklendi**.\n\nBu ${targetType === 'user' ? 'kişi' : 'role sahip kişiler'} artık koruma sistemi tarafından engellenmeyecek.`)
                .addFields({
                    name: `${EMOJIS.LIST} İzin Listesi (${list.length} kayıt)`,
                    value: list.length > 0
                        ? list.map((item: any, i: any) => `**${i + 1}.** ${item.target_type === 'user' ? `<@${item.target_id}>` : `<@&${item.target_id}>`} (${item.target_type === 'user' ? 'Kullanıcı' : 'Rol'})`).join('\n')
                        : 'Liste boş'
                })
                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Koruma Sistemi` });

            return message.reply({ embeds: [embed] });
        }
    },

    // ——————————————————————————————————————
    //  .koruma-izin-sil
    // ——————————————————————————————————————
    {
        name: 'koruma-izin-sil',
        category: 'Moderation',
        description: 'Koruma sisteminden izinli kişi veya rol kaldırır.',
        async execute(message: any, args: any) {
            if (!isAuthorized(message)) {
                return message.reply({ embeds: [errorEmbed('Bu komutu sadece **sunucu sahibi** kullanabilir!')] });
            }

            const mentionedUser = message.mentions.users.first();
            const mentionedRole = message.mentions.roles.first();

            if (!mentionedUser && !mentionedRole) {
                return message.reply({ embeds: [errorEmbed(`Lütfen bir kişi veya rol etiketleyin!\n\n**Kullanım:** \`${message.prefix || '.'}koruma-izin-sil @kişi\` veya \`${message.prefix || '.'}koruma-izin-sil @rol\``)] });
            }

            let targetId, targetName;

            if (mentionedUser) {
                targetId = mentionedUser.id;
                targetName = `${mentionedUser} (\`${mentionedUser.tag}\`)`;
            } else {
                targetId = mentionedRole.id;
                targetName = `${mentionedRole} (\`${mentionedRole.name}\`)`;
            }

            const removed = db.removeKorumaIzinli(message.guild.id, targetId);

            if (!removed) {
                return message.reply({ embeds: [errorEmbed(`${targetName} zaten izin listesinde değil!`)] });
            }

            // Güncel izinli listesini göster
            const list = db.getKorumaIzinliList(message.guild.id);

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C)
                .setTitle('🛡️ İzin Listesinden Çıkarıldı')
                .setDescription(`${EMOJIS.ERROR} ${targetName} koruma izin listesinden **çıkarıldı**.\n\nBu kişi/rol artık koruma sistemi tarafından engellenecektir.`)
                .addFields({
                    name: `${EMOJIS.LIST} İzin Listesi (${list.length} kayıt)`,
                    value: list.length > 0
                        ? list.map((item: any, i: any) => `**${i + 1}.** ${item.target_type === 'user' ? `<@${item.target_id}>` : `<@&${item.target_id}>`} (${item.target_type === 'user' ? 'Kullanıcı' : 'Rol'})`).join('\n')
                        : 'Liste boş'
                })
                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Koruma Sistemi` });

            return message.reply({ embeds: [embed] });
        }
    }
];

// ——————————————————————————————————————
//  YARDIMCI FONKSİYONLAR
// ——————————————————————————————————————

function isAuthorized(message: any) {
    if (message.member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    if (message.author.id === message.guild.ownerId) return true;
    return false;
}

function errorEmbed(description: any) {
    return new EmbedBuilder()
        .setColor(0xE74C3C)
        .setDescription(`${EMOJIS.BAN} ${description}`)
        .setTimestamp();
}
