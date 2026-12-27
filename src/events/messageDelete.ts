import { Events, EmbedBuilder, AuditLogEvent } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');

export = {
    name: Events.MessageDelete,

    async execute(message: any) {
        try {
            // Sadece sunucudaki mesajlar ve bot olmayan mesajlar loglanır
            if (!message.guild || message.author?.bot) return;

            // Ek / Görsel Kontrolü
            const hasAttachments = message.attachments && message.attachments.size > 0;
            let firstImageUrl: string | null = null;
            const attachmentLinks: string[] = [];

            if (hasAttachments) {
                message.attachments.forEach((att: any) => {
                    const isImage = att.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(att.name || att.url);
                    const url = att.proxyURL || att.url;
                    if (isImage && !firstImageUrl) {
                        firstImageUrl = url;
                    }
                    attachmentLinks.push(`• [${att.name || 'Görsel/Dosya'}](${url})`);
                });
            }

            // --- ETİKETLENEN KULLANICILARA DM GÖNDERME ---
            if (message.mentions.users.size > 0) {
                try {
                    let deleter = message.author;

                    if (message.guild.members.me && message.guild.members.me.permissions && message.guild.members.me.permissions.has('ViewAuditLog')) {
                        const auditLogs = await message.guild.fetchAuditLogs({
                            limit: 1,
                            type: AuditLogEvent.MessageDelete,
                        }).catch(() => null);

                        if (auditLogs) {
                            const deletionLog = auditLogs.entries.first();
                            if (deletionLog && deletionLog.target.id === message.author.id && deletionLog.createdTimestamp > (Date.now() - 5000)) {
                                deleter = deletionLog.executor;
                            }
                        }
                    }

                    const formatDuration = (ms: any) => {
                        const seconds = Math.floor((ms / 1000) % 60);
                        const minutes = Math.floor((ms / (1000 * 60)) % 60);
                        const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
                        const days = Math.floor(ms / (1000 * 60 * 60 * 24));

                        let parts = [];
                        if (days > 0) parts.push(`${days} Gün`);
                        if (hours > 0) parts.push(`${hours} Saat`);
                        if (minutes > 0) parts.push(`${minutes} Dakika`);
                        if (seconds > 0 || parts.length === 0) parts.push(`${seconds} Saniye`);

                        return parts.join(' ');
                    };

                    const diffMs = Date.now() - message.createdTimestamp;
                    const diffStr = formatDuration(diffMs);

                    const dmEmbed = new EmbedBuilder()
                        .setColor(0xED4245)
                        .setAuthor({ name: message.guild.name, iconURL: message.guild.iconURL({ dynamic: true }) || undefined })
                        .setThumbnail(message.author.displayAvatarURL({ dynamic: true, size: 256 }))
                        .setFooter({
                            text: `Mesajı Silen: ${deleter.username}`,
                            iconURL: deleter.displayAvatarURL({ dynamic: true, size: 32 })
                        });

                    if (firstImageUrl) {
                        dmEmbed.setImage(firstImageUrl);
                    }

                    let replyText = '';
                    if (message.reference && message.reference.messageId) {
                        const replyUrl = `https://discord.com/channels/${message.guild.id}/${message.channel.id}/${message.reference.messageId}`;
                        replyText = `\n● <:nc_back:1586395803289784362> [Yanıtlanan Mesaj](${replyUrl})`;
                    }

                    let rawContent = message.content?.trim() || '';
                    if (rawContent.length === 0 && hasAttachments) {
                        rawContent = `<:nc_image:1586395793990881430> [Yalnızca Görsel / Dosya Ekli]`;
                    } else if (rawContent.length === 0) {
                        rawContent = `[İçerik Bulunamadı veya Yalnızca Etiket]`;
                    }

                    let dmContent = rawContent.length > 1000 ? rawContent.substring(0, 990) + '...' : rawContent;

                    for (const [userId, mentionedUser] of message.mentions.users) {
                        if (mentionedUser.bot) continue;

                        let description = `<@${message.author.id}> (**${message.author.username}**) seni etiketledi ama mesaj silindi.\n\n`;
                        description += `${EMOJIS.CHAT} **Silinen Mesajın İçeriği:**\n\n`;
                        description += `● ${EMOJIS.CHAT} **${dmContent}**\n\n`;

                        if (attachmentLinks.length > 0) {
                            description += `<:nc_image:1586395793990881430> **Silinen Fotoğraf / Ekler (${message.attachments.size}):**\n${attachmentLinks.join('\n')}\n\n`;
                        }

                        description += `${EMOJIS.INFO} **Mesaj Bilgileri:**\n`;
                        description += `● ${EMOJIS.CALENDAR} Mesaj Yazılış: <t:${Math.floor(message.createdTimestamp / 1000)}:F> (<t:${Math.floor(message.createdTimestamp / 1000)}:R>)\n`;
                        description += `● ${EMOJIS.CLOCK} Mesaj Silinme: **${diffStr}** sonra\n\n`;

                        description += `📍 **Mesajın Konumu:**\n`;
                        description += `● 🌑 ${message.guild.name} › ${message.channel}\n`;
                        description += `● ✈️ [Silindiği Yere Git](${message.url})${replyText}`;

                        dmEmbed.setDescription(description);

                        try {
                            await mentionedUser.send({ embeds: [dmEmbed] });
                        } catch (e: any) {
                            console.error(`Silinen mesaj DM'si gönderilemedi (${mentionedUser.tag}):`, e.message);
                        }
                    }
                } catch (dmError: any) {
                    console.error('Silinen mesaj DM gönderme hatası:', dmError);
                }
            }
            // --- ETİKETLENEN KULLANICILARA DM GÖNDERME BİTİŞ ---

            // Mesaj içeriği ve ek kontrolü
            let content = message.content?.trim() || '';

            if (content.length === 0 && !hasAttachments) {
                // Ne metin var ne de fotoğraf/ek var, loglama
                return;
            }

            if (content.length === 0 && hasAttachments) {
                content = '<:nc_image:1586395793990881430> [Yalnızca Görsel / Dosya Ekli]';
            }

            // Mesaj log kanalını veritabanından al
            const logData = db.getMesajLogChannel(message.guild.id);
            if (!logData) return;

            const logChannelId = logData.log_channel_id;

            // Log kanalı silinen kanalın ta kendisiyse sonsuz döngüyü önle
            if (message.channel.id === logChannelId) return;

            // Karakter uzunluğu kontrolü
            if (content.length > 1000) {
                content = content.substring(0, 990) + '...';
            }

            const embed = new EmbedBuilder()
                .setColor(0xE74C3C) // Kırmızı
                .setTitle('🗑️ Mesaj Silindi!')
                .setDescription([
                    `> <:member:1521966645734543570> **Kullanıcı:** ${message.author} (\`${message.author.tag}\` / \`${message.author.id}\`)`,
                    `> <:metin_kanallari:1522213242338934916> **Kanal:** ${message.channel} (\`#${message.channel.name}\`)`,
                    `> <:kral:1522213023266246666> **Sunucu:** \`${message.guild.name}\``,
                    `> <:timer:1521966586091667646> **Zaman:** <t:${Math.floor(Date.now() / 1000)}:F>`
                ].join('\n'))
                .addFields({
                    name: `${EMOJIS.CHAT} Silinen Mesaj İçeriği`,
                    value: `\`\`\`${content}\`\`\``
                })
                .setThumbnail(message.author.displayAvatarURL({ dynamic: true, size: 256 }))
                .setTimestamp()
                .setFooter({ text: `${message.guild.name} • Mesaj Logu`, iconURL: message.guild.iconURL() });

            // Silinen ilk fotoğrafı Embed görseli olarak ayarla
            if (firstImageUrl) {
                embed.setImage(firstImageUrl);
            }

            // Birden fazla ek veya fotoğraf varsa detay alanını ekle
            if (attachmentLinks.length > 0) {
                embed.addFields({
                    name: `<:nc_image:1586395793990881430> Silinen Görsel / Ekler (${message.attachments.size})`,
                    value: attachmentLinks.join('\n').substring(0, 1024)
                });
            }

            await webhookLogger.send(message.guild, logChannelId, 'mesaj', { embeds: [embed] });

        } catch (error: any) {
            console.error('Mesaj silme logu hatası:', error);
        }
    }
};
