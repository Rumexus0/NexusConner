import { EmbedBuilder, PermissionsBitField, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'ban-affı',
    description: 'Sunucudaki tüm banlı kullanıcıların banını kaldırır',
    category: 'Moderasyon',
    aliases: ['banaffı', 'ban-aff', 'tümbanlarıkaldır', 'genelaff'],
    usage: `.ban-affı [onay]`,
    cooldown: 0,

    async execute(message: any, args: any) {
        try {
            // YÖNETİCİ KONTROLÜ
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle('🔐 Yetkiniz Yok')
                    .setDescription('Bu komutu sadece **Yönetici** yetkisine sahip olanlar kullanabilir!')
                    .setFooter({ text: 'Bu işlem tüm banlı üyeleri etkiler' });

                return message.reply({ embeds: [embed] });
            }

            // BOTUN YETKİSİNİ KONTROL ET
            if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.BanMembers)) {
                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle('🤖 Bot Yetkisi Yok')
                    .setDescription('Botun **Üyeleri Yasakla** izni bulunmuyor!')
                    .setFooter({ text: 'Botun yetkilerini kontrol edin' });

                return message.reply({ embeds: [embed] });
            }

            // BANLI KULLANICILARI AL
            const bans = await message.guild.bans.fetch().catch(() => null);

            if (!bans || bans.size === 0) {
                const embed = new EmbedBuilder()
                    .setColor(0xFEE75C)
                    .setTitle('📭 Banlı Kullanıcı Yok')
                    .setDescription('Sunucuda banlı kullanıcı bulunmuyor.')
                    .addFields(
                        { name: `${EMOJIS.SEARCH} Durum`, value: 'Tüm banlar zaten kaldırılmış', inline: true },
                        { name: `${EMOJIS.TARGET} Sunucu`, value: message.guild.name, inline: true }
                    )
                    .setFooter({ text: 'Ban affı uygulanamadı' });

                return message.reply({ embeds: [embed] });
            }

            // ONAY SİSTEMİ
            const banCount = bans.size;

            // EĞER "onay" ARGÜMANI VERİLDİYSE DOĞRUDAN UYGULA
            if (args[0] && args[0].toLowerCase() === 'onay') {
                return await applyBanPardon(message, bans, banCount);
            }

            // ONAY İSTEME (BUTONLU)
            const confirmEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('⚠️ BAN AFFI İŞLEMİ')
                .setDescription(`**${banCount}** adet banlı kullanıcının banını kaldırmak üzeresiniz!`)
                .addFields(
                    {
                        name: `${EMOJIS.CHART} İstatistikler`,
                        value: `${EMOJIS.DOT_RED} **Banlı Kullanıcı:** ${banCount} kişi\n${EMOJIS.TARGET} **Sunucu:** ${message.guild.name}\n<:kral:1522213023266246666> **Yetkili:** ${message.author.tag}`,
                        inline: false
                    },
                    {
                        name: `${EMOJIS.WARN} UYARI`,
                        value: 'Bu işlem **geri alınamaz**!\nTüm banlı kullanıcılar sunucuya geri girebilecek.',
                        inline: false
                    },
                    {
                        name: `${EMOJIS.INFO} Bilgi`,
                        value: 'İşlemi onaylamak için **EVET** butonuna tıklayın.\n5 dakika içinde yanıt verilmezse işlem iptal edilecek.',
                        inline: false
                    }
                )
                .setThumbnail(message.guild.iconURL({ dynamic: true }))
                .setFooter({ text: 'Ban Affı Sistemi • Son Kararınızdan Emin Olun' })
                .setTimestamp();

            // BUTONLAR
            const row = new ActionRowBuilder<any>()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('ban_pardon_yes')
                        .setLabel('✅ EVET, Uygula')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId('ban_pardon_no')
                        .setLabel('❌ HAYIR, İptal')
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId('ban_pardon_list')
                        .setLabel('📋 Listeyi Gör')
                        .setStyle(ButtonStyle.Secondary)
                );

            const confirmMessage = await message.reply({
                embeds: [confirmEmbed],
                components: [row]
            });

            // BUTON İZLEYİCİSİ
            const filter = (interaction: any) => interaction.user.id === message.author.id;
            const collector = confirmMessage.createMessageComponentCollector({
                filter,
                componentType: ComponentType.Button,
                time: 300000 // 5 dakika
            });

            collector.on('collect', async (interaction: any) => {
                await interaction.deferUpdate();

                switch (interaction.customId) {
                    case 'ban_pardon_yes':
                        collector.stop();
                        await applyBanPardon(message, bans, banCount, confirmMessage);
                        break;

                    case 'ban_pardon_no':
                        collector.stop();

                        const cancelEmbed = new EmbedBuilder()
                            .setColor(0x5865F2)
                            .setTitle('❌ İşlem İptal Edildi')
                            .setDescription('Ban affı işlemi iptal edildi.')
                            .addFields(
                                { name: `${EMOJIS.CHART} Durum`, value: `${banCount} kullanıcı hala banlı`, inline: true },
                                { name: `${EMOJIS.USER} Karar Veren`, value: message.author.tag, inline: true }
                            )
                            .setFooter({ text: 'Hiçbir değişiklik yapılmadı' });

                        await confirmMessage.edit({
                            embeds: [cancelEmbed],
                            components: []
                        });
                        break;

                    case 'ban_pardon_list':
                        // BANLI KULLANICILARI LİSTELE
                        await showBanList(interaction, bans, confirmMessage);
                        break;
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (reason === 'time') {
                    const timeoutEmbed = new EmbedBuilder()
                        .setColor(0xFEE75C)
                        .setTitle('⏰ Zaman Aşımı')
                        .setDescription('5 dakika içinde yanıt verilmediği için işlem iptal edildi.')
                        .setFooter({ text: 'Hiçbir değişiklik yapılmadı' });

                    confirmMessage.edit({
                        embeds: [timeoutEmbed],
                        components: []
                    }).catch(() => { });
                }
            });

        } catch (error: any) {
            console.error('Ban-affı komutu hatası:', error);

            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Sistem Hatası')
                .setDescription('Ban affı işlemi sırasında bir hata oluştu!')
                .addFields(
                    { name: `${EMOJIS.SETTINGS} Hata Detayı`, value: `\`${error.message}\`` }
                );

            message.reply({ embeds: [embed] });
        }
    }
};

