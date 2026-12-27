import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('emojiler')
        .setDescription('Sunucudaki emojileri listeler ve indirme imkânı sunar'),

    async execute(interaction: any) {
        const guild = interaction.guild;
        
        // Emojileri güncel olarak API'den çek (önbellekte silinen emojiler kalmış olabilir)
        const emojis = await guild.emojis.fetch();

        if (emojis.size === 0) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu sunucuda hiç emoji bulunamadı.`, flags: 64 });
        }

        const staticEmojis = emojis.filter((e: any) => !e.animated).map((e: any) => e.toString());
        const animatedEmojis = emojis.filter((e: any) => e.animated).map((e: any) => e.toString());

        const maxStatic = 50 + (guild.premiumTier === 1 ? 50 : guild.premiumTier === 2 ? 100 : guild.premiumTier === 3 ? 200 : 0);
        const maxAnimated = maxStatic;

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setAuthor({ 
                name: `${guild.name} Sunucusunun emojileri`, 
                iconURL: guild.iconURL({ dynamic: true }) 
            })
            .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }));

        const chunkArray = (arr: any, chunkSize: any) => {
            const chunks = [];
            let current = '';
            for (const emoji of arr) {
                if (current.length + emoji.length > chunkSize) {
                    chunks.push(current);
                    current = emoji;
                } else {
                    current += emoji;
                }
            }
            if (current) chunks.push(current);
            return chunks;
        };

        const staticChunks = chunkArray(staticEmojis, 1024);
        const animatedChunks = chunkArray(animatedEmojis, 1024);

        if (staticChunks.length > 0) {
            staticChunks.forEach((chunk, i) => {
                const title = i === 0 ? `Emojiler [${staticEmojis.length}/${maxStatic}]` : `Emojiler (Devam)`;
                embed.addFields({ name: title, value: chunk || 'Yok', inline: true });
            });
        } else {
            embed.addFields({ name: `Emojiler [0/${maxStatic}]`, value: 'Yok', inline: true });
        }

        if (animatedChunks.length > 0) {
            animatedChunks.forEach((chunk, i) => {
                const title = i === 0 ? `Hareketli Emojiler [${animatedEmojis.length}/${maxAnimated}]` : `Hareketli Emojiler (Devam)`;
                embed.addFields({ name: title, value: chunk || 'Yok', inline: true });
            });
        } else {
            embed.addFields({ name: `Hareketli Emojiler [0/${maxAnimated}]`, value: 'Yok', inline: true });
        }

        const now = new Date();
        const dateStr = `${now.getDate().toString().padStart(2, '0')}.${(now.getMonth()+1).toString().padStart(2, '0')}.${now.getFullYear()} - ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

        embed.setFooter({ 
            text: `Sorgulayan: ${interaction.member.displayName} | Son güncellenme: ${dateStr}`,
            iconURL: interaction.user.displayAvatarURL({ dynamic: true })
        });

        const components = [];

        const selectOptions = (Array.from(emojis.values()) as any[]).slice(0, 25).map((emoji: any) => ({
            label: emoji.name,
            value: emoji.id,
            emoji: { id: emoji.id, name: emoji.name, animated: emoji.animated }
        }));

        if (selectOptions.length > 0) {
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId(`emoji_select_${interaction.user.id}`)
                .setPlaceholder('😀 Emojiler')
                .addOptions(selectOptions);
            components.push(new ActionRowBuilder().addComponents(selectMenu));
        }

        components.push(new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`emoji_zip_${interaction.user.id}`)
                .setLabel('Emojileri winrarla')
                .setEmoji('🗃️')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`emoji_delete_${interaction.user.id}`)
                .setLabel('Sil')
                .setEmoji(`${EMOJIS.TRASH}`)
                .setStyle(ButtonStyle.Danger)
        ));

        return interaction.reply({ embeds: [embed], components });
    }
};
