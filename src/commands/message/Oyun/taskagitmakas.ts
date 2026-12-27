import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'taşkağıtmakas',
    description: 'Bot ile veya bir arkadaşınla taş-kağıt-makas oyna',
    aliases: ['tkm'],
    category: 'Oyun',
    
    async execute(message: any, args: any) {
        const target = message.mentions.users.first();
        
        // --- BOT İLE OYUN ---
        if (!target || target.bot || target.id === message.author.id) {
            const choices = ['taş', 'kağıt', 'makas'];
            let botChoice = choices[Math.floor(Math.random() * choices.length)];
            
            const embed = new EmbedBuilder()
                .setColor('#4ECDC4' as any)
                .setTitle('✊ Taş - Kağıt - Makas')
                .setDescription(`${message.author.username}, bir seçim yap!`)
                .addFields(
                    { name: `${EMOJIS.CLOCK} Süre`, value: '15 saniye', inline: true },
                    { name: `${EMOJIS.GAME} Durum`, value: 'Bekleniyor...', inline: true }
                )
                .setFooter({ text: 'Taş ✊ | Kağıt ✋ | Makas ✌️', iconURL: message.author.displayAvatarURL() })
                .setTimestamp();
            
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder().setCustomId('rock').setLabel('Taş').setEmoji('✊').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('paper').setLabel('Kağıt').setEmoji('✋').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('scissors').setLabel('Makas').setEmoji('✌️').setStyle(ButtonStyle.Danger)
                );
            
            const sentMessage = await message.channel.send({ embeds: [embed], components: [row] });
            
            const filter = (i: any) => i.user.id === message.author.id;
            const collector = sentMessage.createMessageComponentCollector({ filter, time: 15000 });
            
            collector.on('collect', async (i: any) => {
                const userChoice = i.customId === 'rock' ? 'taş' : i.customId === 'paper' ? 'kağıt' : 'makas';
                
                if (userChoice === botChoice) {
                    // Berabere durumu, bot yeni seçim yapar ve oyun devam eder
                    botChoice = choices[Math.floor(Math.random() * choices.length)];
                    
                    const tieEmbed = EmbedBuilder.from(embed)
                        .setDescription(`⚖️ **BERABERE!** İkimiz de **${userChoice.toUpperCase()}** seçtik!\nLütfen tekrar seçim yap.`)
                        .setColor('#F1C40F' as any);
                        
                    await i.update({ embeds: [tieEmbed] });
                    // Süreyi sıfırla ki kullanıcı düşünebilsin
                    collector.resetTimer();
                    return;
                }
                
                await i.deferUpdate();
                
                let result = '';
                let resultColor = '';
                
                if (
                    (userChoice === 'taş' && botChoice === 'makas') ||
                    (userChoice === 'kağıt' && botChoice === 'taş') ||
                    (userChoice === 'makas' && botChoice === 'kağıt')
                ) {
                    result = '<:nc_party:1586389501301756083> **KAZANDIN!**';
                    resultColor = '#2ECC71';
                } else {
                    result = '😢 **KAYBETTİN!**';
                    resultColor = '#E74C3C';
                }
                
                const resultEmbed = new EmbedBuilder()
                    .setColor(resultColor as any)
                    .setTitle('✊ Taş - Kağıt - Makas')
                    .setDescription(`${message.author.username} vs ${EMOJIS.BOT} Bot`)
                    .addFields(
                        { name: `${EMOJIS.USER} Senin Seçimin`, value: getEmoji(userChoice) + ' ' + userChoice.toUpperCase(), inline: true },
                        { name: `${EMOJIS.BOT} Bot'un Seçimi`, value: getEmoji(botChoice) + ' ' + botChoice.toUpperCase(), inline: true },
                        { name: `${EMOJIS.TROPHY} Sonuç`, value: result, inline: false }
                    )
                    .setFooter({ text: 'Oyun bitti! Tekrar oynamak için komutu tekrar kullanın', iconURL: message.author.displayAvatarURL() })
                    .setTimestamp();
                
                await sentMessage.edit({ embeds: [resultEmbed], components: [] });
                collector.stop();
            });
            
            collector.on('end', async (collected: any) => {
                if (collected.size === 0) {
                    const timeoutEmbed = EmbedBuilder.from(embed)
                        .setColor('#95A5A6' as any)
                        .setDescription(`${message.author.username}, zaman doldu!`)
                        .setFields(
                            { name: '⏰ Süre', value: 'DOLDU', inline: true },
                            { name: '🎮 Durum', value: 'İptal Edildi', inline: true }
                        );
                    await sentMessage.edit({ embeds: [timeoutEmbed], components: [] }).catch(()=>{});
                }
            });
        } 
        // --- 1V1 OYUN ---
        else {
            const embed = new EmbedBuilder()
                .setColor('#F1C40F' as any)
                .setTitle('⚔️ 1v1 Taş - Kağıt - Makas')
                .setDescription(`${message.author} vs ${target}\n\nHer iki oyuncunun da aşağıdaki butonlardan seçim yapması bekleniyor! \n*(Seçimler gizlidir, kimse kimsenin ne seçtiğini bilemez)*`)
                .addFields(
                    { name: `${EMOJIS.CLOCK} Süre`, value: '30 saniye', inline: true }
                )
                .setTimestamp();
            
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder().setCustomId('rock').setLabel('Taş').setEmoji('✊').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('paper').setLabel('Kağıt').setEmoji('✋').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('scissors').setLabel('Makas').setEmoji('✌️').setStyle(ButtonStyle.Danger)
                );
            
            const sentMessage = await message.channel.send({ content: `${target}, meydan okundun!`, embeds: [embed], components: [row] });
            
            const choices = new Map();
            
            const filter = (i: any) => i.user.id === message.author.id || i.user.id === target.id;
            const collector = sentMessage.createMessageComponentCollector({ filter, time: 30000 });
            
            collector.on('collect', async (i: any) => {
                const choice = i.customId === 'rock' ? 'taş' : i.customId === 'paper' ? 'kağıt' : 'makas';
                choices.set(i.user.id, choice);
                
                if (choices.size === 2) {
                    const p1Choice = choices.get(message.author.id);
                    const p2Choice = choices.get(target.id);
                    
                    if (p1Choice === p2Choice) {
                        choices.clear();
                        const tieEmbed = EmbedBuilder.from(embed)
                            .setDescription(`⚖️ **BERABERE!** İkiniz de **${p1Choice.toUpperCase()}** seçtiniz.\nLütfen butonlardan tekrar seçim yapın!`)
                            .setColor('#F1C40F' as any);
                            
                        await i.update({ embeds: [tieEmbed] });
                        collector.resetTimer();
                    } else {
                        await i.deferUpdate();
                        collector.stop('finished');
                    }
                } else {
                    await i.reply({ content: `${EMOJIS.SUCCESS} **${choice.toUpperCase()}** seçimin kaydedildi! Rakibinin seçimi bekleniyor...`, flags: 64 });
                }
            });
            
            collector.on('end', async (collected: any, reason: any) => {
                if (reason === 'finished') {
                    const p1Choice = choices.get(message.author.id);
                    const p2Choice = choices.get(target.id);
                    
                    let resultText = '';
                    let color = '#4ECDC4';
                    
                    if (
                        (p1Choice === 'taş' && p2Choice === 'makas') ||
                        (p1Choice === 'kağıt' && p2Choice === 'taş') ||
                        (p1Choice === 'makas' && p2Choice === 'kağıt')
                    ) {
                        resultText = `${EMOJIS.PARTY} **${message.author.username} KAZANDI!**`;
                        color = '#2ECC71';
                    } else {
                        resultText = `${EMOJIS.PARTY} **${target.username} KAZANDI!**`;
                        color = '#2ECC71';
                    }
                    
                    const resultEmbed = new EmbedBuilder()
                        .setColor(color as any)
                        .setTitle('⚔️ 1v1 Sonucu')
                        .setDescription(resultText)
                        .addFields(
                            { name: `${message.author.username}`, value: `${getEmoji(p1Choice)} ${p1Choice.toUpperCase()}`, inline: true },
                            { name: `VS`, value: `${EMOJIS.BOLT}`, inline: true },
                            { name: `${target.username}`, value: `${getEmoji(p2Choice)} ${p2Choice.toUpperCase()}`, inline: true }
                        )
                        .setTimestamp();
                        
                    await sentMessage.edit({ content: null, embeds: [resultEmbed], components: [] }).catch(()=>{});
                } else {
                    const timeoutEmbed = EmbedBuilder.from(embed)
                        .setColor('#E74C3C' as any)
                        .setDescription(`${EMOJIS.CLOCK} Süre doldu! Oyunculardan biri veya ikisi seçim yapmadı.`)
                        .setFields([]);
                        
                    await sentMessage.edit({ content: null, embeds: [timeoutEmbed], components: [] }).catch(()=>{});
                }
            });
        }
        
        function getEmoji(choice: any) {
            switch(choice) {
                case 'taş': return '✊';
                case 'kağıt': return '✋';
                case 'makas': return '✌️';
                default: return '❔';
            }
        }
    }
};