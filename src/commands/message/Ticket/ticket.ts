import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import ticketDb = require('../../../handlers/ticketHandler');

export = {
    name: 'ticket',
    description: 'Ticket yönetim komutları',
    category: 'Kullanıcı',
    usage: `.ticket <ekle|çıkar|kapat|isim|öncelik|bilgi>`,
    async execute(message: any, args: any) {
        const sub = args[0]?.toLowerCase();

        if (!sub) {
            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🎫 Ticket Komutları')
                .setDescription([
                    `\`${message.prefix || '.'}ticket ekle @kullanıcı\` — Ticket'a kullanıcı ekle`,
                    `\`${message.prefix || '.'}ticket çıkar @kullanıcı\` — Ticket\'dan kullanıcı çıkar`,
                    `\`${message.prefix || '.'}ticket kapat [sebep]\` — Ticket\'ı kapat`,
                    `\`${message.prefix || '.'}ticket isim <yeni-isim>\` — Ticket kanal adını değiştir`,
                    `\`${message.prefix || '.'}ticket bilgi\` — Ticket bilgilerini göster`,
                    `\`${message.prefix || '.'}ticket liste\` — Açık ticket'ları listele *(yetkili)*`,
                ].join('\n'))
                .setTimestamp();
            return message.reply({ embeds: [embed] });
        }

        const ticket = ticketDb.getTicketByChannel(message.channel.id);

        // ═══ EKLE ═══
        if (sub === 'ekle' || sub === 'add') {
            if (!ticket) return message.reply(`${EMOJIS.ERROR} Bu kanal bir ticket kanalı değil.`);

            const target = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
            if (!target) return message.reply(`${EMOJIS.ERROR} Bir kullanıcı etiketleyin.`);

            try {
                await message.channel.permissionOverwrites.edit(target.id, {
                    ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true
                });
                ticketDb.addParticipant(ticket.id, target.id, message.author.id);
                message.reply({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`${EMOJIS.SUCCESS} ${target} ticket'a eklendi.`)] });
            } catch (e) {
                message.reply(`${EMOJIS.ERROR} Kullanıcı eklenirken hata oluştu.`);
            }
        }

        // ═══ ÇIKAR ═══
        else if (sub === 'çıkar' || sub === 'cikar' || sub === 'remove') {
            if (!ticket) return message.reply(`${EMOJIS.ERROR} Bu kanal bir ticket kanalı değil.`);

            const target = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
            if (!target) return message.reply(`${EMOJIS.ERROR} Bir kullanıcı etiketleyin.`);

            if (target.id === ticket.user_id) return message.reply('<:nc_error:1586389445400076321> Ticket sahibi çıkarılamaz.');

            try {
                await message.channel.permissionOverwrites.delete(target.id);
                ticketDb.removeParticipant(ticket.id, target.id);
                message.reply({ embeds: [new EmbedBuilder().setColor('#ED4245').setDescription(`${EMOJIS.SUCCESS} ${target} ticket'dan çıkarıldı.`)] });
            } catch (e) {
                message.reply(`${EMOJIS.ERROR} Kullanıcı çıkarılırken hata oluştu.`);
            }
        }

        // ═══ KAPAT ═══
        else if (sub === 'kapat' || sub === 'close') {
            if (!ticket) return message.reply(`${EMOJIS.ERROR} Bu kanal bir ticket kanalı değil.`);
            if (ticket.status !== 'open') return message.reply('<:nc_error:1586389445400076321> Bu ticket zaten kapalı.');

            const reason = args.slice(1).join(' ') || null;
            ticketDb.closeTicket(ticket.id, message.author.id, reason);

            try {
                await message.channel.permissionOverwrites.edit(ticket.user_id, { SendMessages: false });
            } catch (e) {}

            const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`ticket_reopen_${ticket.id}`).setLabel('Yeniden Aç').setStyle(ButtonStyle.Success).setEmoji('🔓'),
                new ButtonBuilder().setCustomId(`ticket_transcript_${ticket.id}`).setLabel('Transcript').setStyle(ButtonStyle.Primary).setEmoji('📋'),
                new ButtonBuilder().setCustomId(`ticket_delete_${ticket.id}`).setLabel('Sil').setStyle(ButtonStyle.Danger).setEmoji('🗑️')
            );

            const embed = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('🔒 Ticket Kapatıldı')
                .setDescription(`${message.author} tarafından kapatıldı.${reason ? `\n**Sebep:** ${reason}` : ''}`)
                .setTimestamp();

            message.channel.send({ embeds: [embed], components: [row] });

            const panel = ticketDb.getPanel(ticket.panel_id);
            if (panel?.log_channel_id) {
                const logCh = message.guild.channels.cache.get(panel.log_channel_id);
                if (logCh) {
                    logCh.send({ embeds: [new EmbedBuilder().setColor('#ED4245').setTitle('🎫 Ticket Kapatıldı')
                        .setDescription(`**Ticket:** #${String(ticket.ticket_number).padStart(4, '0')}\n**Kapatan:** ${message.author.tag}\n**Sebep:** ${reason || 'Belirtilmedi'}`).setTimestamp()] }).catch(() => {});
                }
            }
        }

        // ═══ İSİM DEĞİŞTİR ═══
        else if (sub === 'isim' || sub === 'rename') {
            if (!ticket) return message.reply(`${EMOJIS.ERROR} Bu kanal bir ticket kanalı değil.`);
            const newName = args.slice(1).join('-').toLowerCase().replace(/[^a-z0-9\-]/g, '');
            if (!newName) return message.reply(`${EMOJIS.ERROR} Yeni bir isim belirtin.`);
            try {
                await message.channel.setName(newName);
                message.reply({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`<:nc_success:1586389522743164950> Kanal adı **${newName}** olarak değiştirildi.`)] });
            } catch (e) {
                message.reply(`${EMOJIS.ERROR} İsim değiştirirken hata oluştu.`);
            }
        }



        // ═══ BİLGİ ═══
        else if (sub === 'bilgi' || sub === 'info') {
            if (!ticket) return message.reply(`${EMOJIS.ERROR} Bu kanal bir ticket kanalı değil.`);
            const category = ticket.category_id ? ticketDb.getCategory(ticket.category_id) : null;
            const participants = ticketDb.getParticipants(ticket.id);
            const emojis = { low: '<:nc_dot_green:1586389435451445310>', normal: '<:nc_dot_yellow:1586395818120970260>', high: '🟠', urgent: '<:nc_dot_red:1586389438551040093>' };

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle(`🎫 Ticket #${String(ticket.ticket_number).padStart(4, '0')}`)
                .addFields(
                    { name: `${EMOJIS.USER} Açan`, value: `<@${ticket.user_id}>`, inline: true },
                    { name: `${EMOJIS.FOLDER} Kategori`, value: category?.name || 'Genel', inline: true },
                    { name: '📋 Durum', value: ticket.status === 'open' ? '🟢 Açık' : '🔴 Kapalı', inline: true },
                    { name: '🔁 Yeniden Açılma', value: `${ticket.reopened_count}`, inline: true },
                    { name: `${EMOJIS.USERS} Katılımcılar`, value: participants.length > 0 ? participants.map((p: any) => `<@${p.user_id}>`).join(', ') : 'Yok', inline: false },
                    { name: `${EMOJIS.CALENDAR} Oluşturulma`, value: `<t:${Math.floor(new Date(ticket.created_at).getTime() / 1000)}:F>`, inline: false }
                )
                .setTimestamp();

            message.reply({ embeds: [embed] });
        }

        // ═══ LİSTE ═══
        else if (sub === 'liste' || sub === 'list') {
            if (!message.member.permissions.has(PermissionFlagsBits.ManageChannels)) {
                return message.reply(`${EMOJIS.ERROR} Bu komut için yetkiniz yok.`);
            }
            const openTickets = ticketDb.getAllOpenTickets(message.guild.id);
            if (openTickets.length === 0) return message.reply('<:nc_list:1586389478086541334> Açık ticket bulunamadı.');

            const list = openTickets.slice(0, 15).map((t: any) => {
                return `**#${String(t.ticket_number).padStart(4, '0')}** — <@${t.user_id}> — <#${t.channel_id}>`;
            }).join('\n');

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle(`📋 Açık Ticket'lar (${openTickets.length})`)
                .setDescription(list)
                .setTimestamp();

            message.reply({ embeds: [embed] });
        }

        else {
            message.reply(`${EMOJIS.ERROR} Bilinmeyen alt komut. \`.ticket\` yazarak kullanılabilir komutları görün.`);
        }
    }
};
