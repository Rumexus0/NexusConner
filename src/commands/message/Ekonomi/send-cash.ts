import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');
import * as pgDb from '../../../handlers/pgClient';

const cooldowns = new Map();
const userSpamCount = new Map();
const activeCooldownWarnings = new Set();
const activeSpamWarnings = new Set();

export = {
    name: 'send-cash',
    description: 'Başka bir kullanıcıya para gönderirsiniz.',
    aliases: ['pay', 'gönder', 'transfer', 'send', 'cash-send'],
    category: 'Ekonomi',
    
    async execute(message: any, args: any) {
        const getEmoji = (name: any, fallback: any) => {
            const emoji = message.client.emojis.cache.find((e: any) => e.name === name);
            if (emoji) return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
            return fallback;
        };

        const nexuscoin = '<:nexuscoin:1523468238217019432>';
        const senderId = message.author.id;
        const now = Date.now();

        // --- SPAM VE COOLDOWN ---
        const cooldownTime = 10000;
        let count = userSpamCount.get(senderId) || 0;
        count++;
        userSpamCount.set(senderId, count);
        setTimeout(() => {
            if (userSpamCount.has(senderId)) {
                let c = userSpamCount.get(senderId);
                if (c > 0) userSpamCount.set(senderId, c - 1);
            }
        }, 3000);

        if (count >= 3) {
            if (!activeSpamWarnings.has(senderId)) {
                activeSpamWarnings.add(senderId);
                message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**, Lütfen yavaşla~ Benim için biraz fazla hızlısın :c`).then((msg: any) => {
                    setTimeout(() => { msg.delete().catch(() => {}); activeSpamWarnings.delete(senderId); }, 4000);
                });
            }
            return;
        }

        if (cooldowns.has(senderId)) {
            const expirationTime = cooldowns.get(senderId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(senderId)) {
                    activeCooldownWarnings.add(senderId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs);
                    });
                }
                return;
            }
        }

        cooldowns.set(senderId, now);
        setTimeout(() => { cooldowns.delete(senderId); activeCooldownWarnings.delete(senderId); }, cooldownTime);
        
        if (!args[0] || !args[1]) {
            return message.reply(`${EMOJIS.ERROR} Kullanım: \`.send-cash @kullanıcı <miktar>\``);
        }

        let receiverUser: any;
        if (message.mentions.users.size > 0) {
            receiverUser = message.mentions.users.first();
        } else {
            try {
                const user = await message.client.users.fetch(args[0].replace(/[<@!>]/g, ''));
                if (user) receiverUser = user;
            } catch (e: any) {
                return message.reply(`${EMOJIS.ERROR} Lütfen parayı göndereceğiniz kişiyi doğru etiketleyin veya ID girin.`);
            }
        }

        if (receiverUser.bot) {
            return message.reply(`${EMOJIS.ERROR} Botlara para gönderemezsiniz.`);
        }

        if (receiverUser.id === senderId) {
            return message.reply(`${EMOJIS.ERROR} Kendinize para gönderemezsiniz.`);
        }

        const currentBalance = await pgDb.getBalance(senderId);
        let amount = parseInt(args[1]);

        if (isNaN(amount) || amount <= 0) {
            return message.reply(`${EMOJIS.ERROR} Lütfen geçerli bir miktar girin (örnek: 1000).`);
        }

        if (currentBalance < amount) {
            return message.reply(`${EMOJIS.ERROR} Yetersiz bakiye! Mevcut bakiyen: **${currentBalance.toLocaleString()}** ${nexuscoin}`);
        }

        // --- ONAY EMBEDİ (Butonlu Stili) ---
        const confirmDesc = 
            `**${message.author.username}**, **${receiverUser.username}** adlı kullanıcıya NexusCoin göndermek üzeresin\n\n` +
            `Bu işlemi onaylamak için ${EMOJIS.SUCCESS} Onayla butonuna tıkla.\n` +
            `İptal etmek için ❎ İptal butonuna tıkla.\n\n` +
            `<@${message.author.id}>, <@${receiverUser.id}> adlı kullanıcıya şu miktarı verecek:\n` +
            `\`\`\`\n${amount.toLocaleString()} NexusCoin\n\`\`\``;

        const confirmEmbed = new EmbedBuilder()
            .setColor('#FEE75C')
            .setDescription(confirmDesc);

        const confirmButton = new ButtonBuilder()
            .setCustomId('confirm_transfer')
            .setLabel('Onayla')
            .setEmoji(`${EMOJIS.SUCCESS}`)
            .setStyle(ButtonStyle.Success);

        const cancelButton = new ButtonBuilder()
            .setCustomId('cancel_transfer')
            .setLabel('İptal')
            .setEmoji('❎')
            .setStyle(ButtonStyle.Danger);

        const row = new ActionRowBuilder().addComponents(confirmButton, cancelButton);

        const confirmMsg = await message.channel.send({ embeds: [confirmEmbed], components: [row] });

        const filter = (i: any) => i.user.id === senderId;
        const collector = confirmMsg.createMessageComponentCollector({ filter, time: 30000, max: 1 });

        collector.on('collect', async (interaction: any) => {
            if (interaction.customId === 'cancel_transfer') {
                const cancelEmbed = new EmbedBuilder()
                    .setColor('#ED4245')
                    .setDescription(`${EMOJIS.ERROR} **${message.author.username}** işlemi iptal etti.`);
                return interaction.update({ embeds: [cancelEmbed], components: [] });
            }

            if (interaction.customId === 'confirm_transfer') {
                // ✅ Onaylandı — transferi gerçekleştir
                // Bakiye tekrar kontrol et (onay beklerken değişmiş olabilir)
                const freshBalance = await pgDb.getBalance(senderId);
                if (freshBalance < amount) {
                    const failEmbed = new EmbedBuilder()
                        .setColor('#ED4245')
                        .setDescription(`${EMOJIS.ERROR} Yetersiz bakiye! Mevcut bakiyen: **${freshBalance.toLocaleString()}** ${nexuscoin}`);
                    return interaction.update({ embeds: [failEmbed], components: [] });
                }

                if (!(await pgDb.removeBalance(senderId, amount))) {
                    const failEmbed = new EmbedBuilder()
                        .setColor('#ED4245')
                        .setDescription(`${EMOJIS.ERROR} İşlem sırasında bir hata oluştu, lütfen tekrar dene.`);
                    return interaction.update({ embeds: [failEmbed], components: [] });
                }
                
                await pgDb.addBalance(receiverUser.id, amount);
                db.logTransaction(senderId, receiverUser.id, amount, 'user_transfer');

                const successDesc = 
                    `**${message.author.username}**, **${receiverUser.username}** adlı kullanıcıya NexusCoin göndermek üzeresin\n\n` +
                    `Bu işlemi onaylamak için ${EMOJIS.SUCCESS} Onayla butonuna tıkla.\n` +
                    `İptal etmek için ❎ İptal butonuna tıkla.\n\n` +
                    `<@${message.author.id}>, <@${receiverUser.id}> adlı kullanıcıya şu miktarı verecek:\n` +
                    `\`\`\`\n${amount.toLocaleString()} NexusCoin\n\`\`\``;

                const successEmbed = new EmbedBuilder()
                    .setColor('#57F287')
                    .setDescription(successDesc)
                    .setFooter({ text: `${message.author.username} kabul etti!` })
                    .setTimestamp();

                const successContent = `**💳 | <@${message.author.id}>**, <@${receiverUser.id}> adlı kullanıcıya **${amount.toLocaleString()} NexusCoin** gönderdi!`;

                await interaction.update({ content: successContent, embeds: [successEmbed], components: [] });

                // ═══════════════════════════════════════════════════════════
                // DONATE SİSTEMİ ENTEGRASYONU
                // Eğer alıcı donate alabilecek kişilerden biriyse, donate kaydı oluştur
                // ═══════════════════════════════════════════════════════════
                try {
                    const donateHandler = message.client.donateHandler;
                    if (donateHandler && donateHandler.isDonateReceiver(message.guild.id, receiverUser.id)) {
                        const result = await donateHandler.recordDonation(
                            senderId, 
                            receiverUser.id, 
                            amount, 
                            message.guild
                        );
                        
                        if (result && result.tier) {
                            // Donater rolü bilgisi ile ekstra mesaj gönder
                            const donateInfoEmbed = new EmbedBuilder()
                                .setColor(result.tier.color)
                                .setDescription(
                                    `${result.tier.emoji} **Donate Kaydedildi!**\n\n` +
                                    `> <@${senderId}> → <@${receiverUser.id}>\n` +
                                    `> Miktar: **${amount.toLocaleString()}** NexusCoin\n` +
                                    `> Toplam: **${result.totalAmount.toLocaleString()}** NexusCoin\n` +
                                    `> Donater Rolü: **${result.tier.name}**`
                                )
                                .setTimestamp();
                            
                            await message.channel.send({ embeds: [donateInfoEmbed] });
                        }
                    }
                } catch (donateError: any) {
                    console.error('Donate sistemi entegrasyon hatası:', donateError.message);
                    // Donate sistemi hatası ana transferi etkilememeli
                }
            }
        });

        collector.on('end', (collected: any) => {
            if (collected.size === 0) {
                confirmButton.setDisabled(true);
                cancelButton.setDisabled(true);
                const disabledRow = new ActionRowBuilder().addComponents(confirmButton, cancelButton);

                const timeoutEmbed = EmbedBuilder.from(confirmEmbed)
                    .setColor('#95A5A6')
                    .setFooter({ text: '⏰ İşlem süresi doldu.' });
                
                confirmMsg.edit({ embeds: [timeoutEmbed], components: [disabledRow] }).catch(() => {});
            }
        });
    }
};
