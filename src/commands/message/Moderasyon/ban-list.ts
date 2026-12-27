import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'ban-list',
    description: 'Sunucudaki banlı kullanıcıları listeler',
    category: 'Moderasyon',
    aliases: ['banlist', 'bans'],
    usage: `.ban-list`,
    cooldown: 10,

    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
                return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Üyeleri Yasakla** iznine sahip olmalısın!`);
            }

            // Bot'un yetkisi kontrol et
            if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.BanMembers)) {
                return message.reply(`${EMOJIS.ERROR} Botun **Üyeleri Yasakla** izni yok!`);
            }

            // İşlem mesajı
            const loadingMsg = await message.reply(`${EMOJIS.SEARCH} Ban listesi alınıyor...`);

            // Ban listesini al
            const bans = await message.guild.bans.fetch();
            
            if (bans.size === 0) {
                return loadingMsg.edit(`${EMOJIS.PARTY} Sunucuda banlı kullanıcı bulunmuyor!`);
            }

            // Banlı kullanıcıları id | isim formatında hazırla
            const bansArray = (Array.from(bans.values()) as any[]);
            const itemsPerPage = 15;
            const totalPages = Math.ceil(bans.size / itemsPerPage);
            
            // Varsayılan olarak ilk sayfa
            let currentPage = 1;

            // Embed oluşturma fonksiyonu
            function createEmbed(page: any) {
                const startIndex = (page - 1) * itemsPerPage;
                const endIndex = startIndex + itemsPerPage;
                const pageBans = bansArray.slice(startIndex, endIndex);
                
                // Formatlı liste
                const banList = pageBans.map(ban => 
                    `${ban.user.id} | ${ban.user.tag}`
                ).join('\n');
                
                const embed = new EmbedBuilder()
                    .setColor(0x2b2d31)
                    .setTitle(`🔨 Banlı Kullanıcılar [${page}/${totalPages}]`)
                    .setDescription(`\`\`\`\nID | İsim\n${'─'.repeat(50)}\n${banList}\n\`\`\``)
                    .addFields(
                        {
                            name: `${EMOJIS.CHART} Sayfa Bilgisi`,
                            value: `**${startIndex + 1}-${Math.min(endIndex, bans.size)}** / **${bans.size}** kullanıcı`,
                            inline: true
                        },
                        {
                            name: `${EMOJIS.CALENDAR} Tarih`,
                            value: `<t:${Math.floor(Date.now() / 1000)}:d>`,
                            inline: true
                        }
                    )
                    .setFooter({ 
                        text: `${message.guild.name} • Sayfa ${page}/${totalPages}`, 
                        iconURL: message.guild.iconURL({ dynamic: true }) 
                    })
                    .setTimestamp();
                
                return embed;
            }

            // İlk embed'i gönder
            const embed = createEmbed(currentPage);
            const sentMessage = await loadingMsg.edit({ 
                content: null, 
                embeds: [embed] 
            });

            // Eğer birden fazla sayfa varsa tepki ekle
            if (totalPages > 1) {
                await sentMessage.react('⬅️');
                await sentMessage.react('➡️');
                await sentMessage.react('❌');

                // Tepki collector'ı
                const filter = (reaction: any, user: any) => {
                    return ['<:nc_left:1586395806158684353>', '<:nc_right:1586395808801095701>', '<:nc_error:1586389445400076321>'].includes(reaction.emoji.name) && 
                           user.id === message.author.id;
                };

                const collector = sentMessage.createReactionCollector({ 
                    filter, 
                    time: 300000, // 5 dakika
                    dispose: true 
                });

                collector.on('collect', async (reaction: any, user: any) => {
                    // Tepkiyi kaldır
                    try {
                        await reaction.users.remove(user.id);
                    } catch (error: any) {
                        // İzin hatasını görmezden gel
                    }

                    if (reaction.emoji.name === '<:nc_left:1586395806158684353>' && currentPage > 1) {
                        currentPage--;
                    } else if (reaction.emoji.name === '<:nc_right:1586395808801095701>' && currentPage < totalPages) {
                        currentPage++;
                    } else if (reaction.emoji.name === '<:nc_error:1586389445400076321>') {
                        collector.stop();
                        return sentMessage.edit({ 
                            content: `${EMOJIS.ERROR} Ban listesi kapatıldı.`, 
                            embeds: [], 
                            reactions: [] 
                        });
                    }

                    // Güncellenmiş embed
                    const updatedEmbed = createEmbed(currentPage);
                    await sentMessage.edit({ embeds: [updatedEmbed] });
                });

                collector.on('end', () => {
                    sentMessage.reactions.removeAll().catch(() => {});
                });
            }

        } catch (error: any) {
            console.error('Ban listesi hatası:', error);
            await message.reply(`${EMOJIS.ERROR} Ban listesi alınırken bir hata oluştu!`);
        }
    }
};