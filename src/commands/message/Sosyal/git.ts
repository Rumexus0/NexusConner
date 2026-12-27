import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'git',
    aliases: ['yaninagit'],
    description: 'Etiketlediğiniz kullanıcının ses kanalına gidersiniz.',
    category: 'Kullanıcı',
    
    async execute(message: any, args: any) {
        const targetUser = message.mentions.members.first();
        
        if (!targetUser) {
            return message.reply(`${EMOJIS.ERROR} Lütfen yanına gitmek istediğiniz kullanıcıyı etiketleyin.`);
        }

        if (targetUser.id === message.author.id) {
            return message.reply(`${EMOJIS.ERROR} Kendinize gidemezsiniz.`);
        }

        if (targetUser.user.bot) {
            return message.reply(`${EMOJIS.ERROR} Botların yanına gidemezsiniz.`);
        }

        const authorVoiceChannel = message.member.voice.channel;
        const targetVoiceChannel = targetUser.voice.channel;

        if (!authorVoiceChannel) {
            return message.reply(`${EMOJIS.ERROR} Bir kullanıcının yanına gitmek için önce bir ses kanalında olmalısınız.`);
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
            .setDescription(`${targetUser}, ${message.author} senin bulunduğun **${targetVoiceChannel.name}** kanalına gelmek istiyor.\nKabul ediyor musun?`)
            .setTimestamp();

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('git_kabul')
                    .setLabel('Gelsin')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji(`${EMOJIS.SUCCESS}`),
                new ButtonBuilder()
                    .setCustomId('git_red')
                    .setLabel('Gelmesin')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji(`${EMOJIS.ERROR}`)
            );

        const sentMessage = await message.reply({ content: `${targetUser}`, embeds: [embed], components: [row] });

        const filter = (interaction: any) => interaction.user.id === targetUser.id;
        const collector = sentMessage.createMessageComponentCollector({ filter, time: 60000, max: 1 });

        collector.on('collect', async (interaction: any) => {
            if (interaction.customId === 'git_kabul') {
                if (!targetUser.voice.channel) {
                    await interaction.update({ 
                        content: `${EMOJIS.ERROR} İşlem başarısız! ${targetUser} sesten ayrılmış.`, 
                        embeds: [], 
                        components: [] 
                    });
                    return;
                }
                
                if (!message.member.voice.channel) {
                    await interaction.update({ 
                        content: `${EMOJIS.ERROR} İşlem başarısız! ${message.author} sesten ayrılmış.`, 
                        embeds: [], 
                        components: [] 
                    });
                    return;
                }

                try {
                    await message.member.voice.setChannel(targetVoiceChannel);
                    
                    const successEmbed = new EmbedBuilder()
                        .setColor(0x2ECC71)
                        .setDescription(`${EMOJIS.SUCCESS} ${message.author} başarıyla **${targetVoiceChannel.name}** kanalına ${targetUser} yanına gitti!`);
                    
                    await interaction.update({ content: null, embeds: [successEmbed], components: [] });
                } catch (error) {
                    console.error('Kullanıcı yanına giderken hata:', error);
                    await interaction.update({ content: `${EMOJIS.ERROR} Yanına giderken bir hata oluştu (Yetkim yetersiz olabilir).`, embeds: [], components: [] });
                }
            } else if (interaction.customId === 'git_red') {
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
