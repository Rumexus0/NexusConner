import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import giveawayDb = require('./giveawayHandler');

class GiveawayManager {
    client!: any;
    timers!: any;
    updateIntervals!: any;
    constructor(client: any) {
        this.client = client;
        this.timers = new Map();
        this.updateIntervals = new Map();
    }

    async initialize() {
        const activeGiveaways = giveawayDb.getAllActiveGiveaways();
        console.log(`🎉 ${activeGiveaways.length} aktif çekiliş bulundu, timerlar kuruluyor...`);
        for (const gw of activeGiveaways) {
            this.scheduleEnd(gw);
            this.scheduleUpdate(gw);
        }
        console.log('✅ Giveaway timerları kuruldu.');

        // Dashboard üzerinden açılan yeni çekilişleri yakalamak için periyodik kontrol
        setInterval(() => this.checkForNewGiveaways(), 15000);
    }

    checkForNewGiveaways() {
        try {
            const activeGiveaways = giveawayDb.getAllActiveGiveaways();
            for (const gw of activeGiveaways) {
                // Eğer timer'da yoksa ve mesaj ID'si varsa, yeni bir çekiliştir.
                if (!this.timers.has(gw.id) && gw.message_id) {
                    console.log(`[GiveawayManager] Yeni çekiliş tespit edildi (ID: ${gw.id}), timer başlatılıyor.`);
                    this.scheduleEnd(gw);
                    this.scheduleUpdate(gw);
                }
            }
        } catch (error: any) {
            console.error('[GiveawayManager] Yeni çekiliş kontrol hatası:', error.message);
        }
    }

    scheduleEnd(giveaway: any) {
        const timeLeft = giveaway.end_time - Date.now();
        if (timeLeft <= 0) { this.endGiveaway(giveaway.id); return; }
        if (this.timers.has(giveaway.id)) clearTimeout(this.timers.get(giveaway.id));
        this.timers.set(giveaway.id, setTimeout(() => this.endGiveaway(giveaway.id), Math.min(timeLeft, 2147483647)));
    }

    scheduleUpdate(giveaway: any) {
        if (this.updateIntervals.has(giveaway.id)) clearInterval(this.updateIntervals.get(giveaway.id));
        this.updateIntervals.set(giveaway.id, setInterval(() => this.updateGiveawayEmbed(giveaway.id), 30000));
    }

    async updateGiveawayEmbed(giveawayId: any) {
        try {
            const gw = giveawayDb.getGiveaway(giveawayId);
            if (!gw || gw.ended) {
                if (this.updateIntervals.has(giveawayId)) { clearInterval(this.updateIntervals.get(giveawayId)); this.updateIntervals.delete(giveawayId); }
                return;
            }
            const channel = await this.client.channels.fetch(gw.channel_id).catch(() => null);
            if (!channel || !gw.message_id) return;
            const message = await channel.messages.fetch(gw.message_id).catch(() => null);
            if (!message || typeof message.edit !== 'function') return;
            await message.edit({ embeds: [this.buildEmbed(gw)], components: this.buildButtons(gw) }).catch(() => {});
        } catch (e: any) {}
    }

    // ═══════════════════════════════════════════
    // ÇEKİLİŞİ BİTİR
    // ═══════════════════════════════════════════
    async endGiveaway(giveawayId: any) {
        try {
            const gw = giveawayDb.getGiveaway(giveawayId);
            if (!gw || gw.ended) return;

            if (this.timers.has(giveawayId)) { clearTimeout(this.timers.get(giveawayId)); this.timers.delete(giveawayId); }
            if (this.updateIntervals.has(giveawayId)) { clearInterval(this.updateIntervals.get(giveawayId)); this.updateIntervals.delete(giveawayId); }

            const winners = giveawayDb.selectWinners(giveawayId, gw.winner_count);
            giveawayDb.endGiveaway(giveawayId, winners);

            const channel = await this.client.channels.fetch(gw.channel_id).catch(() => null);
            if (!channel) return;
            const message = gw.message_id ? await channel.messages.fetch(gw.message_id).catch(() => null) : null;
            const entryCount = giveawayDb.getEntryCount(giveawayId);

            const endDate = new Date(gw.end_time);
            const now = new Date();
            const isToday = endDate.toDateString() === now.toDateString();
            const timeStr = endDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            const footerText = `Sona erdi • ${isToday ? 'bugün' : endDate.toLocaleDateString('tr-TR')} saat ${timeStr}`;

            // Bitmiş embed — SS'teki gibi
            const endEmbed = new EmbedBuilder()
                .setColor(gw.end_color || '#2B2D31')
                .setTitle(gw.prize);

            if (gw.thumbnail_url) endEmbed.setThumbnail(gw.thumbnail_url);
            if (gw.image_url) endEmbed.setImage(gw.image_url);

            const disabledRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`giveaway_enter_${giveawayId}`).setLabel(`${entryCount}`).setStyle(ButtonStyle.Secondary).setEmoji('🎉').setDisabled(true),
                new ButtonBuilder().setCustomId(`giveaway_participants_${giveawayId}`).setLabel('Katılımcılar').setStyle(ButtonStyle.Secondary).setEmoji('👤').setDisabled(true)
            );

