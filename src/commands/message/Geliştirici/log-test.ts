import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');
import webhookLogger = require('../../../utils/webhookLogger');
import config = require('../../../../config.json');

export = {
    name: 'log-test',
    description: 'Ayarlı tüm log kanallarına gerçek çıktı formatında 1\'er adet önizleme logu gönderir (Sadece Bot Sahibi).',
    category: 'Geliştirici',
    usage: '.log-test',
    aliases: ['logtest', 'testlog'],

    async execute(message: any) {
        const isOwner = config.bot?.owners?.includes(message.author.id);
        if (!isOwner) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(0xED4245)
                        .setDescription(`${EMOJIS.ERROR} **|** Bu komutu sadece **Bot Sahibi** kullanabilir!`),
                ],
            });
        }

        const { guild, author, channel } = message;
        if (!guild) return;

        const nowSec = Math.floor(Date.now() / 1000);
        const userAvatar = author.displayAvatarURL({ dynamic: true, size: 256 });
        const guildIcon = guild.iconURL() || undefined;
        const firstRole = guild.roles.cache.find((r: any) => r.id !== guild.id && !r.managed) || guild.roles.everyone;

        const items: Array<{
            label: string;
            category: string;
            getChannelId: () => string | null | undefined;
            buildPayload: () => any;
        }> = [
            {
                label: 'ban-log',
                category: 'ban',
                getChannelId: () => db.getBanLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0xC0392B)
                            .setTitle('🔨 Üye Sunucudan Yasaklandı! (Ban)')
                            .setDescription([
                                `${EMOJIS.USER} **Yasaklanan Üye:** ${author} (\`${author.tag}\` / \`${author.id}\`)`,
                                `${EMOJIS.SHIELD} **Yasaklayan Yetkili:** ${author} (\`${author.tag}\`)`,
                                `${EMOJIS.INFO} **Yasaklama Sebebi:** \`Sunucu kurallarına aykırı davranış\``,
                                `${EMOJIS.CLOCK} **Zaman:** <t:${nowSec}:F> (<t:${nowSec}:R>)`,
                            ].join('\n'))
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Ban Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'mute-log',
                category: 'mod',
                getChannelId: () => db.getMuteSettings(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0xF39C12)
                            .setTitle('🔇 Üye Susturuldu! (Mute)')
                            .setDescription([
                                `${EMOJIS.USER} **Kullanıcı:** ${author} (\`${author.tag}\` / \`${author.id}\`)`,
                                `${EMOJIS.SHIELD} **Yetkili:** ${author} (\`${author.tag}\`)`,
                                `${EMOJIS.CLOCK} **Süre:** \`10 dakika\``,
                                `${EMOJIS.EDIT} **Sebep:** \`Spam / Flood\``,
                                `${EMOJIS.CALENDAR} **Zaman:** <t:${nowSec}:F> (<t:${nowSec}:R>)`,
                            ].join('\n'))
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Mute Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'jail-log',
                category: 'jail',
                getChannelId: () => db.getJailLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x7F8C8D)
                            .setTitle('🔒 Üye Hapse Atıldı! (Jail)')
                            .setDescription([
                                `${EMOJIS.USER} **Kullanıcı:** ${author} (\`${author.tag}\` / \`${author.id}\`)`,
                                `${EMOJIS.SHIELD} **Yetkili:** ${author} (\`${author.tag}\`)`,
                                `${EMOJIS.CLOCK} **Süre:** \`1 saat\``,
                                `${EMOJIS.EDIT} **Sebep:** \`Kural ihlali\``,
                                `${EMOJIS.CALENDAR} **Zaman:** <t:${nowSec}:F> (<t:${nowSec}:R>)`,
                            ].join('\n'))
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Jail Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'kick-log',
                category: 'kick',
                getChannelId: () => db.getKickLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0xE67E22)
                            .setTitle('👢 Üye Sunucudan Atıldı! (Kick)')
                            .setDescription([
                                `${EMOJIS.USER} **Atılan Üye:** ${author} (\`${author.tag}\` / \`${author.id}\`)`,
                                `${EMOJIS.SHIELD} **Atan Yetkili:** ${author} (\`${author.tag}\`)`,
                                `${EMOJIS.INFO} **Sebep:** \`Uyarı tekrarı\``,
                                `${EMOJIS.CLOCK} **Zaman:** <t:${nowSec}:F> (<t:${nowSec}:R>)`,
                            ].join('\n'))
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Kick Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'mod-log',
                category: 'mod',
                getChannelId: () => db.getModLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x2C3E50)
                            .setTitle('🛡️ Moderasyon İşlemi')
                            .setDescription([
                                `${EMOJIS.USER} **Hedef:** ${author} (\`${author.id}\`)`,
                                `${EMOJIS.SHIELD} **Yetkili:** ${author}`,
                                `${EMOJIS.EDIT} **İşlem:** \`Mesaj Temizleme (25 mesaj)\``,
                                `${EMOJIS.CHAT} **Kanal:** ${channel}`,
                            ].join('\n'))
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Moderasyon Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'koruma-log',
                category: 'mod',
                getChannelId: () => db.getKorumaSettings(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0xED4245)
                            .setTitle('🔒 Koruma Sistemi Tetiklendi!')
                            .setDescription(`${EMOJIS.WARN} **Spam / Link koruması** bir mesajı engelledi.`)
                            .addFields(
                                { name: `${EMOJIS.USER} Kullanıcı`, value: `${author} (\`${author.id}\`)`, inline: true },
                                { name: `${EMOJIS.CHAT} Kanal`, value: `${channel}`, inline: true },
                                { name: `${EMOJIS.SHIELD} Aksiyon`, value: '`Mesaj Silindi`', inline: true }
                            )
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Koruma Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'ticket-log',
                category: 'ticket',
                getChannelId: () => db.getTicketLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x00BCD4)
                            .setTitle('🎫 Destek Talebi Oluşturuldu')
                            .addFields(
                                { name: `${EMOJIS.USER} Açan`, value: `${author}`, inline: true },
                                { name: `${EMOJIS.FOLDER} Kategori`, value: 'Genel Destek', inline: true },
                                { name: `${EMOJIS.EDIT} Sebep`, value: 'Sunucu ayarları hakkında destek', inline: false }
                            )
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Ticket Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'komut-log',
                category: 'komut',
                getChannelId: () => db.getKomutLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x34495E)
                            .setTitle('⌨️ Prefix Komutu Kullanıldı')
                            .addFields(
                                { name: `${EMOJIS.USER} Kullanıcı`, value: `${author} (\`${author.id}\`)`, inline: true },
                                { name: `${EMOJIS.CHAT} Kanal`, value: `${channel}`, inline: true },
                                { name: `${EMOJIS.SETTINGS} Komut`, value: '`.log-ayarla`', inline: false }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Komut Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'rol-log',
                category: 'rol',
                getChannelId: () => db.getRolLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x1ABC9C)
                            .setTitle('🎭 Üye Rolleri Güncellendi')
                            .setDescription(`${author} kullanıcısının rolleri güncellendi.`)
                            .addFields(
                                { name: `${EMOJIS.PLUS} Eklenen Roller (1)`, value: `${firstRole}`, inline: false },
                                { name: `${EMOJIS.SHIELD} İşlemi Yapan`, value: `${author}`, inline: false }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Rol Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'uyarı-log',
                category: 'uyari',
                getChannelId: () => db.getUyariLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0xF39C12)
                            .setTitle('⚠️ Kullanıcı Uyarıldı!')
                            .addFields(
                                { name: `${EMOJIS.USER} Kullanıcı`, value: `${author} (\`${author.tag}\`)`, inline: true },
                                { name: `${EMOJIS.WARN} Uyarı`, value: '`1/3`', inline: true },
                                { name: `${EMOJIS.LIST} Sebep`, value: 'Sohbet kurallarına uyulmadı', inline: false },
                                { name: `${EMOJIS.CHAT} Kanal`, value: `${channel}`, inline: false }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Uyarı Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'mesaj-log',
                category: 'mesaj',
                getChannelId: () => db.getMesajLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x3498DB)
                            .setTitle('🗑️ Mesaj Silindi!')
                            .addFields(
                                { name: `${EMOJIS.USER} Yazar`, value: `${author} (\`${author.id}\`)`, inline: true },
                                { name: `${EMOJIS.CHAT} Kanal`, value: `${channel}`, inline: true },
                                { name: `${EMOJIS.EDIT} Silinen Mesaj İçeriği`, value: '```Merhaba, bu silinen bir mesaj örneğidir.```', inline: false }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Mesaj Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'profil-log',
                category: 'profil',
                getChannelId: () => db.getProfilLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0xE67E22)
                            .setTitle('🔄 Sunucu Profili Güncellendi!')
                            .setThumbnail(userAvatar)
                            .setDescription(`**Kullanıcı:** ${author} (\`${author.id}\`) sunucu profilini güncelledi.`)
                            .addFields({
                                name: `${EMOJIS.EDIT} Takma Ad Değişikliği`,
                                value: `**Eski:** \`${author.username}\`\n**Yeni:** \`${message.member?.displayName || author.username}\``,
                                inline: false,
                            })
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Profil Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'ses-log',
                category: 'ses',
                getChannelId: () => db.getSesLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x9B59B6)
                            .setTitle('🔊 Ses Kanalına Katıldı')
                            .setDescription(`${author} kullanıcısı bir ses kanalına katıldı.`)
                            .addFields(
                                { name: `${EMOJIS.VOICE} Kanal`, value: `\`Genel Ses\``, inline: true },
                                { name: `${EMOJIS.MIC} Mikrofon`, value: 'Açık', inline: true },
                                { name: `${EMOJIS.CLOCK} Zaman`, value: `<t:${nowSec}:R>`, inline: true }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Ses Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'kanal-log',
                category: 'kanal',
                getChannelId: () => db.getKanalLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x2ECC71)
                            .setTitle('🆕 Yeni Kanal Oluşturuldu!')
                            .addFields(
                                { name: `${EMOJIS.CHAT} Kanal Adı`, value: `${channel} (\`#${channel.name}\`)`, inline: true },
                                { name: `${EMOJIS.ID} Kanal ID`, value: `\`${channel.id}\``, inline: true },
                                { name: `${EMOJIS.FOLDER} Kanal Tipi`, value: 'Text (Yazı Kanalı)', inline: true },
                                { name: `${EMOJIS.SHIELD} Oluşturan Yetkili`, value: `${author}`, inline: false }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Kanal Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'üye-log',
                category: 'uye',
                getChannelId: () => db.getUyeLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x2ECC71)
                            .setTitle('📥 Sunucuya Yeni Üye Katıldı!')
                            .setDescription(`**${author.tag}** (\`${author.id}\`) sunucuya katıldı.`)
                            .setThumbnail(userAvatar)
                            .addFields(
                                { name: `${EMOJIS.USER} Kullanıcı`, value: `${author} (${author.tag})`, inline: true },
                                { name: `${EMOJIS.ID} Kullanıcı ID`, value: `\`${author.id}\``, inline: true },
                                { name: `${EMOJIS.CALENDAR} Hesap Oluşturulma`, value: `<t:${Math.floor(author.createdTimestamp / 1000)}:F>\n(<t:${Math.floor(author.createdTimestamp / 1000)}:R>)`, inline: false },
                                { name: `${EMOJIS.INFO} Durum`, value: `${EMOJIS.SUCCESS} Güvenli Hesap`, inline: false },
                                { name: `${EMOJIS.USERS} Sunucu Üye Sayısı`, value: `**${guild.memberCount}** üye`, inline: true }
                            )
                            .setTimestamp()
                            .setFooter({ text: `Sunucu: ${guild.name} • Üye Giriş Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'otorol-log',
                category: 'rol',
                getChannelId: () => db.getOtorolLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    content: `${EMOJIS.SUCCESS} ${author} (\`${author.id}\`) sunucuya katıldı ve **${firstRole.name}** rolü otomatik olarak verildi.`,
                }),
            },
            {
                label: 'durum-log',
                category: 'durum',
                getChannelId: () => db.getDurumLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x2ECC71)
                            .setTitle('🟢 Kullanıcı Durumu Değişti')
                            .setDescription(`${author} kullanıcısının durumu güncellendi.`)
                            .addFields(
                                { name: `${EMOJIS.USER} Kullanıcı`, value: `${author}`, inline: true },
                                { name: `${EMOJIS.DOT_GRAY} Eski Durum`, value: 'Çevrimdışı', inline: true },
                                { name: `${EMOJIS.DOT_GREEN} Yeni Durum`, value: 'Çevrimiçi', inline: true }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Durum Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
            {
                label: 'tepki-log',
                category: 'mesaj',
                getChannelId: () => db.getTepkiLogChannel(guild.id)?.log_channel_id,
                buildPayload: () => ({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x3498DB)
                            .setTitle('👍 Mesaja Tepki Eklendi')
                            .addFields(
                                { name: `${EMOJIS.USER} Kullanıcı`, value: `${author}`, inline: true },
                                { name: `${EMOJIS.CHAT} Kanal`, value: `${channel}`, inline: true },
                                { name: `${EMOJIS.SPARKLE} Emoji`, value: `${EMOJIS.SUCCESS}`, inline: true }
                            )
                            .setThumbnail(userAvatar)
                            .setTimestamp()
                            .setFooter({ text: `${guild.name} • Tepki Logu`, iconURL: guildIcon }),
                    ],
                }),
            },
        ];

        const statusMsg = await message.reply(`${EMOJIS.LOADING} Tüm ayarlı log kanallarına önizleme mesajları gönderiliyor...`);

        const sent: string[] = [];
        const skipped: string[] = [];
        const failed: string[] = [];

        for (const item of items) {
            const chId = item.getChannelId();
            if (!chId) {
                skipped.push(item.label);
                continue;
            }
            try {
                const ok = await webhookLogger.send(guild, chId, item.category, item.buildPayload());
                if (ok) sent.push(item.label);
                else failed.push(item.label);
            } catch {
                failed.push(item.label);
            }
            await new Promise((r) => setTimeout(r, 350));
        }

        const lines = [
            `${EMOJIS.SUCCESS} **Log önizleme gönderimi tamamlandı.**`,
            `• **Gönderilen (${sent.length}):** ${sent.length ? sent.map((s) => `\`${s}\``).join(', ') : 'Yok'}`,
        ];
        if (skipped.length) lines.push(`• **Kapalı/Ayarlı Değil (${skipped.length}):** ${skipped.map((s) => `\`${s}\``).join(', ')}`);
        if (failed.length) lines.push(`• **Hata (${failed.length}):** ${failed.map((s) => `\`${s}\``).join(', ')}`);

        await statusMsg.edit(lines.join('\n')).catch(() => {});
    },
};
