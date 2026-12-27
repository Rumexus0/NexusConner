import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'ban-geçmiş',
    description: 'Bir kullanıcının ban geçmişini ve sicil istatistiklerini gösterir',
    category: 'Moderasyon',
    aliases: ['bangeçmiş', 'bangeçmişi', 'ban-gecmis', 'bansicil', 'ban-sicil', 'ban-history'],
    usage: `.ban-geçmiş [@kullanıcı/ID]`,
    permissions: ['BAN_MEMBERS'],

    async execute(message: any, args: any) {
        const { guild, author, member } = message;

        // Yetki kontrolü
        if (!member.permissions.has(PermissionFlagsBits.BanMembers)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için **Üyeleri Yasakla** yetkisine sahip olmalısın!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Hedef kullanıcı bulma
        let targetUser = message.mentions.users.first();
        if (!targetUser && args[0]) {
            try {
                targetUser = await message.client.users.fetch(args[0]);
            } catch (e) {
                targetUser = null;
            }
        }
        if (!targetUser) {
            targetUser = author;
        }

        // Discord canlı ban listesi senkronizasyonu
        try {
            const liveBans = await guild.bans.fetch().catch(() => null);
            if (liveBans) {
                const isBannedOnDiscord = liveBans.has(targetUser.id);
                if (!isBannedOnDiscord) {
                    db.markBanLogUnbanned(guild.id, targetUser.id);
                }
            }
        } catch (e) {}

        // DB'den ban istatistikleri ve kayıtlarını çek
        const stats = db.getUserBanStats(guild.id, targetUser.id);
        const logs = stats.logs || [];

        // EĞER KAYIT YOKSA
        if (!logs || logs.length === 0) {
            const noRecordEmbed = new EmbedBuilder()
                .setColor(0x2B2D31)
                .setAuthor({
                    name: `<:nc_hammer:1586389462466961568> Ban Geçmişi – ${targetUser.username}`,
                    iconURL: targetUser.displayAvatarURL({ dynamic: true })
                })
                .setDescription(`<:online:1522213448765935766> Bu kullanıcının sunucuda herhangi bir **ban kaydı** bulunmuyor. ${EMOJIS.PARTY}`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .setFooter({
                    text: `${guild.name} • Temiz Sicil`,
                    iconURL: guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            return message.reply({ embeds: [noRecordEmbed] });
        }

        // Tarih formatlama yardımcısı
        const formatDate = (dateInput: any) => {
            if (!dateInput) return 'Bilinmiyor';
            const d = new Date(dateInput);
            if (isNaN(d.getTime())) return dateInput;
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = d.getFullYear();
            const hours = String(d.getHours()).padStart(2, '0');
            const minutes = String(d.getMinutes()).padStart(2, '0');
            return `${day}.${month}.${year} ${hours}:${minutes}`;
        };

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 1: GENEL İSTATİSTİK ÖZET EMBED (ÖZEL EMOJİLİ)
        // ═════════════════════════════════════════════════════
        const buildSummaryEmbed = () => {
            const currentStats = db.getUserBanStats(guild.id, targetUser.id);
            const lastBanStr = currentStats.lastBan ? formatDate(currentStats.lastBan) : 'Bulunmuyor';

            return new EmbedBuilder()
                .setColor(0x2B2D31)
                .setAuthor({
                    name: `Ban Geçmişi – ${targetUser.username}`,
                    iconURL: targetUser.displayAvatarURL({ dynamic: true })
                })
                .setDescription(
                    `<:member:1521966645734543570> Bu kullanıcı **${currentStats.total}** kez banlanmış.\n\n` +
                    `${EMOJIS.CHART} **Ban İstatistikleri**\n` +
                    `<:online:1522213448765935766> **Aktif Ban:** ${currentStats.active}\n` +
                    `<:offline:1522216383033774130> **Kaldırılan Ban:** ${currentStats.unbanned}\n` +
                    `<:timer:1521966586091667646> **Süresiz Ban:** ${currentStats.permanent}\n` +
                    `<:timer:1521966586091667646> **Süreli Ban:** ${currentStats.temporary}\n` +
                    `<:date:1521967740913713282> **Son Ban:** ${lastBanStr}`
                )
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .setFooter({
                    text: `${guild.name} | Toplam ${currentStats.total} ban kaydı`,
                    iconURL: guild.iconURL({ dynamic: true })
                })
                .setTimestamp();
        };

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 2: SAYFALAMALI BAN DÖKÜM LİSTESİ (ÖZEL EMOJİLİ)
        // ═════════════════════════════════════════════════════
        const itemsPerPage = 5;
        const totalPages = Math.ceil(logs.length / itemsPerPage) || 1;
        let currentPage = 1;

        const buildListEmbed = (page: any) => {
            const start = (page - 1) * itemsPerPage;
            const pageLogs = logs.slice(start, start + itemsPerPage);

            const listText = pageLogs.map((log: any) => {
                const isUnbanned = log.status === 'unbanned';
                const statusBadge = isUnbanned 
                    ? `<:offline:1522216383033774130> **Ban #${log.id} – Kaldırıldı**` 
                    : `<:online:1522213448765935766> **Ban #${log.id} – Aktif**`;
                
                const modTag = log.moderator_tag || log.moderator_id || 'Bilinmiyor';
                const reasonStr = log.reason || 'Sebep belirtilmedi';
                const durStr = log.duration || 'Süresiz';
                const dateStr = formatDate(log.created_at);

                return (
                    `${statusBadge}\n` +
                    `<:staff:1521966612226248734> **Yetkili:** ${modTag}\n` +
                    `<:questionmark:1521967179543875594> **Sebep:** ${reasonStr}\n` +
                    `<:timer:1521966586091667646> **Süre:** ${durStr}\n` +
                    `<:date:1521967740913713282> **Tarih:** ${dateStr}`
                );
            }).join('\n\n');

            return new EmbedBuilder()
                .setColor(0x2B2D31)
                .setAuthor({
                    name: `Ban Listesi – ${targetUser.username}`,
                    iconURL: targetUser.displayAvatarURL({ dynamic: true })
                })
                .setDescription(listText || 'Kayıt bulunamadı.')
                .setFooter({
                    text: `Sayfa ${page}/${totalPages} | ${guild.name}`,
                    iconURL: guild.iconURL({ dynamic: true })
                });
        };

        // BUTONLAR
        const getSummaryRow = () => {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('bg_show_list')
                    .setLabel('Ban Listesi')
                    .setEmoji('<:board:1521969761037062355>')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('bg_refresh')
                    .setLabel('Yenile')
                    .setEmoji(`${EMOJIS.REFRESH}`)
                    .setStyle(ButtonStyle.Secondary)
            );
        };

        const getListRow = (page: any) => {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('bg_prev_page')
                    .setLabel('Önceki')
                    .setEmoji('⬅️')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page <= 1),
                new ButtonBuilder()
                    .setCustomId('bg_next_page')
                    .setLabel('Sonraki')
                    .setEmoji('➡️')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page >= totalPages),
                new ButtonBuilder()
                    .setCustomId('bg_show_summary')
                    .setLabel('Özet')
                    .setEmoji('🏠')
                    .setStyle(ButtonStyle.Success)
            );
        };

        // İlk Özet Mesajını Gönder
        const replyMsg = await message.reply({
            embeds: [buildSummaryEmbed()],
            components: [getSummaryRow()]
        });

        // Buton Collector
        const collector = replyMsg.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 180_000 // 3 dakika
        });

        collector.on('collect', async (i: any) => {
            if (i.user.id !== author.id) {
                return i.reply({ content: `${EMOJIS.ERROR} Bu menüyü sadece komutu kullanan kişi yönlendirebilir.`, flags: 64 });
            }

            switch (i.customId) {
                case 'bg_show_list':
                    currentPage = 1;
                    await i.update({
                        embeds: [buildListEmbed(currentPage)],
                        components: [getListRow(currentPage)]
                    });
                    break;

                case 'bg_show_summary':
                case 'bg_refresh':
                    await i.update({
                        embeds: [buildSummaryEmbed()],
                        components: [getSummaryRow()]
                    });
                    break;

                case 'bg_prev_page':
                    if (currentPage > 1) currentPage--;
                    await i.update({
                        embeds: [buildListEmbed(currentPage)],
                        components: [getListRow(currentPage)]
                    });
                    break;

                case 'bg_next_page':
                    if (currentPage < totalPages) currentPage++;
                    await i.update({
                        embeds: [buildListEmbed(currentPage)],
                        components: [getListRow(currentPage)]
                    });
                    break;
            }
        });

        collector.on('end', () => {
            replyMsg.edit({ components: [] }).catch(() => {});
        });
    }
};
