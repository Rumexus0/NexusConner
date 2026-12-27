import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import ticketDb = require('./ticketHandler');

export = {
    /**
     * Ana etkileşim yönlendiricisi — interactionCreate eventinden çağrılır
     */
    async handleInteraction(interaction: any) {
        const id = interaction.customId || '';

        // Select menu — kategori seçimi
        if (interaction.isStringSelectMenu() && id.startsWith('ticket_select_')) {
            return this.handleCategorySelect(interaction);
        }

        // Butonlar
        if (interaction.isButton()) {
            if (id.startsWith('ticket_create_')) return this.handleCreateButton(interaction);
            if (id.startsWith('ticket_close_')) return this.handleCloseButton(interaction);
            if (id.startsWith('ticket_confirm_close_')) return this.handleConfirmClose(interaction);
            if (id.startsWith('ticket_cancel_close_')) return this.handleCancelClose(interaction);
            if (id.startsWith('ticket_reopen_')) return this.handleReopen(interaction);
            if (id.startsWith('ticket_delete_')) return this.handleDelete(interaction);
            if (id.startsWith('ticket_transcript_')) return this.handleTranscript(interaction);
        }

        // Modal submit
        if (interaction.isModalSubmit()) {
            if (id.startsWith('ticket_create_modal_')) return this.handleCreateModalSubmit(interaction);
        }
    },

    // ═══════════════════════════════════════════
    // KATEGORİ SEÇİMİ (Select Menu)
    // ═══════════════════════════════════════════
    async handleCategorySelect(interaction: any) {
        const panelId = parseInt(interaction.customId.split('_')[2]);
        const categoryId = parseInt(interaction.values[0]);
        await this.showCreateModal(interaction, panelId, categoryId);
    },

    // ═══════════════════════════════════════════
    // TICKET OLUŞTUR BUTONU
    // ═══════════════════════════════════════════
    async handleCreateButton(interaction: any) {
        const parts = interaction.customId.split('_');
        const panelId = parseInt(parts[2]);
        const categoryId = parseInt(parts[3]) || 0;

        if (categoryId === 0) {
            // Kategorileri kontrol et — eğer birden fazlaysa menü göster
            const categories = ticketDb.getCategories(panelId);
            if (categories.length > 1) {
                const selectMenu = new StringSelectMenuBuilder()
                    .setCustomId(`ticket_select_${panelId}`)
                    .setPlaceholder('📂 Kategori seçin...')
                    .addOptions(categories.map((c: any) => ({
                        label: c.name,
                        description: (c.description || 'Destek talebi').substring(0, 100),
                        value: `${c.id}`,
                        emoji: c.emoji || `${EMOJIS.CHAT}`
                    })));

                return interaction.reply({
                    content: `${EMOJIS.FOLDER} Lütfen bir kategori seçin:`,
                    components: [new ActionRowBuilder<any>().addComponents(selectMenu)],
                    flags: 64
                });
            }
            // Tek kategori varsa onu kullan
            const firstCat = categories[0];
            return this.showCreateModal(interaction, panelId, firstCat?.id || null);
        }

        await this.showCreateModal(interaction, panelId, categoryId);
    },

    // ═══════════════════════════════════════════
    // TICKET OLUŞTURMA MODALI (FORMU)
    // ═══════════════════════════════════════════
    async showCreateModal(interaction: any, panelId: any, categoryId: any) {
        const panel = ticketDb.getPanel(panelId);
        if (!panel) return interaction.reply({ content: `${EMOJIS.ERROR} Panel bulunamadı.`, flags: 64 });

        // Kara liste kontrolü
        if (ticketDb.isBlacklisted(interaction.guild.id, interaction.user.id)) {
            return interaction.reply({ content: `${EMOJIS.BAN} Ticket kara listesinde olduğunuz için ticket açamazsınız.`, flags: 64 });
        }

        // Max ticket kontrolü
        const openTickets = ticketDb.getUserOpenTicketsByPanel(interaction.guild.id, interaction.user.id, panelId);
        if (openTickets.length >= panel.max_open_tickets) {
            return interaction.reply({
                content: `${EMOJIS.WARN} Bu panelde en fazla **${panel.max_open_tickets}** açık ticket'ınız olabilir. Mevcut ticket: <#${openTickets[0].channel_id}>`,
                flags: 64
            });
        }

        const modal = new ModalBuilder()
            .setCustomId(`ticket_create_modal_${panelId}_${categoryId || 0}`)
            .setTitle('Destek Talebi Oluştur');

        modal.addComponents(
            new ActionRowBuilder<any>().addComponents(
                new TextInputBuilder()
                    .setCustomId('reason')
                    .setLabel('Ticket açma sebebiniz nedir?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Lütfen sorununuzu veya talebinizi detaylı bir şekilde açıklayın.')
                    .setRequired(true)
                    .setMinLength(10)
                    .setMaxLength(1000)
            )
        );

        await interaction.showModal(modal);
    },

    async handleCreateModalSubmit(interaction: any) {
        const parts = interaction.customId.split('_');
        const panelId = parseInt(parts[3]);
        const categoryId = parseInt(parts[4]) === 0 ? null : parseInt(parts[4]);
        const reason = interaction.fields.getTextInputValue('reason');

        await this.openTicket(interaction, panelId, categoryId, reason);
    },

    // ═══════════════════════════════════════════
    // TICKET AÇ — Ana fonksiyon
    // ═══════════════════════════════════════════
    async openTicket(interaction: any, panelId: any, categoryId: any, reason: any) {
        await interaction.deferReply({ flags: 64 });

        const panel = ticketDb.getPanel(panelId);
        if (!panel) return interaction.editReply({ content: `${EMOJIS.ERROR} Panel bulunamadı.` });

        // Kontroller artık showCreateModal içinde yapılıyor, burada doğrudan açıyoruz.

        const category = categoryId ? ticketDb.getCategory(categoryId) : null;
        const ticketNumber = ticketDb.getNextTicketNumber(interaction.guild.id);

        // Kanal adı
        const scheme = (category?.naming_scheme || panel.naming_scheme || 'ticket-{number}')
            .replace('{number}', String(ticketNumber).padStart(4, '0'))
            .replace('{user}', interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, ''));

        // Yetkili rolü
        const staffRoleId = category?.staff_role_id || panel.staff_role_id;

        // Kanal izinleri
        const permissionOverwrites = [
            { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ReadMessageHistory] },
            { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
        ];

        if (staffRoleId) {
            permissionOverwrites.push({
                id: staffRoleId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages]
            });
        }

        try {
            // Kanal oluştur
            const ticketChannel = await interaction.guild.channels.create({
                name: scheme,
                type: ChannelType.GuildText,
                parent: category?.category_channel_id || panel.category_id || null,
                permissionOverwrites
            });

            // Veritabanına kaydet
            const ticketId = ticketDb.createTicket(
                interaction.guild.id, ticketChannel.id, interaction.user.id,
                panelId, categoryId, ticketNumber
            );

            // Karşılama mesajı
            const welcomeMsg = (category?.welcome_message || panel.welcome_message || 'Merhaba {user}! Destek talebiniz oluşturuldu.')
                .replace('{user}', `<@${interaction.user.id}>`);

            const ticketEmbed = new EmbedBuilder()
                .setColor(panel.panel_color || '#5865F2')
                .setTitle(`🎫 Ticket #${String(ticketNumber).padStart(4, '0')}`)
                .setDescription(welcomeMsg)
                .addFields(
                    { name: `${EMOJIS.USER} Açan`, value: `<@${interaction.user.id}>`, inline: true },
                    { name: `${EMOJIS.FOLDER} Kategori`, value: category?.name || 'Genel', inline: true },
                    { name: `${EMOJIS.EDIT} Sebep`, value: reason, inline: false }
                )
                .setFooter({ text: `Ticket ID: ${ticketId}` })
                .setTimestamp();

            // Butonlar
            const buttons = new ActionRowBuilder<any>().addComponents(
                new ButtonBuilder().setCustomId(`ticket_close_${ticketId}`).setLabel('Kapat').setStyle(ButtonStyle.Danger).setEmoji('🔒')
            );

            const mentionText = staffRoleId ? `<@${interaction.user.id}> | <@&${staffRoleId}>` : `<@${interaction.user.id}>`;
            await ticketChannel.send({ content: mentionText, embeds: [ticketEmbed], components: [buttons] });

            await interaction.editReply({ content: `${EMOJIS.SUCCESS} Ticket'ınız oluşturuldu: ${ticketChannel}` });

            // Log
            this.sendLog(interaction.guild, panel, 'Ticket Açıldı', `**Ticket:** ${ticketChannel}\n**Kullanıcı:** ${interaction.user.tag}\n**Kategori:** ${category?.name || 'Genel'}`, '#57F287');

        } catch (error) {
            console.error('Ticket oluşturma hatası:', error);
            await interaction.editReply({ content: `${EMOJIS.ERROR} Ticket oluşturulurken bir hata oluştu.` });
        }
    },

    // ═══════════════════════════════════════════
    // TICKET KAPAT
    // ═══════════════════════════════════════════
    async handleCloseButton(interaction: any) {
        const ticketId = parseInt(interaction.customId.split('_')[2]);
        const ticket = ticketDb.getTicket(ticketId);
        if (!ticket || ticket.status !== 'open') {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu ticket zaten kapalı veya bulunamadı.`, flags: 64 });
        }

        const panel = ticketDb.getPanel(ticket.panel_id);

        // Onay iste
        if (panel?.close_confirmation) {
            const confirmRow = new ActionRowBuilder<any>().addComponents(
                new ButtonBuilder().setCustomId(`ticket_confirm_close_${ticketId}`).setLabel('Evet, Kapat').setStyle(ButtonStyle.Danger).setEmoji('✅'),
                new ButtonBuilder().setCustomId(`ticket_cancel_close_${ticketId}`).setLabel('İptal').setStyle(ButtonStyle.Secondary).setEmoji('❌')
            );

            return interaction.reply({
                embeds: [new EmbedBuilder().setColor('#FEE75C').setDescription(`${EMOJIS.WARN} Bu ticket'ı kapatmak istediğinize emin misiniz?`)],
                components: [confirmRow]
            });
        }

        await this.performClose(interaction, ticketId);
    },

    async handleConfirmClose(interaction: any) {
        const ticketId = parseInt(interaction.customId.split('_')[3]);
        await this.performClose(interaction, ticketId);
    },

    async handleCancelClose(interaction: any) {
        await interaction.update({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`${EMOJIS.SUCCESS} Kapatma işlemi iptal edildi.`)], components: [] });
    },

    async performClose(interaction: any, ticketId: any) {
        const ticket = ticketDb.getTicket(ticketId);
        if (!ticket || ticket.status !== 'open') {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu ticket zaten kapalı.`, flags: 64 });
        }

        ticketDb.closeTicket(ticketId, interaction.user.id);
        const panel = ticketDb.getPanel(ticket.panel_id);

        // Kanal izinlerini güncelle — herkes için gönderme kapat
        const channel = interaction.guild.channels.cache.get(ticket.channel_id);
        if (channel) {
            try {
                await channel.permissionOverwrites.edit(ticket.user_id, { SendMessages: false });
            } catch (e) {}
        }

        const closedEmbed = new EmbedBuilder()
            .setColor('#ED4245')
            .setTitle('🔒 Ticket Kapatıldı')
            .setDescription(`Bu ticket ${interaction.user} tarafından kapatıldı.`)
            .setTimestamp();

        const postCloseRow = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder().setCustomId(`ticket_reopen_${ticketId}`).setLabel('Yeniden Aç').setStyle(ButtonStyle.Success).setEmoji('🔓'),
            new ButtonBuilder().setCustomId(`ticket_transcript_${ticketId}`).setLabel('Transcript').setStyle(ButtonStyle.Primary).setEmoji('📋'),
            new ButtonBuilder().setCustomId(`ticket_delete_${ticketId}`).setLabel('Sil').setStyle(ButtonStyle.Danger).setEmoji('🗑️')
        );

        try {
            if (interaction.replied || interaction.deferred) {
                await interaction.editReply({ embeds: [closedEmbed], components: [postCloseRow] });
            } else {
                await interaction.update({ embeds: [closedEmbed], components: [postCloseRow] });
            }
        } catch {
            await channel?.send({ embeds: [closedEmbed], components: [postCloseRow] }).catch(() => {});
        }

        // Log
        this.sendLog(interaction.guild, panel, 'Ticket Kapatıldı', `**Ticket:** #${String(ticket.ticket_number).padStart(4, '0')}\n**Kapatan:** ${interaction.user.tag}\n**Açan:** <@${ticket.user_id}>`, '#ED4245');
    },

    // ═══════════════════════════════════════════
    // YENİDEN AÇ (REOPEN)
    // ═══════════════════════════════════════════
    async handleReopen(interaction: any) {
        const ticketId = parseInt(interaction.customId.split('_')[2]);
        const ticket = ticketDb.getTicket(ticketId);
        if (!ticket) return interaction.reply({ content: `${EMOJIS.ERROR} Ticket bulunamadı.`, flags: 64 });

        ticketDb.reopenTicket(ticketId);

        const channel = interaction.guild.channels.cache.get(ticket.channel_id);
        if (channel) {
            try {
                await channel.permissionOverwrites.edit(ticket.user_id, { SendMessages: true });
            } catch (e) {}
        }

        const buttons = new ActionRowBuilder<any>().addComponents(
            new ButtonBuilder().setCustomId(`ticket_close_${ticketId}`).setLabel('Kapat').setStyle(ButtonStyle.Danger).setEmoji('🔒')
        );

        const embed = new EmbedBuilder()
            .setColor('#57F287')
            .setTitle('🔓 Ticket Yeniden Açıldı')
            .setDescription(`Bu ticket ${interaction.user} tarafından yeniden açıldı.`)
            .setTimestamp();

        await interaction.update({ embeds: [embed], components: [buttons] });
    },

    // ═══════════════════════════════════════════
    // SİL (DELETE)
    // ═══════════════════════════════════════════
    async handleDelete(interaction: any) {
        const ticketId = parseInt(interaction.customId.split('_')[2]);
        const ticket = ticketDb.getTicket(ticketId);
        if (!ticket) return interaction.reply({ content: `${EMOJIS.ERROR} Ticket bulunamadı.`, flags: 64 });

        // Yetkili kontrolü
        const panel = ticketDb.getPanel(ticket.panel_id);
        const staffRoleId = panel?.staff_role_id;
        const isStaff = interaction.member.permissions.has(PermissionFlagsBits.ManageChannels) ||
            (staffRoleId && interaction.member.roles.cache.has(staffRoleId));

        if (!isStaff) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu işlem için yetkiniz yok.`, flags: 64 });
        }

        await interaction.reply({ embeds: [new EmbedBuilder().setColor('#ED4245').setDescription(`${EMOJIS.TRASH} Ticket 5 saniye içinde silinecek...`)] });

        this.sendLog(interaction.guild, panel, 'Ticket Silindi', `**Ticket:** #${String(ticket.ticket_number).padStart(4, '0')}\n**Silen:** ${interaction.user.tag}\n**Açan:** <@${ticket.user_id}>`, '#95A5A6');

        setTimeout(async () => {
            const channel = interaction.guild.channels.cache.get(ticket.channel_id);
            if (channel) await channel.delete().catch(() => {});
            ticketDb.deleteTicketRecord(ticketId);
        }, 5000);
    },

    // ═══════════════════════════════════════════
    // TRANSCRIPT
    // ═══════════════════════════════════════════
    async handleTranscript(interaction: any) {
        await interaction.deferReply({ flags: 64 });

        const ticketId = parseInt(interaction.customId.split('_')[2]);
        const ticket = ticketDb.getTicket(ticketId);
        if (!ticket) return interaction.editReply({ content: `${EMOJIS.ERROR} Ticket bulunamadı.` });

        const channel = interaction.guild.channels.cache.get(ticket.channel_id);
        if (!channel) return interaction.editReply({ content: `${EMOJIS.ERROR} Kanal bulunamadı.` });

        try {
            // Mesajları çek
            const messages = [];
            let lastId;
            while (true) {
                const fetched: any = await channel.messages.fetch({ limit: 100, before: lastId });
                if (fetched.size === 0) break;
                messages.push(...fetched.values());
                lastId = fetched.last().id;
                if (fetched.size < 100) break;
            }
            messages.reverse();

            // HTML transcript oluştur
            const html = this.generateTranscriptHTML(messages, ticket, interaction.guild);

            const buffer = Buffer.from(html, 'utf-8');
            const { AttachmentBuilder } = require('discord.js');
            const attachment = new AttachmentBuilder(buffer, { name: `transcript-${String(ticket.ticket_number).padStart(4, '0')}.html` });

            // Transcript kanalına gönder
            const panel = ticketDb.getPanel(ticket.panel_id);
            if (panel?.transcript_channel_id) {
                const tChannel = interaction.guild.channels.cache.get(panel.transcript_channel_id);
                if (tChannel) {
                    const tEmbed = new EmbedBuilder()
                        .setColor('#5865F2')
                        .setTitle(`📋 Transcript — Ticket #${String(ticket.ticket_number).padStart(4, '0')}`)
                        .addFields(
                            { name: 'Açan', value: `<@${ticket.user_id}>`, inline: true },
                            { name: 'Kapatan', value: ticket.closed_by ? `<@${ticket.closed_by}>` : 'Bilinmiyor', inline: true },
                            { name: 'Mesaj Sayısı', value: `${messages.length}`, inline: true }
                        )
                        .setTimestamp();
                    await tChannel.send({ embeds: [tEmbed], files: [attachment] }).catch(() => {});
                }
            }

            await interaction.editReply({ content: `${EMOJIS.SUCCESS} Transcript oluşturuldu!`, files: [attachment] });

        } catch (error) {
            console.error('Transcript hatası:', error);
            await interaction.editReply({ content: `${EMOJIS.ERROR} Transcript oluşturulurken hata oluştu.` });
        }
    },

    generateTranscriptHTML(messages: any, ticket: any, guild: any) {
        const rows = messages.map((m: any) => {
            const time = new Date(m.createdTimestamp).toLocaleString('tr-TR');
            const attachments = m.attachments.size > 0
                ? m.attachments.map((a: any) => `<a href="${a.url}">${a.name}</a>`).join(', ')
                : '';
            const content = (m.content || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            return `<div class="msg"><span class="time">[${time}]</span> <span class="user" style="color:${m.member?.displayHexColor || '#fff'}">${m.author?.tag || 'Bilinmiyor'}</span>: <span class="content">${content}</span>${attachments ? ` <span class="attach">${attachments}</span>` : ''}</div>`;
        }).join('\n');

        return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Transcript #${ticket.ticket_number}</title>
<style>body{background:#36393f;color:#dcddde;font-family:'Segoe UI',sans-serif;padding:20px;margin:0}
.header{background:#2f3136;padding:20px;border-radius:8px;margin-bottom:20px}
.header h1{color:#fff;margin:0 0 5px}
.header p{color:#72767d;margin:2px 0}
.msg{padding:4px 8px;border-radius:4px;margin:2px 0;line-height:1.5}
.msg:hover{background:#32353b}
.time{color:#72767d;font-size:12px}
.user{font-weight:700}
.content{color:#dcddde}
.attach{color:#00b0f4;font-size:12px}
</style></head><body>
<div class="header"><h1><:nc_ticket:1586389528912863255> Ticket #${String(ticket.ticket_number).padStart(4, '0')}</h1>
<p>Sunucu: ${guild.name}</p><p>Açan: ${ticket.user_id}</p>
<p>Toplam Mesaj: ${messages.length}</p></div>${rows}</body></html>`;
    },

    // ═══════════════════════════════════════════
    // LOG GÖNDER
    // ═══════════════════════════════════════════
    sendLog(guild: any, panel: any, title: any, description: any, color: any) {
        if (!panel?.log_channel_id) return;
        const logChannel = guild.channels.cache.get(panel.log_channel_id);
        if (!logChannel) return;

        const embed = new EmbedBuilder()
            .setColor(color || '#5865F2')
            .setTitle(`🎫 ${title}`)
            .setDescription(description)
            .setTimestamp();

        logChannel.send({ embeds: [embed] }).catch(() => {});
    }
};
