import { Events, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../utils/emojis');

export = {
    name: Events.InteractionCreate,
    async execute(interaction: any) {
        // ═══ BAKIM MODU KONTROLÜ ═══
        try {
            const db = require('../handlers/databaseHandler');
            const maintenanceRow = db.db.prepare('SELECT * FROM maintenance_mode WHERE id = 1 AND enabled = 1').get();
            if (maintenanceRow) {
                const maintenanceEmbed = new EmbedBuilder()
                    .setColor(0xFF6B35)
                    .setTitle('🛠️ Bakım Modu')
                    .setDescription(`Bot ve Dashboard şu anda bakım modundadır.\n\n**Sebep:** ${maintenanceRow.reason}`)
                    .setFooter({ text: 'Lütfen daha sonra tekrar deneyin.' })
                    .setTimestamp();

                if (interaction.replied || interaction.deferred) {
                    return await interaction.followUp({ embeds: [maintenanceEmbed], flags: 64 }).catch(() => {});
                } else {
                    return await interaction.reply({ embeds: [maintenanceEmbed], flags: 64 }).catch(() => {});
                }
            }
        } catch (e: any) {
            // maintenance_mode tablosu yoksa veya hata oluşursa yoksay
        }

        const customId = interaction.customId || '';

        // ═══ PANEL ETKİLEŞİMLERİ ═══
        if (customId.startsWith('panel_') || customId.startsWith('settings_') || 
            customId.startsWith('log_panel_') || customId.startsWith('sys_') ||
            customId.startsWith('modal_prefix_') || customId.startsWith('modal_member_goal_') ||
            customId.startsWith('modal_banned_cmds_') || customId.startsWith('sp_')) {
            try {
                const panelHandler = require('../handlers/panelHandler');
                return await panelHandler.handleInteraction(interaction);
            } catch (error: any) {
                console.error('❌ Panel etkileşim hatası:', error);
                const reply = { content: `${EMOJIS.ERROR} Panel işlemi sırasında bir hata oluştu.`, flags: 64 };
                if (interaction.replied || interaction.deferred) return interaction.followUp(reply).catch(() => {});
                return interaction.reply(reply).catch(() => {});
            }
        }

        // ═══ ROLLER PANEL ETKİLEŞİMLERİ ═══
        if (customId.startsWith('rp_')) {
            try {
                const rolePanel = require('../utils/rolePanel');
                return await rolePanel.handleInteraction(interaction);
            } catch (error: any) {
                console.error('❌ Roller panel etkileşim hatası:', error);
                const reply = { content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu.`, flags: 64 };
                if (interaction.replied || interaction.deferred) return interaction.followUp(reply).catch(() => {});
                return interaction.reply(reply).catch(() => {});
            }
        }

        // ═══ GIVEAWAY ETKİLEŞİMLERİ ═══
        if (interaction.isButton() && customId.startsWith('giveaway_enter_')) {
            try {
                if (!interaction.client.giveawayManager) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.giveawayManager.handleEntry(interaction);
            } catch (error: any) { console.error('Giveaway hata:', error); }
        }
        if (interaction.isButton() && customId.startsWith('giveaway_participants_')) {
            try {
                if (!interaction.client.giveawayManager) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.giveawayManager.handleParticipants(interaction);
            } catch (error: any) { console.error('Giveaway hata:', error); }
        }
        if (interaction.isButton() && customId.startsWith('giveaway_leave_')) {
            try {
                if (!interaction.client.giveawayManager) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.giveawayManager.handleLeaveButton(interaction);
            } catch (error: any) { console.error('Giveaway hata:', error); }
        }
        if (interaction.isButton() && customId.startsWith('giveaway_remove_')) {
            try {
                if (!interaction.client.giveawayManager) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.giveawayManager.handleRemoveButton(interaction);
            } catch (error: any) { console.error('Giveaway hata:', error); }
        }
        if (interaction.isModalSubmit() && customId.startsWith('giveaway_remove_modal_')) {
            try {
                if (!interaction.client.giveawayManager) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.giveawayManager.handleRemoveModal(interaction);
            } catch (error: any) { console.error('Giveaway hata:', error); }
        }

        // ═══ HUNGER GAMES ETKİLEŞİMLERİ ═══
        if (interaction.isButton() && customId.startsWith('hg_join_')) {
            try {
                if (!interaction.client.hungerGamesManager) return interaction.reply({ content: `${EMOJIS.ERROR} Hunger Games sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.hungerGamesManager.handleJoin(interaction);
            } catch (error: any) { console.error('Hunger Games hata:', error); }
        }
        if (interaction.isButton() && customId.startsWith('hg_leave_')) {
            try {
                if (!interaction.client.hungerGamesManager) return interaction.reply({ content: `${EMOJIS.ERROR} Hunger Games sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.hungerGamesManager.handleLeave(interaction);
            } catch (error: any) { console.error('Hunger Games hata:', error); }
        }
        if (interaction.isButton() && customId.startsWith('hg_players_')) {
            try {
                if (!interaction.client.hungerGamesManager) return interaction.reply({ content: `${EMOJIS.ERROR} Hunger Games sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.hungerGamesManager.handlePlayers(interaction);
            } catch (error: any) { console.error('Hunger Games hata:', error); }
        }
        if (interaction.isButton() && customId.startsWith('hg_start_')) {
            try {
                if (!interaction.client.hungerGamesManager) return interaction.reply({ content: `${EMOJIS.ERROR} Hunger Games sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.hungerGamesManager.handleStartGame(interaction);
            } catch (error: any) { console.error('Hunger Games hata:', error); }
        }
        if (interaction.isButton() && customId.startsWith('hg_cancel_')) {
            try {
                if (!interaction.client.hungerGamesManager) return interaction.reply({ content: `${EMOJIS.ERROR} Hunger Games sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.hungerGamesManager.handleCancelButton(interaction);
            } catch (error: any) { console.error('Hunger Games hata:', error); }
        }
        if (interaction.isStringSelectMenu() && customId.startsWith('hg_action_')) {
            try {
                if (!interaction.client.hungerGamesManager) return interaction.reply({ content: `${EMOJIS.ERROR} Hunger Games sistemi henüz hazır değil.`, flags: 64 });
                return await interaction.client.hungerGamesManager.handleActionChoice(interaction);
            } catch (error: any) { console.error('Hunger Games action hata:', error); }
        }

        // ═══ TICKET ETKİLEŞİMLERİ ═══
        // Buton, select menu ve modal etkileşimlerini ticket handler'a yönlendir
        if (customId.startsWith('ticket_') || (interaction.isStringSelectMenu() && customId.startsWith('ticket_'))) {
            try {
                const ticketInteractions = require('../handlers/ticketInteractions');
                return await ticketInteractions.handleInteraction(interaction);
            } catch (error: any) {
                console.error('❌ Ticket etkileşim hatası:', error);
                const reply = { content: `${EMOJIS.ERROR} Ticket işlemi sırasında bir hata oluştu.`, flags: 64 };
                if (interaction.replied || interaction.deferred) {
                    return interaction.followUp(reply).catch(() => {});
                }
                return interaction.reply(reply).catch(() => {});
            }
        }

        // ═══ MUTE ETKİLEŞİMLERİ ═══
        if (customId.startsWith('mute_duration_') || customId.startsWith('unmute_') || customId.startsWith('mute_history_') || customId.startsWith('modal_mute_duration_')) {
            try {
                const muteInteractions = require('../handlers/muteInteractions');
                return await muteInteractions.handleInteraction(interaction);
            } catch (error: any) {
                console.error('❌ Mute etkileşim hatası:', error);
                const reply = { content: `${EMOJIS.ERROR} Mute işlemi sırasında bir hata oluştu.`, flags: 64 };
                if (interaction.replied || interaction.deferred) {
                    return interaction.followUp(reply).catch(() => {});
                }
                return interaction.reply(reply).catch(() => {});
            }
        }

        // ═══ JAIL ETKİLEŞİMLERİ ═══
        if (customId.startsWith('jail_duration_') || customId.startsWith('unjail_') || customId.startsWith('jail_history_') || customId.startsWith('modal_jail_duration_')) {
            try {
                const jailInteractions = require('../handlers/jailInteractions');
                return await jailInteractions.handleInteraction(interaction);
            } catch (error: any) {
                console.error('❌ Jail etkileşim hatası:', error);
                const reply = { content: `${EMOJIS.ERROR} Jail işlemi sırasında bir hata oluştu.`, flags: 64 };
                if (interaction.replied || interaction.deferred) {
                    return interaction.followUp(reply).catch(() => {});
                }
                return interaction.reply(reply).catch(() => {});
            }
        }


        // ═══ ÖZEL ODA ETKİLEŞİMLERİ ═══
        if (customId.startsWith('ozeloda_')) {
            try {
                if (!interaction.client.ozelOdaHandler) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} Özel oda sistemi henüz hazır değil.`, flags: 64 });
                }

                // Modal submit
                if (interaction.isModalSubmit()) {
                    return await interaction.client.ozelOdaHandler.handleModalSubmit(interaction);
                }

                // Buton veya select menu
                return await interaction.client.ozelOdaHandler.handleInteraction(interaction);
            } catch (error: any) {
                console.error('Özel oda etkileşim hatası:', error);
                const reply = { content: `${EMOJIS.ERROR} Özel oda işlemi sırasında bir hata oluştu.`, flags: 64 };
                if (interaction.replied || interaction.deferred) {
                    return interaction.followUp(reply).catch(() => {});
                }
                return interaction.reply(reply).catch(() => {});
            }
        }


        // ═══ KOMUT AYAR SİSTEMİ ETKİLEŞİMLERİ ═══
        if (customId.startsWith('cmdset_')) {
            try {
                if (interaction.isStringSelectMenu() && customId.startsWith('cmdset_panel_select_')) {
                    const userId = customId.split('_').pop();
                    if (interaction.user.id !== userId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu menüyü sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    
                    const commandName = interaction.values[0];
                    const db = require('../handlers/databaseHandler');
                    const setting = db.getCommandSetting(interaction.guild.id, commandName) || {
                        command_name: commandName, enabled: 1, allowed_roles: [], denied_roles: [], allowed_channels: [], denied_channels: [], cooldown_ms: null
                    };

                    const status = setting.enabled ? '<:nc_success:1586389522743164950> Aktif' : '<:nc_error:1586389445400076321> Pasif';
                    const embed = new EmbedBuilder()
                        .setColor(setting.enabled ? 0x2ECC71 : 0xE74C3C)
                        .setTitle(`⚙️ Komut Ayarı: \`${commandName}\``)
                        .setDescription(`Aşağıdaki butonları kullanarak **${commandName}** komutunu yapılandırabilirsiniz.`)
                        .addFields(
                            { name: 'Durum', value: status, inline: true },
                            { name: `${EMOJIS.CLOCK} Cooldown`, value: setting.cooldown_ms ? `${setting.cooldown_ms / 1000}s` : 'Yok', inline: true },
                            { name: '\u200B', value: '\u200B', inline: true },
                            { name: `${EMOJIS.USERS} İzinli Roller`, value: setting.allowed_roles.length > 0 ? setting.allowed_roles.map((id: any) => `<@&${id}>`).join(' ') : 'Yok', inline: true },
                            { name: `${EMOJIS.BAN} Yasaklı Roller`, value: setting.denied_roles.length > 0 ? setting.denied_roles.map((id: any) => `<@&${id}>`).join(' ') : 'Yok', inline: true },
                            { name: '\u200B', value: '\u200B', inline: true },
                            { name: `${EMOJIS.EDIT} İzinli Kanallar`, value: setting.allowed_channels.length > 0 ? setting.allowed_channels.map((id: any) => `<#${id}>`).join(' ') : 'Yok', inline: true },
                            { name: `${EMOJIS.MUTE} Yasaklı Kanallar`, value: setting.denied_channels.length > 0 ? setting.denied_channels.map((id: any) => `<#${id}>`).join(' ') : 'Yok', inline: true }
                        )
                        .setTimestamp();

                    const row1 = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`cmdset_toggle_${commandName}_${userId}`).setLabel(setting.enabled ? 'Devre Dışı Bırak' : 'Aktif Et').setStyle(setting.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
                        new ButtonBuilder().setCustomId(`cmdset_reset_${commandName}_${userId}`).setLabel('Sıfırla').setStyle(ButtonStyle.Secondary)
                    );

                    return interaction.update({ embeds: [embed], components: [row1] });
                }

                if (interaction.isButton()) {
                    const [, action, commandName, userId] = customId.split('_');
                    if (interaction.user.id !== userId && action !== 'list') return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    
                    const db = require('../handlers/databaseHandler');

                    if (action === 'toggle') {
                        const setting = db.getCommandSetting(interaction.guild.id, commandName) || { enabled: 1 };
                        db.upsertCommandSetting(interaction.guild.id, commandName, { enabled: !setting.enabled, updated_by: interaction.user.id });
                        return interaction.reply({ content: `${EMOJIS.SUCCESS} \`${commandName}\` komutu ${!setting.enabled ? 'aktif edildi' : 'devre dışı bırakıldı'}. Paneli güncellemek için yeniden komut seçebilirsiniz.`, flags: 64 });
                    }

                    if (action === 'reset') {
                        db.resetCommandSetting(interaction.guild.id, commandName);
                        return interaction.reply({ content: `${EMOJIS.SUCCESS} \`${commandName}\` komutunun tüm ayarları sıfırlandı.`, flags: 64 });
                    }
                    
                    if (action === 'list') {
                        // Sayfalama (cmdset_list_next_0_userId)
                        const [, , , dir, pageStr, opId] = customId.split('_');
                        if (interaction.user.id !== opId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                        
                        let page = parseInt(pageStr);
                        if (dir === 'next') page++;
                        else page--;

                        const settings = db.getAllCommandSettings(interaction.guild.id);
                        const perPage = 8;
                        const pages = Math.ceil(settings.length / perPage);
                        
                        const komutAyar = require('../commands/slash/Sistemler/komut-ayarla.js');
                        // Hack: We need a way to reuse the embed builder without exporting it explicitly or we can just rebuild it. 
                        // I will rebuild it manually here for simplicity, or since we exported it in our previous file implicitly? No we didn't export buildSettingsListEmbed. 
                        // Let's just inline a simple logic here since it's short.
                        const start = page * perPage;
                        const pageSettings = settings.slice(start, start + perPage);
                        
                        const embed = new EmbedBuilder()
                            .setColor(0x3498DB)
                            .setTitle('📋 Komut Ayarları Listesi')
                            .setFooter({ text: `${interaction.guild.name} • Sayfa ${page + 1}/${pages} • Toplam ${settings.length} ayar` })
                            .setTimestamp();

                        const lines = pageSettings.map((s: any) => {
                            const status = s.enabled ? '<:nc_success:1586389522743164950>' : '<:nc_error:1586389445400076321>';
                            const parts = [`${status} **\`${s.command_name}\`**`];
                            if (s.allowed_roles.length) parts.push(`${EMOJIS.USERS} İzinli: ${s.allowed_roles.length} rol`);
                            if (s.denied_roles.length) parts.push(`${EMOJIS.BAN} Yasaklı: ${s.denied_roles.length} rol`);
                            if (s.allowed_channels.length) parts.push(`${EMOJIS.EDIT} İzinli: ${s.allowed_channels.length} kanal`);
                            if (s.denied_channels.length) parts.push(`${EMOJIS.MUTE} Yasaklı: ${s.denied_channels.length} kanal`);
                            if (s.cooldown_ms) parts.push(`${EMOJIS.CLOCK} Cooldown: ${s.cooldown_ms / 1000}s`);
                            return parts.join(' | ');
                        });
                        embed.setDescription(lines.join('\n') || 'Ayar bulunamadı.');

                        const components = [new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId(`cmdset_list_prev_${page}_${opId}`).setLabel('◀ Önceki').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                            new ButtonBuilder().setCustomId(`cmdset_list_next_${page}_${opId}`).setLabel('Sonraki ▶').setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1)
                        )];
                        return interaction.update({ embeds: [embed], components });
                    }
                }
            } catch (error: any) {
                console.error('Komut ayar etkileşim hatası:', error);
            }
        }

        // ═══ AKTİVİTE LİDERLİK TABLOSU ETKİLEŞİMLERİ ═══
        if (customId.startsWith('voice_top_') || customId.startsWith('msg_top_')) {
            try {
                const type = customId.startsWith('voice_top_') ? 'voice' : 'msg';
                const prefix = type === 'voice' ? 'voice_top_' : 'msg_top_';
                const handler = type === 'voice' ? require('../commands/slash/Istatistik/ses-top.js') : require('../commands/slash/Istatistik/mesaj-top.js');
                const { TIME_RANGES, formatNumber, formatDuration } = require('../utils/timeRangeHelper');
                const db = require('../handlers/databaseHandler');

                // ── Select Menu (Zaman Filtresi) ──
                if (interaction.isStringSelectMenu() && customId.startsWith(`${prefix}range_`)) {
                    const userId = customId.split('_').pop();
                    if (interaction.user.id !== userId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu menüyü sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    
                    await interaction.deferUpdate();
                    const rangeKey = interaction.values[0];
                    const days = TIME_RANGES[rangeKey].days;
                    
                    const result = await handler.buildLeaderboard(interaction, interaction.guild.id, days, 0, rangeKey);
                    return interaction.editReply(result);
                }

                // ── Butonlar ──
                if (interaction.isButton()) {
                    const parts = customId.split('_'); // [type, 'top', action, page, rangeKey, userId]
                    const action = parts[2];
                    const currentPage = parseInt(parts[3]);
                    const rangeKey = parts[4];
                    const userId = parts[5];

                    // "page" butonu devre dışı gösterge — hiçbir şey yapma
                    if (action === 'page') return;

                    // "self" butonu — herkese açık (userId kontrolü yok)
                    if (action === 'self') {
                        const days = TIME_RANGES[rangeKey]?.days ?? 7;
                        const guildId = interaction.guild.id;

                        if (type === 'msg') {
                            const activity = db.getMessageActivity(guildId, interaction.user.id, days);
                            const rank = db.getMessageRank(guildId, interaction.user.id, days);
                            const { formatNumberTR } = require('../utils/canvasRenderer');

                            const embed = new EmbedBuilder()
                                .setColor(0x5865F2)
                                .setAuthor({ name: `${interaction.user.displayName} — Mesaj İstatistikleri`, iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
                                .setDescription([
                                    `${EMOJIS.CHAT} **Mesaj Sayın:** ${formatNumberTR(activity.total_count)}`,
                                    `${EMOJIS.TROPHY} **Sıran:** ${formatNumberTR(rank.rank)}/${formatNumberTR(rank.total)}`,
                                    `${EMOJIS.CALENDAR} **Zaman Aralığı:** ${TIME_RANGES[rangeKey]?.label || '7 Gün'}`
                                ].join('\n'))
                                .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 128 }))
                                .setTimestamp();
                            return interaction.reply({ embeds: [embed], flags: 64 });
                        } else {
                            const activity = db.getVoiceActivity(guildId, interaction.user.id, days);
                            const rank = db.getVoiceRank(guildId, interaction.user.id, days);
                            const { formatNumberTR } = require('../utils/canvasRenderer');

                            const embed = new EmbedBuilder()
                                .setColor(0x9B59B6)
                                .setAuthor({ name: `${interaction.user.displayName} — Ses İstatistikleri`, iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
                                .setDescription([
                                    `<:nc_mic:1586395797212233808> **Ses Süren:** ${formatDuration(activity.total_seconds)}`,
                                    `${EMOJIS.TROPHY} **Sıran:** ${formatNumberTR(rank.rank)}/${formatNumberTR(rank.total)}`,
                                    `${EMOJIS.CALENDAR} **Zaman Aralığı:** ${TIME_RANGES[rangeKey]?.label || '7 Gün'}`
                                ].join('\n'))
                                .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 128 }))
                                .setTimestamp();
                            return interaction.reply({ embeds: [embed], flags: 64 });
                        }
                    }

                    // "reset" butonu — sadece yönetici
                    if (action === 'reset') {
                        if (!interaction.member.permissions.has('Administrator')) {
                            return interaction.reply({ content: `${EMOJIS.ERROR} Bu butonu sadece **Yöneticiler** kullanabilir.`, flags: 64 });
                        }
                        return interaction.reply({
                            content: `<:nc_warn:1586389557107101698> **Tüm ${type === 'msg' ? 'mesaj' : 'ses'} verilerini sıfırlamak istediğinize emin misiniz?**\nBu işlem geri alınamaz. Onaylamak için \`/veri-sifirla\` komutunu kullanın.`,
                            flags: 64
                        });
                    }

                    // Sayfalama butonları — sadece komutu kullanan kişi
                    if (interaction.user.id !== userId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });

                    await interaction.deferUpdate();
                    const days = TIME_RANGES[rangeKey]?.days ?? 7;
                    const totalUsers = type === 'msg'
                        ? db.getMessageLeaderboardCount(interaction.guild.id, days)
                        : db.getVoiceLeaderboardCount(interaction.guild.id, days);
                    const totalPages = Math.max(1, Math.ceil(totalUsers / 10));

                    let newPage;
                    switch (action) {
                        case 'first': newPage = 0; break;
                        case 'prev':  newPage = Math.max(0, currentPage - 1); break;
                        case 'next':  newPage = Math.min(totalPages - 1, currentPage + 1); break;
                        case 'last':  newPage = totalPages - 1; break;
                        default:      newPage = currentPage; break;
                    }

                    const result = await handler.buildLeaderboard(interaction, interaction.guild.id, days, newPage, rangeKey);
                    return interaction.editReply(result);
                }
            } catch (error: any) {
                console.error('Aktivite liderlik tablosu etkileşim hatası:', error);
                if (!interaction.replied && !interaction.deferred) {
                    interaction.reply({ content: `${EMOJIS.ERROR} Bir hata oluştu.`, flags: 64 }).catch(() => {});
                }
            }
        }

        // ═══ UYARI SİSTEMİ ETKİLEŞİMLERİ ═══
        if (customId.startsWith('warn_')) {
            try {
                const parts = customId.split('_');
                const action = parts[1]; // select, page, delete, deleteall
                
                const db = require('../handlers/databaseHandler');
                const uyarilarCommand = require('../commands/slash/UyariCeza/uyarilar.js');

                // warn_select_targetId_page_operatorId
                if (action === 'select') {
                    const targetId = parts[2];
                    const operatorId = parts[4];
                    if (interaction.user.id !== operatorId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu menüyü sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    
                    // Selected values are stored in memory or processed later? Discord doesn't keep selection state between button clicks automatically unless we store it.
                    // Instead, we will handle deletion immediately when they select! Actually wait, they multi-select, then press "Seçilenleri Sil".
                    // But Discord doesn't send the select menu values in the button click. We have to reply to the select menu.
                    // For a seamless UX: We save their selection in a temporary Map or we change the flow: when they select, we immediately show a "Emin misiniz?" modal or button with those IDs.
                    // Let's store selected IDs in interaction.message.components somehow, or simply delete immediately on select?
                    // Better approach: Since we have a multi-select, let's just make the "Seçilenleri Sil" button obsolete and do it ON select. 
                    // No, wait, they select and the selectMenu interaction IS the one with `values`. We must handle it here.
                    const selectedIds = interaction.values;
                    const deletedCount = db.deleteWarnings(selectedIds);
                    
                    const warnings = db.getWarnings(interaction.guild.id, targetId);
                    const targetUser = await interaction.client.users.fetch(targetId);
                    const { embed, components } = uyarilarCommand.buildWarningsView(warnings, targetUser, 0, operatorId);
                    
                    return interaction.update({ content: `${EMOJIS.SUCCESS} ${deletedCount} adet uyarı başarıyla silindi.`, embeds: [embed], components });
                }

                // warn_page_dir_targetId_page_operatorId
                if (action === 'page') {
                    const dir = parts[2];
                    const targetId = parts[3];
                    const currentPage = parseInt(parts[4]);
                    const operatorId = parts[5];
                    
                    if (interaction.user.id !== operatorId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    
                    let newPage = dir === 'next' ? currentPage + 1 : currentPage - 1;
                    const warnings = db.getWarnings(interaction.guild.id, targetId);
                    const targetUser = await interaction.client.users.fetch(targetId);
                    const { embed, components } = uyarilarCommand.buildWarningsView(warnings, targetUser, newPage, operatorId);
                    
                    return interaction.update({ embeds: [embed], components });
                }

                // warn_deleteall_targetId_operatorId
                if (action === 'deleteall') {
                    const targetId = parts[2];
                    const operatorId = parts[3];
                    if (interaction.user.id !== operatorId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    
                    db.deleteAllWarnings(interaction.guild.id, targetId);
                    const targetUser = await interaction.client.users.fetch(targetId);
                    
                    const embed = new EmbedBuilder()
                        .setColor(0x2ECC71)
                        .setTitle('✅ Tüm Uyarılar Silindi')
                        .setDescription(`${targetUser} kullanıcısının tüm uyarıları başarıyla temizlendi.`)
                        .setTimestamp();

                    return interaction.update({ embeds: [embed], components: [] });
                }
                
                // If they click "Seçilenleri Sil" button directly without selecting:
                if (action === 'delete') {
                    const operatorId = parts[3];
                    if (interaction.user.id !== operatorId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    return interaction.reply({ content: `${EMOJIS.ERROR} Lütfen önce yukarıdaki menüden silmek istediğiniz uyarıları seçin (Seçtiğiniz an silinir).`, flags: 64 });
                }

            } catch (error: any) {
                console.error('Uyarı sistemi etkileşim hatası:', error);
            }
        }

        // ═══ EMOJİ SİSTEMİ ETKİLEŞİMLERİ ═══
        if (customId.startsWith('emoji_')) {
            try {
                if (interaction.isStringSelectMenu() && customId.startsWith('emoji_select_')) {
                    const userId = customId.split('_').pop();
                    if (interaction.user.id !== userId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu menüyü sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                    
                    const emojiId = interaction.values[0];
                    const emoji = interaction.guild.emojis.cache.get(emojiId);
                    if (!emoji) return interaction.reply({ content: `${EMOJIS.ERROR} Emoji bulunamadı, silinmiş olabilir.`, flags: 64 });
                    
                    return interaction.reply({ 
                        content: `${EMOJIS.SUCCESS} Emoji İndirme Linki: **${emoji.name}**\n${emoji.url}`, 
                        flags: 64 
                    });
                }

                if (interaction.isButton()) {
                    if (customId.startsWith('emoji_delete_')) {
                        const userId = customId.split('_').pop();
                        if (interaction.user.id !== userId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                        return interaction.message.delete().catch(() => {});
                    }
                    
                    if (customId.startsWith('emoji_zip_')) {
                        const userId = customId.split('_').pop();
                        if (interaction.user.id !== userId) return interaction.reply({ content: '<:nc_error:1586389445400076321> Bu butonu sadece komutu kullanan kişi kullanabilir.', flags: 64 });
                        
                        await interaction.deferReply({ flags: 64 });

                        try {
                            const emojis = await interaction.guild.emojis.fetch();
                            if (emojis.size === 0) {
                                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu sunucuda hiç emoji bulunamadı.` });
                            }

                            const archiver = require('archiver');
                            const { AttachmentBuilder } = require('discord.js');
                            const axios = require('axios');

                            const archive = new archiver.ZipArchive({
                                zlib: { level: 9 }
                            });

                            const buffers: any[] = [];
                            archive.on('data', (data: any) => buffers.push(data));
                            
                            const archivePromise = new Promise<any>((resolve, reject) => {
                                archive.on('end', () => resolve(Buffer.concat(buffers)));
                                archive.on('error', (err: any) => reject(err));
                            });

                            let downloadedCount = 0;
                            const emojiArray = Array.from(emojis.values() as Iterable<any>);
                            
                            for (const emoji of emojiArray) {
                                try {
                                    const response = await axios.get(emoji.url, { responseType: 'arraybuffer' });
                                    const ext = emoji.animated ? 'gif' : 'png';
                                    archive.append(Buffer.from(response.data, 'binary'), { name: `${emoji.name}.${ext}` });
                                    downloadedCount++;
                                } catch (e: any) {
                                    console.error(`Failed to download emoji ${emoji.name}`, e.message);
                                }
                            }
                            
                            if (downloadedCount === 0) {
                                return interaction.editReply({ content: `${EMOJIS.ERROR} Emojiler indirilemedi.` });
                            }

                            await archive.finalize();
                            const zipBuffer: any = await archivePromise;
                            
                            if (zipBuffer.length > 25 * 1024 * 1024) { 
                                return interaction.editReply({ content: `${EMOJIS.ERROR} Zip dosyası çok büyük (${(zipBuffer.length / 1024 / 1024).toFixed(2)}MB). Discord sınırlarını (25MB) aşıyor.` });
                            }

                            const attachment = new AttachmentBuilder(zipBuffer, { name: `${interaction.guild.name.replace(/[^a-zA-Z0-9ğüşöçİĞÜŞÖÇ]/g, '_')}_emojis.zip` });

                            return interaction.editReply({ 
                                content: `${EMOJIS.SUCCESS} Sunucudaki **${downloadedCount}** emoji başarıyla ziplendi!`, 
                                files: [attachment] 
                            });

                        } catch (error: any) {
                            console.error('Emoji zip error:', error);
                            return interaction.editReply({ content: `${EMOJIS.ERROR} Emojiler ziplenirken bir hata oluştu.` });
                        }
                    }
                }
            } catch (error: any) {
                console.error('Emoji sistemi etkileşim hatası:', error);
            }
        }

        if (customId.startsWith('addemoji_')) {
            try {
                if (!interaction.member.permissions.has('ManageGuildExpressions') && !interaction.member.permissions.has('Administrator')) {
                    return interaction.reply({ content: `${EMOJIS.ERROR} Bu emojiyi sunucuya eklemek için **Emojileri Yönet** yetkisine ihtiyacın var.`, flags: 64 });
                }

                const parts = customId.split('_'); // addemoji_ID_NAME_ANIMATED
                const emojiId = parts[1];
                const emojiName = parts[2];
                const isAnimated = parts[3] === 'true';

                const url = `https://cdn.discordapp.com/emojis/${emojiId}.${isAnimated ? 'gif' : 'png'}?size=128`;

                await interaction.deferReply({ flags: 64 });

                const addedEmoji = await interaction.guild.emojis.create({
                    attachment: url,
                    name: emojiName
                });

                return interaction.editReply({ content: `${EMOJIS.SUCCESS} **${addedEmoji.name}** emojisi sunucuya başarıyla eklendi! ${addedEmoji}` });
            } catch (error: any) {
                console.error('Emoji ekleme hatası:', error);
                const replyMethod = interaction.deferred ? interaction.editReply.bind(interaction) : interaction.reply.bind(interaction);
                return replyMethod({ content: `${EMOJIS.ERROR} Emoji sunucuya eklenirken bir hata oluştu (Sunucuda emoji limiti dolmuş olabilir).`, flags: 64 });
            }
        }


        if (!interaction.isChatInputCommand()) return;

        const command = interaction.client.slashCommands.get(interaction.commandName);

        if (!command) {
            console.error(`❌ ${interaction.commandName} adlı komut bulunamadı.`);
            return;
        }

        // === BAKIM MODU KONTROLÜ (Slash) ===
        try {
            const db = require('../handlers/databaseHandler');
            const maintenanceRow = db.db.prepare('SELECT * FROM maintenance_mode WHERE id = 1 AND enabled = 1').get();
            if (maintenanceRow) {
                const allowedUsers = JSON.parse(maintenanceRow.allowed_users || '[]');
                const owners = interaction.client.config?.bot?.owners || [];
                const isAllowed = owners.includes(interaction.user.id) || allowedUsers.includes(interaction.user.id);
                
                if (!isAllowed) {
                    const { EmbedBuilder: EB } = require('discord.js');
                    const maintenanceEmbed = new EB()
                        .setColor(0xFF6B35)
                        .setTitle('🛠️ Bakım Modu')
                        .setDescription(`Bot şu anda bakım modundadır.\n\n**Sebep:** ${maintenanceRow.reason}`)
                        .setFooter({ text: 'Lütfen daha sonra tekrar deneyin.' })
                        .setTimestamp();
                    return interaction.reply({ embeds: [maintenanceEmbed], flags: 64 });
                }
            }
        } catch (e: any) {
            // maintenance_mode tablosu yoksa hata yoksay
        }

        // KOMUT LOG SİSTEMİ ENTEGRASYONU (SLASH)
        try {
            if (interaction.guild) {
                const db = require('../handlers/databaseHandler');
                const logData = db.getKomutLogChannel(interaction.guild.id);
                if (logData) {
                    const logChannel = interaction.guild.channels.cache.get(logData.log_channel_id);
                    if (logChannel) {
                        // Seçenekleri/Argümanları topla
                        const options: any[] = [];
                        interaction.options.data.forEach((opt: any) => {
                            if (opt.value !== undefined) {
                                options.push(`${opt.name}: ${opt.value}`);
                            } else if (opt.options) {
                                opt.options.forEach((subOpt: any) => {
                                    options.push(`${subOpt.name}: ${subOpt.value}`);
                                });
                            }
                        });
                        const optionsText = options.length > 0 ? ` [${options.join(', ')}]` : '';

                        const embed = new EmbedBuilder()
                            .setColor(0x34495E)
                            .setTitle('⌨️ Slash Komutu Kullanıldı')
                            .setDescription([
                                `• **Kullanıcı:** ${interaction.user} (\`${interaction.user.tag}\`)`,
                                `• **Komut:** \`/${interaction.commandName}${optionsText}\``,
                                `• **Kanal:** ${interaction.channel} (\`#${interaction.channel.name}\`)`,
                                `• **Zaman:** <t:${Math.floor(Date.now() / 1000)}:F>`
                            ].join('\n'))
                            .setTimestamp();

                        const webhookLogger = require('../utils/webhookLogger');
                        webhookLogger.send(interaction.guild, logData.log_channel_id, 'komut', { embeds: [embed] }).catch(() => {});
                    }
                }
            }
        } catch (logError: any) {
            console.error('Slash komut loglama hatası:', logError);
        }

        // Sistem bazlı bakım kontrolü (Slash komutları için)
        try {
            const db = require('../handlers/databaseHandler');
            const { getSystemForCommand, SYSTEMS } = require('../utils/systemDefinitions');
            const systemKey = getSystemForCommand(interaction.commandName, command.category);
            if (systemKey) {
                const sysMaint = db.getSystemMaintenance(systemKey);
                if (sysMaint) {
                    const sysInfo = SYSTEMS[systemKey];
                    const sysName = sysInfo ? `${sysInfo.icon} ${sysInfo.name}` : 'Bu Sistem';
                    const sysEmbed = new EmbedBuilder()
                        .setColor(0xFF6B35)
                        .setTitle(`🛠️ ${sysName} Bakımda`)
                        .setDescription(`Bu sistem şu anda bakım modundadır.\n\n**Sebep:** ${sysMaint.reason}`)
                        .setFooter({ text: 'Lütfen daha sonra tekrar deneyin.' })
                        .setTimestamp();
                    
                    if (interaction.replied || interaction.deferred) {
                        return await interaction.followUp({ embeds: [sysEmbed], flags: 64 }).catch(() => {});
                    } else {
                        return await interaction.reply({ embeds: [sysEmbed], flags: 64 }).catch(() => {});
                    }
                }
            }
        } catch (e: any) {}

        try {
            const checkCommandPermission = require('../utils/checkCommandPermission');
            const hasPermission = await checkCommandPermission(interaction, interaction.commandName, true);
            if (!hasPermission) return;

            // --- GLOBAL COOLDOWN (4 Saniye) ---
            if (!interaction.client.cooldowns) interaction.client.cooldowns = new Map();
            const isExempt = interaction.member && interaction.member.permissions.has('Administrator');
            if (!isExempt) {
                const cooldownKey = `slash_${interaction.user.id}_${interaction.commandName}`;
                const cooldownTime = 4000; // 4 saniye
                
                if (interaction.client.cooldowns.has(cooldownKey)) {
                    const expirationTime = interaction.client.cooldowns.get(cooldownKey) + cooldownTime;
                    if (Date.now() < expirationTime) {
                        const timeLeft = (expirationTime - Date.now()) / 1000;
                        return interaction.reply({ content: `${EMOJIS.LOADING} **Lütfen bekleyin!** Bu komutu tekrar kullanabilmek için **${timeLeft.toFixed(1)}** saniye beklemeniz gerekiyor.`, flags: 64 });
                    }
                }
                interaction.client.cooldowns.set(cooldownKey, Date.now());
                setTimeout(() => interaction.client.cooldowns.delete(cooldownKey), cooldownTime);
            }
            // --- COOLDOWN SONU ---

            await command.execute(interaction, interaction.client);
        } catch (error: any) {
            console.error(`❌ ${interaction.commandName} komutu çalıştırılırken hata:`, error);
            try {
                if (interaction.deferred || interaction.replied) {
                    await interaction.followUp({
                        content: 'Komut çalıştırılırken bir hata oluştu!',
                        flags: 64
                    }).catch(() => {});
                } else {
                    await interaction.reply({
                        content: 'Komut çalıştırılırken bir hata oluştu!',
                        flags: 64
                    }).catch(() => {});
                }
            } catch (replyErr: any) {}
        }
    },
};
