import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'emoji',
    description: 'Sohbette son yazılan mesajlardaki emojileri bulur ve listeler.',
    aliases: ['chat-emoji', 'sohbet-emoji', 'emojibul', 'emojiler-sohbet', 'emojiçal'],
    category: 'genel',
    usage: '!emoji',
    cooldown: 5,

    async execute(message: any, args: any) {
        if (!message.content.startsWith('!emoji')) return;

        const loadingMsg = await message.reply(`${EMOJIS.SEARCH} Sohbet geçmişi taranıyor...`);

        try {
            // Son 50 mesajı çek
            const messages = await message.channel.messages.fetch({ limit: 50 });
            
            const emojis = new Map(); // Tekrarları önlemek için map kullanıyoruz

            // Emojileri bulmak için regex
            const emojiRegex = /<(a?):([^:]+):(\d+)>/g;

            messages.forEach((msg: any) => {
                // Mesaj içeriğini tara
                if (msg.content) {
                    let match;
                    while ((match = emojiRegex.exec(msg.content)) !== null) {
                        const animated = match[1] === 'a';
                        const name = match[2];
                        const id = match[3];
                        emojis.set(id, { name, id, animated });
                    }
                }

                // Embed içeriklerini tara
                if (msg.embeds && msg.embeds.length > 0) {
                    msg.embeds.forEach((embed: any) => {
                        const textsToScan = [
                            embed.title,
                            embed.description,
                            embed.footer?.text,
                            embed.author?.name,
                            ...(embed.fields?.map((f: any) => f.name + ' ' + f.value) || [])
                        ].filter(Boolean).join(' ');

                        let match;
                        while ((match = emojiRegex.exec(textsToScan)) !== null) {
                            const animated = match[1] === 'a';
                            const name = match[2];
                            const id = match[3];
                            emojis.set(id, { name, id, animated });
                        }
                    });
                }
            });

            if (emojis.size === 0) {
                const noEmojiEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle('❌ Emoji Bulunamadı')
                    .setDescription('Son 50 mesaj içerisinde herhangi bir özel emoji bulunamadı.');
                return loadingMsg.edit({ content: null, embeds: [noEmojiEmbed] });
            }

            const emojiList = Array.from(emojis.values());
            let currentIndex = 0;

            const generateEmbed = (index: any) => {
                const emoji = emojiList[index];
                const ext = emoji.animated ? 'gif' : 'png';
                const url = `https://cdn.discordapp.com/emojis/${emoji.id}.${ext}?size=512`;

                return new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle('Enlarged Emoji')
                    .setDescription(`\`emoji\` \`${emoji.name}\` \`${emoji.id}\``)
                    .setImage(url);
            };

            const generateComponents = (index: any) => {
                const emoji = emojiList[index];
                
                const row = new ActionRowBuilder<any>().addComponents(
                    new ButtonBuilder()
                        .setCustomId('chatemoji_prev')
                        .setEmoji('◀')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(index === 0),
                    new ButtonBuilder()
                        .setCustomId('chatemoji_page')
                        .setLabel(`${index + 1}/${emojiList.length}`)
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('chatemoji_next')
                        .setEmoji('▶')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(index === emojiList.length - 1),
                    new ButtonBuilder()
                        .setCustomId(`addemoji_${emoji.id}_${emoji.name}_${emoji.animated}`)
                        .setLabel('Steal')
                        .setEmoji('🕵️‍♂️')
                        .setStyle(ButtonStyle.Primary)
                );

                return [row];
            };

            await loadingMsg.edit({
                content: null,
                embeds: [generateEmbed(currentIndex)],
                components: generateComponents(currentIndex)
            });

            // Pagination Collector
            const collector = loadingMsg.createMessageComponentCollector({
                filter: (i: any) => i.user.id === message.author.id && i.customId.startsWith('chatemoji_'),
                time: 120000 // 2 dakika
            });

            collector.on('collect', async (interaction: any) => {
                if (interaction.customId === 'chatemoji_prev') {
                    currentIndex--;
                } else if (interaction.customId === 'chatemoji_next') {
                    currentIndex++;
                }

                await interaction.update({
                    embeds: [generateEmbed(currentIndex)],
                    components: generateComponents(currentIndex)
                });
            });

            collector.on('end', () => {
                const disabledComponents = generateComponents(currentIndex);
                disabledComponents[0].components.forEach(c => {
                    if (c.data.custom_id.startsWith('chatemoji_')) {
                        c.setDisabled(true);
                    }
                });
                loadingMsg.edit({ components: disabledComponents }).catch(() => {});
            });

        } catch (error) {
            console.error(error);
            loadingMsg.edit({ content: `${EMOJIS.ERROR} Emojiler aranırken bir hata oluştu.`, embeds: [], components: [] }).catch(() => {});
        }
    }
};