// BAN AFFI UYGULAMA FONKSİYONU
async function applyBanPardon(message: any, bans: any, banCount: any, confirmMessage: any = null) {
    try {
        let successful = 0;
        let failed = 0;
        const failedUsers = [];

        // İŞLEM BAŞLANGIÇ MESAJI
        const processingEmbed = new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle('🔄 Ban Affı Uygulanıyor...')
            .setDescription(`**${banCount}** kullanıcının banı kaldırılıyor...`)
            .setFooter({ text: 'Lütfen bekleyiniz...' });

        const processingMsg = confirmMessage ?
            await confirmMessage.edit({ embeds: [processingEmbed], components: [] }) :
            await message.reply({ embeds: [processingEmbed] });

        // Veritabanındaki ban kayıtlarını güncelle
        const db = require('../../../handlers/databaseHandler');
        try { db.markAllBansUnbanned(message.guild.id, message.author.id, message.author.tag); } catch (e: any) {}
        for (const [userId, banInfo] of bans) {
            try {
                await message.guild.members.unban(userId, `Ban Affı - ${message.author.tag}`);
                successful++;

                // HER 10 KULLANICIDA BİR GÜNCELLEME
                if (successful % 10 === 0) {
                    const progressEmbed = new EmbedBuilder()
                        .setColor(0xFEE75C)
                        .setTitle('🔄 İşlem Devam Ediyor...')
                        .setDescription(`**${successful}/${banCount}** kullanıcının banı kaldırıldı.`)
                        .setFooter({ text: 'Lütfen beklemeye devam edin...' });

                    await processingMsg.edit({ embeds: [progressEmbed] });
                }

                // 1 SANİYE BEKLE (RATE LIMIT İÇİN)
                await new Promise(resolve => setTimeout(resolve, 1000));

            } catch (error: any) {
                failed++;
                failedUsers.push({
                    id: userId,
                    tag: banInfo.user?.tag || `ID: ${userId}`,
                    reason: error.message
                });
                console.error(`Ban kaldırma hatası (${userId}):`, error);
            }
        }

        // SONUÇ MESAJI
        const resultEmbed = new EmbedBuilder()
            .setColor(successful > 0 ? 0x57F287 : 0xED4245)
            .setTitle(successful > 0 ? '✅ Ban Affı Tamamlandı' : '❌ Ban Affı Başarısız')
            .setDescription(`**${successful}** kullanıcının banı başarıyla kaldırıldı.`)
            .addFields(
                { name: `${EMOJIS.CHART} Sonuç`, value: `${EMOJIS.SUCCESS} **Başarılı:** ${successful}\n${EMOJIS.ERROR} **Başarısız:** ${failed}`, inline: false },
                { name: `${EMOJIS.TARGET} Sunucu`, value: message.guild.name, inline: true },
                { name: '<:kral:1522213023266246666> Yetkili', value: message.author.tag, inline: true },
                { name: `${EMOJIS.CALENDAR} Tarih`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
            );

        // BAŞARISIZ KULLANICILAR VARSA EKLE
        if (failedUsers.length > 0) {
            const failedList = failedUsers.slice(0, 5).map(user =>
                `• ${user.tag} - \`${user.reason.slice(0, 50)}${user.reason.length > 50 ? '...' : ''}\``
            ).join('\n');

            if (failedUsers.length > 5) {
                resultEmbed.addFields({
                    name: `${EMOJIS.ERROR} Başarısız Olanlar (${failedUsers.length})`,
                    value: `${failedList}\n*...ve ${failedUsers.length - 5} kullanıcı daha*`,
                    inline: false
                });
            } else {
                resultEmbed.addFields({
                    name: `${EMOJIS.ERROR} Başarısız Olanlar (${failedUsers.length})`,
                    value: failedList || 'Yok',
                    inline: false
                });
            }
        }

        resultEmbed.setThumbnail(message.guild.iconURL({ dynamic: true }))
            .setFooter({ text: 'Ban Affı Sistemi • Tüm hakları saklıdır' })
            .setTimestamp();

        await processingMsg.edit({ embeds: [resultEmbed] });

        // BAŞARILI İŞLEM İÇİN EK BİLGİ
        if (successful > 0) {
            const infoEmbed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle('ℹ️ Bilgilendirme')
                .setDescription('Banları kaldırılan kullanıcılar sunucuya tekrar katılabilir.')
                .addFields(
                    { name: `${EMOJIS.BELL} Hatırlatma`, value: 'Kullanıcılar otomatik olarak sunucuya katılmaz. Kendileri davet linki veya sunucu adı ile katılmalıdır.' },
                    { name: `${EMOJIS.LIST} Log`, value: 'Tüm işlemler sunucunun denetim kaydına kaydedilmiştir.' }
                )
                .setFooter({ text: 'İyi günler dileriz!' });

            await message.channel.send({ embeds: [infoEmbed] });
        }

    } catch (error: any) {
        console.error('Ban affı uygulama hatası:', error);

        const errorEmbed = new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle('❌ Kritik Hata')
            .setDescription('Ban affı işlemi sırasında beklenmeyen bir hata oluştu!')
            .addFields(
                { name: `${EMOJIS.SETTINGS} Hata`, value: `\`${error.message}\`` },
                { name: `${EMOJIS.IDEA} Çözüm`, value: 'Lütfen yetkileri kontrol edin ve tekrar deneyin.' }
            );

        if (confirmMessage) {
            await confirmMessage.edit({ embeds: [errorEmbed], components: [] });
        } else {
            await message.reply({ embeds: [errorEmbed] });
        }
    }
}

// BANLI KULLANICI LİSTESİ GÖSTERME FONKSİYONU
async function showBanList(interaction: any, bans: any, confirmMessage: any) {
    try {
        const banList = Array.from(bans.values());
        const pageSize = 5;
        const totalPages = Math.ceil(banList.length / pageSize);
        let currentPage = 1;

        // EMBED OLUŞTURMA
        function createListEmbed(page: any) {
            const start = (page - 1) * pageSize;
            const end = start + pageSize;
            const pageBans = banList.slice(start, end);

            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle(`📋 Banlı Kullanıcılar (${banList.length})`)
                .setDescription(`Sayfa ${page}/${totalPages}`);

            pageBans.forEach((ban: any, index: number) => {
                const user = ban.user;
                const banDate = ban.createdAt ?
                    `<t:${Math.floor(ban.createdAt.getTime() / 1000)}:R>` : 'Bilinmiyor';

                embed.addFields({
                    name: `${start + index + 1}. ${user.tag}`,
                    value: `${EMOJIS.ID} **ID:** ${user.id}\n${EMOJIS.CALENDAR} **Ban Tarihi:** ${banDate}\n${EMOJIS.EDIT} **Sebep:** ${ban.reason || 'Belirtilmemiş'}`,
                    inline: false
                });
            });

            embed.setFooter({ text: `Toplam ${banList.length} banlı kullanıcı` });

            return embed;
        }

        // BUTON OLUŞTURMA
        function createListButtons(page: any) {
            const row = new ActionRowBuilder<any>();

            if (totalPages > 1) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId('list_prev')
                        .setEmoji('◀️')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(page === 1),
                    new ButtonBuilder()
                        .setCustomId('list_page')
                        .setLabel(`${page}/${totalPages}`)
                        .setStyle(ButtonStyle.Primary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('list_next')
                        .setEmoji('▶️')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(page === totalPages),
                    new ButtonBuilder()
                        .setCustomId('list_back')
                        .setLabel('🔙 Geri Dön')
                        .setStyle(ButtonStyle.Secondary)
                );
            } else {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId('list_back')
                        .setLabel('🔙 Geri Dön')
                        .setStyle(ButtonStyle.Secondary)
                );
            }

            return row;
        }

        const listEmbed = createListEmbed(currentPage);
        const listButtons = createListButtons(currentPage);

        await confirmMessage.edit({
            embeds: [listEmbed],
            components: [listButtons]
        });

    } catch (error: any) {
        console.error('Ban listesi gösterim hatası:', error);
    }
}