            if (winners.length === 0) {
                endEmbed.setDescription([
                    'Yeterli katılımcı olmadığı için kazanan belirlenemedi.',
                    '',
                    footerText
                ].join('\n'));
                if (message && typeof message.edit === 'function') await message.edit({ content: '🎊 **ÇEKİLİŞ BİTTİ** 🎊', embeds: [endEmbed], components: [disabledRow] }).catch(() => {});
                await channel.send({ content: `${EMOJIS.PARTY} **${gw.prize}** çekilişi sona erdi!\n😔 Yeterli katılımcı bulunamadı.` }).catch(() => {});
            } else {
                const winnerMentions = winners.map(w => `<@${w}>`).join(', ');
                endEmbed.setDescription([
                    `Kazanan${winners.length > 1 ? 'lar' : ''}: ${winnerMentions}`,
                    '',
                    footerText
                ].join('\n'));

                if (message && typeof message.edit === 'function') await message.edit({ content: '🎊 **ÇEKİLİŞ BİTTİ** 🎊', embeds: [endEmbed], components: [disabledRow] }).catch(() => {});

                // ═══ Kanala embed bildirim mesajı ═══
                const messageLink = gw.message_id ? `https://discord.com/channels/${gw.guild_id}/${gw.channel_id}/${gw.message_id}` : null;

                const announceDesc = [
                    `${winnerMentions}, **${gw.prize}** çekilişini kazandı!`,
                    ``,
                    `• Çekiliş Sahibi: <@${gw.host_id}>`
                ];
                if (gw.message_id) announceDesc.push(`• Yeniden Çekme Komutu: \`/giveaway reroll ${gw.message_id}\``);

                const channelAnnounceEmbed = new EmbedBuilder()
                    .setColor('#2B2D31')
                    .setDescription(announceDesc.join('\n'));

                const sendPayload: any = {
                    content: `Tebrikler! ${EMOJIS.PARTY}`,
                    embeds: [channelAnnounceEmbed],
                };

                if (messageLink) {
                    const channelLinkRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setLabel('Çekiliş Mesajı')
                            .setStyle(ButtonStyle.Link)
                            .setURL(messageLink)
                            .setEmoji(`${EMOJIS.LINK}`)
                    );
                    sendPayload.components = [channelLinkRow];
                }

                await channel.send(sendPayload).catch(() => {});

                // ═══ Kazananlara rol ver ═══
                if (gw.winners_role_id) {
                    const guild = await this.client.guilds.fetch(gw.guild_id).catch(() => null);
                    if (guild) {
                        for (const winnerId of winners) {
                            try {
                                const member = await guild.members.fetch(winnerId).catch(() => null);
                                if (member) await member.roles.add(gw.winners_role_id).catch(() => {});
                            } catch (e: any) {}
                        }
                    }
                }

                // ═══ Kazananlara DM embed gönder ═══
                const serverName = channel.guild?.name || 'Sunucu';
                const dmEndDate = new Date(gw.end_time);
                const dateStr = dmEndDate.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
                const dmTimeStr = dmEndDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

