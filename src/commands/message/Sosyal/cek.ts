import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'çek',
    aliases: ['cek', 'yaninacek'],
    description: 'Etiketlediğiniz kullanıcıyı bulunduğunuz ses kanalına çeker.',
    category: 'Kullanıcı',
    
    async execute(message: any, args: any) {
        const targetUser = message.mentions.members.first();
        
        if (!targetUser) {
            return message.reply(`${EMOJIS.ERROR} Lütfen yanınıza çekmek istediğiniz kullanıcıyı etiketleyin.`);
        }

        if (targetUser.id === message.author.id) {
            return message.reply(`${EMOJIS.ERROR} Kendinizi çekemezsiniz.`);
        }

        if (targetUser.user.bot) {
            return message.reply(`${EMOJIS.ERROR} Botları sese çekemezsiniz.`);
        }

        const authorVoiceChannel = message.member.voice.channel;
        const targetVoiceChannel = targetUser.voice.channel;

        if (!authorVoiceChannel) {
            return message.reply(`${EMOJIS.ERROR} Bir kullanıcıyı yanınıza çekmek için önce bir ses kanalında olmalısınız.`);
        }

        if (!targetVoiceChannel) {
            return message.reply(`${EMOJIS.ERROR} ${targetUser} şu anda bir ses kanalında değil.`);
        }

        if (authorVoiceChannel.id === targetVoiceChannel.id) {
            return message.reply(`${EMOJIS.ERROR} ${targetUser} ile zaten aynı ses kanalındasınız.`);
        }

        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setAuthor({ name: 'Sesli Kanal Taşıma İsteği', iconURL: message.author.displayAvatarURL({ dynamic: true }) })
            .setDescription(`${targetUser}, ${message.author} seni **${authorVoiceChannel.name}** kanalına çekmek istiyor.\nKabul ediyor musun?`)
            .setTimestamp();

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('cek_kabul')
                    .setLabel('Gel')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji(`${EMOJIS.SUCCESS}`),
                new ButtonBuilder()
                    .setCustomId('cek_red')
                    .setLabel('Gitme')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji(`${EMOJIS.ERROR}`)
            );

        const sentMessage = await message.reply({ content: `${targetUser}`, embeds: [embed], components: [row] });

        const filter = (interaction: any) => interaction.user.id === targetUser.id;
        const collector = sentMessage.createMessageComponentCollector({ filter, time: 60000, max: 1 });

        collector.on('collect', async (interaction: any) => {
            if (interaction.customId === 'cek_kabul') {
                if (!targetUser.voice.channel) {
                    await interaction.update({ 
                        content: `${EMOJIS.ERROR} Taşıma başarısız! ${targetUser} sesten ayrılmış.`, 
                        embeds: [], 
                        components: [] 
                    });
                    return;
                }
                
                if (!message.member.voice.channel) {
                    await interaction.update({ 
                        content: `${EMOJIS.ERROR} Taşıma başarısız! ${message.author} sesten ayrılmış.`, 
                        embeds: [], 
                        components: [] 
                    });
                    return;
                }

                try {
                    await targetUser.voice.setChannel(authorVoiceChannel);
                    
                    const successEmbed = new EmbedBuilder()
                        .setColor(0x2ECC71)
                        .setDescription(`${EMOJIS.SUCCESS} ${targetUser} başarıyla ${message.author} tarafından **${authorVoiceChannel.name}** kanalına çekildi!`);
                    
                    await interaction.update({ content: null, embeds: [successEmbed], components: [] });
                } catch (error) {
                    console.error('Kullanıcı çekilirken hata:', error);
                    await interaction.update({ content: `${EMOJIS.ERROR} Kullanıcı taşınırken bir hata oluştu (Yetkim yetersiz olabilir).`, embeds: [], components: [] });
                }
            } else if (interaction.customId === 'cek_red') {
                const rejectEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} ${targetUser}, yanına gelme isteğini reddetti.`);
                
                await interaction.update({ content: null, embeds: [rejectEmbed], components: [] });
            }
        });

        collector.on('end', async (collected: any, reason: any) => {
            if (reason === 'time') {
                const timeoutEmbed = new EmbedBuilder()
                    .setColor(0x95A5A6)
                    .setDescription(`${EMOJIS.CLOCK} İsteğin süresi doldu. ${targetUser} cevap vermedi.`);
                
                try {
                    await sentMessage.edit({ content: null, embeds: [timeoutEmbed], components: [] });
                } catch (e) {
                    // Mesaj silinmiş olabilir
                }
            }
        });
    }
};
