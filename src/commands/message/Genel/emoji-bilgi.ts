import { EmbedBuilder, Colors } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'emoji-bilgi',
    aliases: ['emojiinfo', 'emojibilgi', 'emojibid'],
    description: 'Emoji hakkında detaylı bilgi gösterir',
    usage: `.emoji-bilgi <emoji>`,
    category: 'moderation',
    cooldown: 3,
    
    async execute(message: any, args: any) {
        try {
            // ARGÜMAN KONTROLÜ
            if (!args[0]) {
                const helpEmbed = new EmbedBuilder()
                    .setColor(Colors.Blurple)
                    .setTitle('📊 Emoji Bilgi Sistemi')
                    .setDescription('Bir emojinin detaylı bilgilerini gösterir')
                    .setThumbnail('https://cdn.discordapp.com/emojis/1107531320150462475.png')
                    .addFields(
                        { 
                            name: '🔹 Kullanım', 
                            value: `\`${message.prefix || '.'}emoji-bilgi <emoji>\``, 
                        },
                        { 
                            name: `${EMOJIS.EDIT} Örnekler`, 
                            value: `\`${message.prefix || '.'}emoji-bilgi 😎\`\n\`${message.prefix || '.'}emoji-bilgi :emoji_adi:\`\n\`${message.prefix || '.'}emoji-bilgi <a:emoji:123456789>\``, 
                        }
                    )
                    .setFooter({ 
                        text: `<:nc_home:1586395822856343613> ${message.guild.name}`, 
                        iconURL: message.guild.iconURL() 
                    });
                
                return message.reply({ embeds: [helpEmbed] });
            }
            
            // EMOJİYİ BUL
            const emojiText = args[0];
            let emoji = null;
            
            // 1. Özel emoji kontrolü
            if (emojiText.startsWith('<') && emojiText.endsWith('>')) {
                const emojiId = emojiText.match(/\d{17,20}/)?.[0];
                if (emojiId) {
                    emoji = message.guild.emojis.cache.get(emojiId);
                }
            }
            
            // 2. İsim ile arama
            if (!emoji) {
                const emojiName = emojiText.replace(/:/g, '').toLowerCase();
                emoji = message.guild.emojis.cache.find((e: any) => 
                    e.name.toLowerCase() === emojiName
                );
            }
            
            // EMOJİ BULUNAMADI
            if (!emoji) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(Colors.Red)
                    .setTitle('❌ Emoji Bulunamadı')
                    .setDescription('Bu emoji bu sunucuda mevcut değil!')
                    .setThumbnail('https://cdn.discordapp.com/emojis/1107531320150462475.png')
                    .addFields(
                        { 
                            name: `${EMOJIS.SEARCH} İpucu`, 
                            value: 'Sunucuya özel bir emoji kullanmalısın!\n\n' +
                                   '**Örnek:**\n' +
                                   '• `😎` - Standart emoji\n' +
                                   '• `:emoji_adi:` - İsim ile\n' +
                                   '• `<:emoji:123456789>` - ID ile'
                        }
                    )
                    .setFooter({ 
                        text: `<:nc_chart:1586389423766118411> Sunucudaki emoji sayısı: ${message.guild.emojis.cache.size}`, 
                        iconURL: message.guild.iconURL() 
                    });
                
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // EMOJİ BİLGİLERİ
            const emojiURL = emoji.imageURL({ size: 512 });
            const createdDate = new Date(emoji.createdTimestamp);
            const formattedDate = createdDate.toLocaleDateString('tr-TR', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            
            const relativeTime = `<t:${Math.floor(emoji.createdTimestamp / 1000)}:R>`;
            
            // RENK SEÇİMİ
            const embedColor = emoji.animated ? Colors.Purple : Colors.Blue;
            
            // ANA EMBED (TEKNİK DETAYLAR OLMADAN)
            const embed = new EmbedBuilder()
                .setColor(embedColor)
                .setTitle(`📊 ${emoji.name} - Emoji Bilgileri`)
                .setDescription(`${emoji} **emojisinin detaylı bilgileri:**`)
                .setThumbnail(emojiURL)
                .addFields(
                    {
                        name: `${EMOJIS.ID} Temel Bilgiler`,
                        value: `**${emoji} Emoji**\n` +
                               `${EMOJIS.EDIT} **İsim:** \`${emoji.name}\`\n` +
                               `<:nc_numbers:1586817910767362118> **ID:** \`${emoji.id}\`\n` +
                               `🔤 **Format:** \`${emoji.identifier}\``,
                        inline: false
                    },
                    {
                        name: `${EMOJIS.MASK} Emoji Tipi`,
                        value: emoji.animated ? 
                               '🌀 **Animasyonlu Emoji**\n<:nc_sparkle:1586389519609892974> **Hareketli GIF formatında**' : 
                               '<:nc_image:1586395793990881430> **Statik Emoji**\n<:nc_palette:1586817900877189283> **Sabit PNG formatında**',
                        inline: false
                    },
                    {
                        name: `${EMOJIS.CALENDAR} Oluşturulma Bilgileri`,
                        value: `<:nc_calendar:1586389420800745574> **Tarih:** ${formattedDate}\n` +
                               `${EMOJIS.CLOCK} **Ne zaman:** ${relativeTime}\n` +
                               `<:nc_home:1586395822856343613> **Sunucu:** ${emoji.guild.name}`,
                        inline: false
                    }
                )
                .setImage(emojiURL)
                .setFooter({ 
                    text: `<:nc_user:1586389548668293280> ${message.author.tag} • <:nc_chart:1586389423766118411> Emoji Bilgi Sistemi`, 
                    iconURL: message.author.displayAvatarURL() 
                })
                .setTimestamp();
            
            // MESAJI GÖNDER
            const sentMessage = await message.reply({ 
                content: `${emoji} **emojisi bulundu!**`,
                embeds: [embed] 
            });
            
            // 10 SANİYE SONRA KOMUT MESAJINI SİL
            setTimeout(async () => {
                try {
                    await message.delete().catch(() => {});
                } catch (error) {
                    // Mesaj silinemezse hata verme
                }
            }, 10000);
            
        } catch (error) {
            console.error('Emoji bilgi komutu hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(Colors.Red)
                .setTitle('❌ Hata!')
                .setDescription('Emoji bilgileri alınırken bir sorun oluştu.')
                .setFooter({ text: 'Lütfen daha sonra tekrar deneyin.' });
            
            await message.reply({ embeds: [errorEmbed] });
        }
    }
};