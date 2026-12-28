import { EmbedBuilder, Colors, SnowflakeUtil } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'emoji-bilgi',
    aliases: ['emojiinfo', 'emojibilgi', 'emojibid'],
    description: 'Emoji hakkında detaylı bilgi gösterir',
    usage: `.emoji-bilgi <emoji | id | isim>`,
    category: 'Genel',
    cooldown: 3,

    async execute(message: any, args: any) {
        try {
            const prefix = message.prefix || '.';

            // ARGÜMAN KONTROLÜ
            if (!args[0]) {
                const helpEmbed = new EmbedBuilder()
                    .setColor(Colors.Blurple)
                    .setTitle('📊 Emoji Bilgi Sistemi')
                    .setDescription('Bu sunucudaki veya başka bir sunucudaki özel emojinin detaylı bilgilerini gösterir.')
                    .addFields(
                        {
                            name: '🔹 Kullanım',
                            value: `\`${prefix}emoji-bilgi <emoji | id | isim>\``,
                        },
                        {
                            name: `${EMOJIS.EDIT} Örnekler`,
                            value:
                                `\`${prefix}emoji-bilgi <:emoji:123456789012345678>\`\n` +
                                `\`${prefix}emoji-bilgi <a:emoji:123456789012345678>\`\n` +
                                `\`${prefix}emoji-bilgi :emoji_adi:\`\n` +
                                `\`${prefix}emoji-bilgi 123456789012345678\``,
                        }
                    )
                    .setFooter({
                        text: message.guild ? message.guild.name : 'Emoji Bilgi Sistemi',
                        iconURL: message.guild?.iconURL() || undefined,
                    });

                return message.reply({ embeds: [helpEmbed] });
            }

            const emojiText = args[0].trim();
            let emoji: any = null;
            let externalEmoji: {
                id: string;
                name: string;
                animated: boolean;
                identifier: string;
                raw: string;
                imageURL: string;
                createdTimestamp: number;
                guildName: string;
            } | null = null;

            // Sunucu emojileri cache'ini tazele (eksikse bulabilmesi için)
            if (message.guild) {
                await message.guild.emojis.fetch().catch(() => {});
            }

            // 1. Özel emoji formatı: <:isim:id> veya <a:isim:id>
            const customMatch = emojiText.match(/^<(a)?:([a-zA-Z0-9_~]+):(\d{17,20})>$/);
            if (customMatch) {
                const animated = Boolean(customMatch[1]);
                const name = customMatch[2];
                const id = customMatch[3];

                emoji =
                    message.guild?.emojis.cache.get(id) ||
                    message.client.emojis.cache.get(id) ||
                    null;

                if (!emoji) {
                    const ext = animated ? 'gif' : 'png';
                    const createdTimestamp = Number(SnowflakeUtil.deconstruct(BigInt(id)).timestamp);
                    externalEmoji = {
                        id,
                        name,
                        animated,
                        identifier: `${animated ? 'a:' : ''}${name}:${id}`,
                        raw: `<${animated ? 'a' : ''}:${name}:${id}>`,
                        imageURL: `https://cdn.discordapp.com/emojis/${id}.${ext}?size=512&quality=lossless`,
                        createdTimestamp,
                        guildName: 'Harici Sunucu',
                    };
                }
            }

            // 2. Doğrudan Emoji ID girilmişse
            if (!emoji && !externalEmoji && /^\d{17,20}$/.test(emojiText)) {
                const id = emojiText;
                emoji =
                    message.guild?.emojis.cache.get(id) ||
                    message.client.emojis.cache.get(id) ||
                    null;

                if (!emoji) {
                    // CDN üzerinden animasyonlu (gif) mu yoksa statik (png) mi kontrol et
                    const gifUrl = `https://cdn.discordapp.com/emojis/${id}.gif?size=512&quality=lossless`;
                    const pngUrl = `https://cdn.discordapp.com/emojis/${id}.png?size=512&quality=lossless`;
                    let animated = false;
                    let found = false;

                    try {
                        const gifRes = await fetch(gifUrl, { method: 'HEAD' });
                        if (gifRes.ok) {
                            animated = true;
                            found = true;
                        } else {
                            const pngRes = await fetch(pngUrl, { method: 'HEAD' });
                            if (pngRes.ok) found = true;
                        }
                    } catch {
                        // Ağ hatası olursa yine de deneyebilmek için found=false bırak
                    }

                    if (found) {
                        const createdTimestamp = Number(SnowflakeUtil.deconstruct(BigInt(id)).timestamp);
                        externalEmoji = {
                            id,
                            name: 'Bilinmiyor (Harici Emoji)',
                            animated,
                            identifier: id,
                            raw: '',
                            imageURL: animated ? gifUrl : pngUrl,
                            createdTimestamp,
                            guildName: 'Harici Sunucu',
                        };
                    }
                }
            }

            // 3. İsim ile arama (önce bu sunucu, sonra botun olduğu tüm sunucular)
            if (!emoji && !externalEmoji) {
                const emojiName = emojiText.replace(/:/g, '').toLowerCase();
                if (emojiName) {
                    emoji =
                        message.guild?.emojis.cache.find((e: any) => e.name.toLowerCase() === emojiName) ||
                        message.client.emojis.cache.find((e: any) => e.name.toLowerCase() === emojiName) ||
                        message.guild?.emojis.cache.find((e: any) => e.name.toLowerCase().includes(emojiName)) ||
                        message.client.emojis.cache.find((e: any) => e.name.toLowerCase().includes(emojiName)) ||
                        null;
                }
            }

            // EMOJİ BULUNAMADI
            if (!emoji && !externalEmoji) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(Colors.Red)
                    .setTitle('❌ Emoji Bulunamadı')
                    .setDescription('Bu emoji bu sunucuda veya botun bulunduğu sunucularda bulunamadı!')
                    .addFields({
                        name: `${EMOJIS.SEARCH} İpucu`,
                        value:
                            'Şu formatlardan birini deneyebilirsin:\n' +
                            '• `:emoji_adi:` — İsim ile (botun olduğu sunucularda arar)\n' +
                            '• `<:emoji:123456789012345678>` — Başka sunucunun emojisi dahil\n' +
                            '• `123456789012345678` — Doğrudan emoji ID ile',
                    })
                    .setFooter({
                        text: `Bu sunucudaki emoji sayısı: ${message.guild?.emojis.cache.size ?? 0}`,
                        iconURL: message.guild?.iconURL() || undefined,
                    });

                return message.reply({ embeds: [errorEmbed] });
            }

            // ORTAK BİLGİLERİ HAZIRLA
            const info = emoji
                ? {
                      id: emoji.id,
                      name: emoji.name,
                      animated: Boolean(emoji.animated),
                      identifier: emoji.identifier,
                      raw: emoji.toString(),
                      imageURL: emoji.imageURL({ size: 512 }),
                      createdTimestamp: emoji.createdTimestamp,
                      guildName: emoji.guild?.name || 'Bilinmiyor',
                  }
                : externalEmoji!;

            const createdDate = new Date(info.createdTimestamp);
            const formattedDate = createdDate.toLocaleDateString('tr-TR', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
            const relativeTime = `<t:${Math.floor(info.createdTimestamp / 1000)}:R>`;
            const embedColor = info.animated ? Colors.Purple : Colors.Blue;

            const embed = new EmbedBuilder()
                .setColor(embedColor)
                .setTitle(`📊 ${info.name} — Emoji Bilgileri`)
                .setDescription(
                    info.raw
                        ? `${info.raw} **emojisinin detaylı bilgileri:**`
                        : `**\`${info.id}\`** ID'li emojinin detaylı bilgileri:`
                )
                .setThumbnail(info.imageURL)
                .addFields(
                    {
                        name: `${EMOJIS.ID} Temel Bilgiler`,
                        value:
                            `${EMOJIS.EDIT} **İsim:** \`${info.name}\`\n` +
                            `${EMOJIS.getEmoji('NUMBERS')} **ID:** \`${info.id}\`\n` +
                            `🔤 **Format:** \`${info.identifier}\``,
                        inline: false,
                    },
                    {
                        name: `${EMOJIS.MASK} Emoji Tipi`,
                        value: info.animated
                            ? `🌀 **Animasyonlu Emoji**\n${EMOJIS.getEmoji('SPARKLE')} **Hareketli GIF formatında**`
                            : `${EMOJIS.getEmoji('IMAGE')} **Statik Emoji**\n${EMOJIS.getEmoji('PALETTE')} **Sabit PNG formatında**`,
                        inline: false,
                    },
                    {
                        name: `${EMOJIS.CALENDAR} Oluşturulma Bilgileri`,
                        value:
                            `${EMOJIS.getEmoji('CALENDAR')} **Tarih:** ${formattedDate}\n` +
                            `${EMOJIS.CLOCK} **Ne zaman:** ${relativeTime}\n` +
                            `🏠 **Sunucu:** ${info.guildName}`,
                        inline: false,
                    },
                    {
                        name: '🔗 Bağlantı',
                        value: `[Emojinin Görselini Aç](${info.imageURL})`,
                        inline: false,
                    }
                )
                .setImage(info.imageURL)
                .setFooter({
                    text: `${message.author.tag} • Emoji Bilgi Sistemi`,
                    iconURL: message.author.displayAvatarURL(),
                })
                .setTimestamp();

            await message.reply({
                embeds: [embed],
            });
        } catch (error) {
            console.error('Emoji bilgi komutu hatası:', error);

            const errorEmbed = new EmbedBuilder()
                .setColor(Colors.Red)
                .setTitle('❌ Hata!')
                .setDescription('Emoji bilgileri alınırken bir sorun oluştu.')
                .setFooter({ text: 'Lütfen daha sonra tekrar deneyin.' });

            await message.reply({ embeds: [errorEmbed] });
        }
    },
};