                for (const winnerId of winners) {
                    try {
                        const user = await this.client.users.fetch(winnerId).catch(() => null);
                        if (user) {
                            const dmEmbed = new EmbedBuilder()
                                .setColor('#2B2D31')
                                .setAuthor({ name: 'Tebrikler!', iconURL: 'https://cdn.discordapp.com/emojis/1088541689487212614.webp' })
                                .setDescription([
                                    `Tebrikler! **${serverName}** sunucusunda **${gw.prize}** çekilişini kazandınız!`,
                                    gw.winners_dm_message ? `\n${gw.winners_dm_message.replace(/{prize}/g, gw.prize).replace(/{server}/g, serverName)}` : ''
                                ].filter(Boolean).join('\n'))
                                .setFooter({ text: `${dateStr} ${dmTimeStr}` });

                            const dmPayload: any = { embeds: [dmEmbed] };

                            if (messageLink) {
                                const dmLinkRow = new ActionRowBuilder().addComponents(
                                    new ButtonBuilder()
                                        .setLabel('Çekiliş Mesajı')
                                        .setStyle(ButtonStyle.Link)
                                        .setURL(messageLink)
                                        .setEmoji(`${EMOJIS.LINK}`)
                                );
                                dmPayload.components = [dmLinkRow];
                            }

                            await user.send(dmPayload).catch(() => {});
                        }
                    } catch (e: any) {}
                }
            }
        } catch (error: any) {
            console.error('Giveaway bitirme hatası:', error);
        }
    }

    async rerollGiveaway(giveawayId: any, count = null) {
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw || !gw.ended) return null;
        const newWinners = giveawayDb.selectWinners(giveawayId, count || gw.winner_count);
        giveawayDb.updateWinners(giveawayId, newWinners);
        return newWinners;
    }

    // ═══════════════════════════════════════════
    // KATILIM İŞLEMİ (Buton)
    // ═══════════════════════════════════════════
    async handleEntry(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);

        if (!gw || gw.ended) return interaction.reply({ content: `${EMOJIS.ERROR} Bu çekiliş sona erdi.`, flags: 64 });

        const userId = interaction.user.id;

        // Zaten katılmışsa — ayrılma butonu göster
        if (giveawayDb.hasEntered(giveawayId, userId)) {
            const leaveRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`giveaway_leave_${giveawayId}`)
                    .setLabel('Çekilişten Ayrıl')
                    .setStyle(ButtonStyle.Danger)
            );
            return interaction.reply({
                content: 'Bu çekilişe zaten katıldınız! Ayrılmak istiyorsanız "Çekilişten Ayrıl" butonuna tıklayın!',
                components: [leaveRow],
                flags: 64
            });
        }

        const member = interaction.member;

        // Bypass kontrolü
        const canBypass = gw.bypass_role_id && member.roles.cache.has(gw.bypass_role_id);

        if (!canBypass) {
            // Rol gereksinimi
            if (gw.required_role_id && !member.roles.cache.has(gw.required_role_id)) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bu çekilişe katılmak için <@&${gw.required_role_id}> rolüne sahip olmalısınız.`, flags: 64 });
            }
        }

        // Bonus giriş
        let entries = 1;
        if (gw.bonus_role_id && member.roles.cache.has(gw.bonus_role_id)) {
            entries = gw.bonus_entries || 2;
        }

        giveawayDb.addEntry(giveawayId, userId, entries);

        const embed = this.buildEmbed(gw);
        const buttons = this.buildButtons(gw);
        await interaction.update({ embeds: [embed], components: buttons }).catch(() => {});

        const bonusText = entries > 1 ? ` (**${entries}x** bonus giriş!)` : '';
        return interaction.followUp({ content: `${EMOJIS.SUCCESS} Çekilişe katıldınız!${bonusText}`, flags: 64 }).catch(() => {});
    }

    // ═══════════════════════════════════════════
    // ÇEKİLİŞTEN AYRILMA (Buton)
    // ═══════════════════════════════════════════
    async handleLeaveButton(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);

        if (!gw || gw.ended) return interaction.reply({ content: `${EMOJIS.ERROR} Bu çekiliş sona erdi.`, flags: 64 });

        const userId = interaction.user.id;

        if (!giveawayDb.hasEntered(giveawayId, userId)) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Zaten bu çekilişte değilsiniz.`, flags: 64 });
        }

        giveawayDb.removeEntry(giveawayId, userId);
        this.updateGiveawayEmbed(giveawayId);

        return interaction.update({
            content: '🚪 Çekilişten başarıyla ayrıldınız.',
            components: []
        });
    }

    // ═══════════════════════════════════════════
    // KATILIMCI LİSTESİ (Buton)
    // ═══════════════════════════════════════════
    async handleParticipants(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş bulunamadı.`, flags: 64 });

        const entries = giveawayDb.getEntries(giveawayId);
        if (entries.length === 0) return interaction.reply({ content: '<:nc_list:1586389478086541334> Henüz katılımcı yok.', flags: 64 });

        const list = entries.slice(0, 30).map((e: any, i: any) => `${i + 1}. <@${e.user_id}> — **${e.entries}** katılım hakkı`).join('\n');
        const embed = new EmbedBuilder()
            .setColor('#2B2D31')
            .setTitle(`👥 Katılımcılar — ${gw.prize}`)
            .setDescription(list + (entries.length > 30 ? `\n\n... ve ${entries.length - 30} kişi daha` : ''))
            .setFooter({ text: `Toplam: ${entries.length} katılımcı` })
            .setTimestamp();

        const { PermissionFlagsBits } = require('discord.js');
        if (interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`giveaway_remove_${giveawayId}`)
                    .setLabel('Katılımcı Kaldır')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji(`${EMOJIS.TRASH}`)
            );
            return interaction.reply({ embeds: [embed], components: [row], flags: 64 });
        }

        return interaction.reply({ embeds: [embed], flags: 64 });
    }

    // ═══════════════════════════════════════════
    // KATILIMCI KALDIRMA (Modal Aç)
    // ═══════════════════════════════════════════
    async handleRemoveButton(interaction: any) {
        const { ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş bulunamadı.`, flags: 64 });

        const modal = new ModalBuilder()
            .setCustomId(`giveaway_remove_modal_${giveawayId}`)
            .setTitle('Katılımcı Kaldır');

        const userIdInput = new TextInputBuilder()
            .setCustomId('userId')
            .setLabel('Kaldırılacak Kullanıcı ID')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Örn: 123456789012345678')
            .setRequired(true);

        const firstActionRow = new ActionRowBuilder().addComponents(userIdInput);
        modal.addComponents(firstActionRow);

        await interaction.showModal(modal);
    }

    // ═══════════════════════════════════════════
    // KATILIMCI KALDIRMA (Modal Gönder)
    // ═══════════════════════════════════════════
    async handleRemoveModal(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[3]);
        const userId = interaction.fields.getTextInputValue('userId').trim();
        const gw = giveawayDb.getGiveaway(giveawayId);
        
        if (!gw) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş bulunamadı.`, flags: 64 });

        const removed = giveawayDb.removeEntry(giveawayId, userId);
        if (removed) {
            this.updateGiveawayEmbed(giveawayId); // Katılımcı sayısı değiştiği için güncelle
            return interaction.reply({ content: `${EMOJIS.SUCCESS} <@${userId}> adlı kullanıcı çekilişten başarıyla çıkarıldı.`, flags: 64 });
        } else {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu ID'ye sahip bir kullanıcı çekilişte bulunamadı.`, flags: 64 });
        }
    }

    // ═══════════════════════════════════════════
    // EMBED — SS'teki Giveaway Boat formatı
    // ═══════════════════════════════════════════
    buildEmbed(gw: any) {
        const entryCount = giveawayDb.getEntryCount(gw.id);
        const endTimestamp = Math.floor(gw.end_time / 1000);

        // Bitiş zamanı için güzel format
        const endDate = new Date(gw.end_time);
        const now = new Date();
        let footerText = 'Bitiyor';

        // Yarın/bugün kontrolü
        const isToday = endDate.toDateString() === now.toDateString();
        const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
        const isTomorrow = endDate.toDateString() === tomorrow.toDateString();

        const timeStr = endDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        if (isToday) footerText = `Bitiyor • bugün saat ${timeStr}`;
        else if (isTomorrow) footerText = `Bitiyor • yarın saat ${timeStr}`;
        else footerText = `Bitiyor • ${endDate.toLocaleDateString('tr-TR')} saat ${timeStr}`;

        const embed = new EmbedBuilder()
            .setColor(gw.color || '#2B2D31')
            .setTitle(gw.prize)
            .setDescription([
                gw.description ? `${gw.description}\n` : '',
                `Katılmak için ${EMOJIS.PARTY} butonuna tıkla!`,
                `Kazananlar: **${gw.winner_count}**`,
                `Çekiliş Sahibi: <@${gw.host_id}>`,
                `Süre: <t:${endTimestamp}:R>`,
                gw.required_role_id ? `\nŞu role sahip olmalı: <@&${gw.required_role_id}>` : ''
            ].filter(Boolean).join('\n'))
            .setFooter({ text: footerText });

        if (gw.thumbnail_url) embed.setThumbnail(gw.thumbnail_url);
        if (gw.image_url) embed.setImage(gw.image_url);

        return embed;
    }

    buildButtons(gw: any) {
        const entryCount = giveawayDb.getEntryCount(gw.id);
        return [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`giveaway_enter_${gw.id}`).setLabel(`${entryCount}`).setStyle(ButtonStyle.Primary).setEmoji('🎉'),
            new ButtonBuilder().setCustomId(`giveaway_participants_${gw.id}`).setLabel('Katılımcılar').setStyle(ButtonStyle.Secondary).setEmoji('👤')
        )];
    }

    cleanup() {
        for (const [, t] of this.timers) clearTimeout(t);
        for (const [, i] of this.updateIntervals) clearInterval(i);
        this.timers.clear();
        this.updateIntervals.clear();
    }
}

export = GiveawayManager;
