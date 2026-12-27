import { EmbedBuilder, PermissionsBitField, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, RoleSelectMenuBuilder, ChannelSelectMenuBuilder, ChannelType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'jail',
    aliases: ['hapiseat', 'cezalandır'],
    description: 'Kullanıcıyı hapse atar',
    category: 'moderasyon',
    usage: `.jail @kullanıcı [süre] [sebep]`,
    examples: [
        `.jail @Kullanıcı 1h Spam yapmak`,
        `.jail @Kullanıcı 24h Küfür etmek`,
        `.jail @Kullanıcı Kural ihlali`
    ],
    permissions: ['ManageMessages'],
    
    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısın!`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            if (args.length < 1 || args[0] === 'yardım') {
                const prefix = message.prefix || '.';

                // Jail rolü bilgisi
                const jailRoleData = db.getJailRole(message.guild.id);
                let jailRoleStatus = '<:offline:1522216383033774130> (Ayarlı Değil)';
                if (jailRoleData) {
                    const role = message.guild.roles.cache.get(jailRoleData.role_id);
                    if (role) {
                        jailRoleStatus = `<:online:1522213448765935766> <@&${role.id}>`;
                    }
                }

                // Jail log kanalı bilgisi
                let jailLogChannel = 'Kapalı';
                let jailLogIcon = '<:offline:1522216383033774130>';
                try {
                    const logData = db.getJailLogChannel(message.guild.id);
                    if (logData && logData.log_channel_id) {
                        jailLogChannel = `<#${logData.log_channel_id}>`;
                        jailLogIcon = '<:online:1522213448765935766>';
                    }
                } catch (e: any) { }

                // İstatistikler
                let totalJails = 0;
                let activeJails = 0;
                let jailStats = { d1: 0, d7: 0, d14: 0, d30: 0, d90: 0, d150: 0 };
                try {
                    const totalRow = db.db.prepare('SELECT COUNT(*) as cnt FROM jail_logs WHERE guild_id = ?').get(message.guild.id);
                    if (totalRow) totalJails = totalRow.cnt;

                    // Aktif mahkum sayısını gerçek rol sahiplerinden hesapla
                    if (jailRoleData) {
                        const jailRoleObj = message.guild.roles.cache.get(jailRoleData.role_id);
                        if (jailRoleObj) {
                            activeJails = jailRoleObj.members.size;
                        }
                        // Eski/stale DB kayıtlarını temizle (rolü olmayan ama active=true olanlar)
                        try {
                            const staleRecords = db.db.prepare('SELECT id, user_id FROM jail WHERE guild_id = ? AND active = true').all(message.guild.id);
                            for (const rec of staleRecords) {
                                const mem = message.guild.members.cache.get(rec.user_id);
                                if (!mem || !mem.roles.cache.has(jailRoleData.role_id)) {
                                    db.db.prepare('UPDATE jail SET active = false WHERE id = ?').run(rec.id);
                                }
                            }
                        } catch (cleanErr: any) { }
                    }

                    const periods = [
                        { key: 'd1', days: 1 },
                        { key: 'd7', days: 7 },
                        { key: 'd14', days: 14 },
                        { key: 'd30', days: 30 },
                        { key: 'd90', days: 90 },
                        { key: 'd150', days: 150 }
                    ];

                    const stmt = db.db.prepare(`SELECT COUNT(*) as cnt FROM jail_logs WHERE guild_id = ? AND created_at >= datetime('now', '-' || ? || ' days')`);
                    for (const p of periods) {
                        const res = stmt.get(message.guild.id, p.days);
                        (jailStats as Record<string, number>)[p.key] = res ? res.cnt : 0;
                    }
                } catch (e: any) { console.error("Jail istatistik hatası:", e); }

                const buildEmbed = () => {
                    // Güncel jail ayarlarını tekrar çek
                    const currentJailRoleData = db.getJailRole(message.guild.id);
                    let currentRoleStatus = '<:offline:1522216383033774130> (Ayarlı Değil)';
                    if (currentJailRoleData) {
                        const role = message.guild.roles.cache.get(currentJailRoleData.role_id);
                        if (role) {
                            currentRoleStatus = `<:online:1522213448765935766> <@&${role.id}>`;
                        }
                    }

                    let currentLogChannel = 'Kapalı';
                    let currentLogIcon = '<:offline:1522216383033774130>';
                    try {
                        const logData = db.getJailLogChannel(message.guild.id);
                        if (logData && logData.log_channel_id) {
                            currentLogChannel = `<#${logData.log_channel_id}>`;
                            currentLogIcon = '<:online:1522213448765935766>';
                        }
                    } catch (e: any) { }

                    const jailGif = db.getJailGif(message.guild.id);
                    const gifStatus = jailGif ? '<:online:1522213448765935766> (Özel)' : '<:offline:1522216383033774130> (Standart)';

                    return new EmbedBuilder()
                        .setColor(0x2B2D31)
                        .setDescription(`
<:jail:1521975973325574214> **Hapse Atma:**
• ${prefix}jail @Kullanıcı [süre] [sebep]
• ${prefix}jail ID [süre] [sebep]

<:jail:1521975973325574214> **Hapisten Çıkarma:**
• ${prefix}unjail @Kullanıcı [sebep]
• ${prefix}unjail ID [sebep]

<:info:1521969761037062355> **Bilgi Komutları:**
• ${prefix}jaillist (Hapisteki kullanıcıları listeler)

⚙️ **Ayarlar:**
• 🖼️ Jail Gif/Fotoğraf: ${gifStatus}
• <:jail:1521975973325574214> Jail Rolü: ${currentRoleStatus}
• <:metin_kanallari:1522213242338934916> Jail Log: ${currentLogIcon} ${currentLogChannel}

📊 **İstatistikler:**
• <:jail:1521975973325574214> Aktif Mahkum: **${activeJails}**
• <:member:1521966645734543570> Toplam Hapis: **${totalJails}**
                        `)
                        .setThumbnail(jailGif || 'https://media.tenor.com/r9PEqllm6YMAAAAd/connor-rk800.gif');
                };

                const selectMenu = new StringSelectMenuBuilder()
                    .setCustomId('jail_settings_menu')
                    .setPlaceholder('⚙️ Jail ayarlarını yapılandırmak için seçin')
                    .addOptions([
                        { label: 'Jail Rolü', description: 'Jail rolünü ayarlar', value: 'set_jail_role', emoji: '<:jail:1521975973325574214>' },
                        { label: 'Jail Log', description: 'Jail log kanalını ayarlar', value: 'set_jail_log', emoji: '<:metin_kanallari:1522213242338934916>' },
                        { label: 'Jail Gif/Fotoğraf', description: 'Jail görselini özelleştirir', value: 'set_jail_gif', emoji: '<:nc_image:1586395793990881430>' }
                    ]);

                const row1 = new ActionRowBuilder<any>().addComponents(selectMenu);

                const msg = await message.reply({ embeds: [buildEmbed()], components: [row1] });

                // Ayar menüsü etkileşim collector'ı
                const filter = (i: any) => i.user.id === message.author.id;
                const collector = msg.createMessageComponentCollector({ filter, time: 120_000 });

                collector.on('collect', async (i: any) => {
                    try {
                        if (i.isStringSelectMenu() && i.customId === 'jail_settings_menu') {
                            const selected = i.values[0];

                            switch (selected) {
                                case 'set_jail_role': {
                                    const roleSelect = new RoleSelectMenuBuilder()
                                        .setCustomId('jail_role_select')
                                        .setPlaceholder('🔒 Jail rolünü seçin');
                                    
                                    const backBtn = new ButtonBuilder()
                                        .setCustomId('jail_settings_back')
                                        .setLabel('Geri Dön')
                                        .setStyle(ButtonStyle.Secondary);
                                        
                                    const clearBtn = new ButtonBuilder()
                                        .setCustomId('jail_role_clear')
                                        .setLabel('Rolü Temizle')
                                        .setStyle(ButtonStyle.Danger);

                                    await i.update({
                                        components: [
                                            new ActionRowBuilder<any>().addComponents(roleSelect),
                                            new ActionRowBuilder<any>().addComponents(backBtn, clearBtn)
                                        ]
                                    });
                                    break;
                                }
                                case 'set_jail_log': {
                                    const channelSelect = new ChannelSelectMenuBuilder()
                                        .setCustomId('jail_log_select')
                                        .setPlaceholder('#️⃣ Jail log kanalını seçin')
                                        .addChannelTypes(ChannelType.GuildText);
                                    
                                    const backBtn = new ButtonBuilder()
                                        .setCustomId('jail_settings_back')
                                        .setLabel('Geri Dön')
                                        .setStyle(ButtonStyle.Secondary);
                                        
                                    const clearBtn = new ButtonBuilder()
                                        .setCustomId('jail_log_clear')
                                        .setLabel('Logu Temizle')
                                        .setStyle(ButtonStyle.Danger);

                                    await i.update({
                                        components: [
                                            new ActionRowBuilder<any>().addComponents(channelSelect),
                                            new ActionRowBuilder<any>().addComponents(backBtn, clearBtn)
                                        ]
                                    });
                                    break;
                                }
                                case 'set_jail_gif': {
                                    const modal = new ModalBuilder()
                                        .setCustomId(`jail_modal_gif_${i.id}`)
                                        .setTitle('🖼️ Jail Görseli Ayarla');
                                    const input = new TextInputBuilder()
                                        .setCustomId('jail_gif_value')
                                        .setLabel('GIF/Resim URL (sil yazarak sıfırla)')
                                        .setPlaceholder('https://media.giphy.com/...')
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(true);
                                    modal.addComponents(new ActionRowBuilder<any>().addComponents(input));
                                    await i.showModal(modal);

                                    try {
                                        const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `jail_modal_gif_${i.id}` });
                                        const val = submit.fields.getTextInputValue('jail_gif_value').trim();
                                        if (val.toLowerCase() === 'sil') {
                                            db.deleteJailGif(message.guild.id);
                                            await submit.reply({ content: `${EMOJIS.SUCCESS} Jail görseli **varsayılana sıfırlandı**!`, flags: MessageFlags.Ephemeral });
                                        } else {
                                            if (!val.startsWith('http')) return submit.reply({ content: '<:nc_error:1586389445400076321> Geçerli bir URL girin!', flags: MessageFlags.Ephemeral });
                                            db.setJailGif(message.guild.id, val);
                                            await submit.reply({ content: `${EMOJIS.SUCCESS} Jail görseli **güncellendi**!`, flags: MessageFlags.Ephemeral });
                                        }
                                        await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                                    } catch (e: any) { }
                                    break;
                                }
                            }
                        } else if (i.isRoleSelectMenu() && i.customId === 'jail_role_select') {
                            const roleId = i.values[0];
                            db.setJailRole(message.guild.id, roleId);
                            await i.update({ embeds: [buildEmbed()], components: [row1] });
                            await i.followUp({ content: `${EMOJIS.SUCCESS} Jail rolü <@&${roleId}> olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                        } else if (i.isChannelSelectMenu() && i.customId === 'jail_log_select') {
                            const channelId = i.values[0];
                            db.setJailLogChannel(message.guild.id, channelId);
                            await i.update({ embeds: [buildEmbed()], components: [row1] });
                            await i.followUp({ content: `${EMOJIS.SUCCESS} Jail log kanalı <#${channelId}> olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                        } else if (i.isButton()) {
                            if (i.customId === 'jail_settings_back') {
                                await i.update({ components: [row1] });
                            } else if (i.customId === 'jail_role_clear') {
                                db.deleteJailRole(message.guild.id);
                                await i.update({ embeds: [buildEmbed()], components: [row1] });
                                await i.followUp({ content: `${EMOJIS.SUCCESS} Jail rolü **kaldırıldı**!`, flags: MessageFlags.Ephemeral });
                            } else if (i.customId === 'jail_log_clear') {
                                db.deleteJailLogChannel(message.guild.id);
                                await i.update({ embeds: [buildEmbed()], components: [row1] });
                                await i.followUp({ content: `${EMOJIS.SUCCESS} Jail log kanalı **kaldırıldı**!`, flags: MessageFlags.Ephemeral });
                            }
                        }
                    } catch (err: any) {
                        console.error('Jail ayarlarında hata:', err);
                    }
                });

                collector.on('end', () => {
                    msg.edit({ components: [] }).catch(() => { });
                });

                return;
            }
            
            // Kullanıcıyı parse et
            let target = message.mentions.members.first();
            if (!target && args[0]) {
                target = await message.guild.members.fetch(args[0].replace(/[<@!>]/g, '')).catch(() => null);
            }
            
            if (!target) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Geçerli bir kullanıcı ID'si veya etiketi girin!`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Yetki kontrolü
            if (target.roles.highest.position >= message.member.roles.highest.position) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** ${target} kullanıcısını hapse atamazsınız! Kullanıcının rolü sizinkinden yüksek veya eşit.`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Jail rolünü kontrol et
            const jailRoleData = db.getJailRole(message.guild.id);
            if (!jailRoleData) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Jail rolü ayarlanmamış. Lütfen önce \`.jail\` yazarak ayarlar panelinden bir jail rolü belirleyin.`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            const jailRole = message.guild.roles.cache.get(jailRoleData.role_id);
            if (!jailRole) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Belirlenen jail rolü sunucuda bulunamadı. Lütfen jail rolünü tekrar ayarlayın.`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Süre ve sebep parse et
            let durationMs = null;
            let durationText = '';
            let reason = 'Sebep belirtilmedi';
            let timeIndex = -1;
            
            // Süre argümanını ara
            const timePattern = /^(\d+)([smhdw])$/i;
            for (let i = 1; i < args.length; i++) {
                if (timePattern.test(args[i].toLowerCase())) {
                    const duration = args[i].toLowerCase();
                    const match = duration.match(timePattern);
                    const value = parseInt(match[1]);
                    const unit = match[2].toLowerCase();
                    
                    switch (unit) {
                        case 's': durationMs = value * 1000; durationText = `${value} saniye`; break;
                        case 'm': durationMs = value * 60000; durationText = `${value} dakika`; break;
                        case 'h': durationMs = value * 3600000; durationText = `${value} saat`; break;
                        case 'd': durationMs = value * 86400000; durationText = `${value} gün`; break;
                        case 'w': durationMs = value * 604800000; durationText = `${value} hafta`; break;
                    }
                    
                    timeIndex = i;
                    break;
                }
            }
            
            // Sebep belirle
            if (timeIndex !== -1) {
                reason = args.slice(timeIndex + 1).join(' ') || 'Sebep belirtilmedi';
            } else {
                reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';
            }
            
            if (!durationMs) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Lütfen geçerli bir süre belirtin. (örn: \`1h\`, \`30m\`, \`1d\`)`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Yükleniyor mesajı
            const loadingMsg = await message.channel.send(`${EMOJIS.LOCK} Kullanıcı hapse atılıyor...`);
            
            // Kullanıcının rollerini kaydet (Jail rolü ve @everyone hariç)
            const oldRoles = target.roles.cache
                .filter((role: any) => role.id !== message.guild.id && role.id !== jailRole.id)
                .map((role: any) => role.id);
            
            // Zaman hesaplamaları
            const startTime = Date.now();
            const endTime = startTime + durationMs;
            
            // Veritabanına kaydet
            try {
                db.addJail(
                    message.guild.id,
                    target.id,
                    message.author.id,
                    reason,
                    startTime,
                    endTime,
                    durationMs,
                    JSON.stringify(oldRoles)
                );
                
                // Kalıcı log kaydı
                db.addJailLog(
                    message.guild.id,
                    target.id,
                    target.user.tag,
                    message.author.id,
                    message.author.tag,
                    reason,
                    durationText
                );
            } catch (dbError: any) {
                console.error('Veritabanı kayıt hatası:', dbError);
                
                await loadingMsg.delete().catch(() => {});
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Jail kaydı oluşturulurken bir hata oluştu.`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Rolleri kaldır ve jail rolünü ekle
            await target.roles.set([jailRole.id]);

            // Geçmiş jail sayısını çek
            const modJailCountResult = db.db.prepare('SELECT COUNT(*) as count FROM jail_logs WHERE moderator_id = ? AND guild_id = ?').get(message.author.id, message.guild.id);
            const modJailCount = modJailCountResult ? modJailCountResult.count : 0;
            
            const userJailCountResult = db.db.prepare('SELECT COUNT(*) as count FROM jail_logs WHERE user_id = ? AND guild_id = ?').get(target.id, message.guild.id);
            const userJailCount = userJailCountResult ? userJailCountResult.count : 0;
            
            const DEFAULT_JAIL_GIF = 'https://media.tenor.com/r9PEqllm6YMAAAAd/connor-rk800.gif';
            const jailGif = db.getJailGif(message.guild.id) || DEFAULT_JAIL_GIF;

            const endUnix = Math.floor(endTime / 1000);
            const buildJailContainer = (isReleased = false, includeGif = true) => {
                const container = new ContainerBuilder().setAccentColor(isReleased ? 0x22C55E : 0xE11D48);
                container.addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### ${isReleased ? EMOJIS.UNLOCK : EMOJIS.LOCK} ${isReleased ? 'Hapisten Çıkarıldı' : 'Hapse Atıldı'}\n` +
                                `${EMOJIS.USER} ${target} (\`${target.user.username}\`)  •  ${EMOJIS.SHIELD} ${message.author}\n` +
                                `${EMOJIS.EDIT} **Sebep:** ${reason}\n` +
                                `${EMOJIS.CLOCK} **Süre:** \`${durationText}\`  •  **Bitiş:** <t:${endUnix}:t> (<t:${endUnix}:R>)`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.user.displayAvatarURL({ extension: 'png', size: 256 })))
                );
                if (includeGif && !isReleased && jailGif) {
                    container.addMediaGalleryComponents(
                        new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(jailGif))
                    );
                }
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# ${EMOJIS.LOCK} Yetkili: ${modJailCount} jail  •  Mahkum: ${userJailCount} jail  •  ${EMOJIS.ID} ${target.id}`)
                );
                return container;
            };

            // Ortak Butonlar
            const row = new ActionRowBuilder<any>()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`jail_duration_${target.id}`)
                        .setLabel('Süre Değiştir')
                        .setEmoji(EMOJIS.CLOCK)
                        .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                        .setCustomId(`unjail_${target.id}`)
                        .setLabel('Hapisten Çıkar')
                        .setEmoji(EMOJIS.UNLOCK)
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId(`jail_history_${target.id}`)
                        .setLabel('Geçmiş')
                        .setEmoji(EMOJIS.LIST)
                        .setStyle(ButtonStyle.Secondary)
                );

            const mainJailContainer = buildJailContainer(false, true);
            mainJailContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
            mainJailContainer.addActionRowComponents(row);

            await loadingMsg.delete().catch(() => {});
            const sentMessage = await message.reply({ components: [mainJailContainer], flags: MessageFlags.IsComponentsV2 });

            // Buton collector'ı
            const btnCollector = sentMessage.createMessageComponentCollector({ time: 3600000 });

            btnCollector.on('collect', async (i: any) => {
                if (!i.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
                    return i.reply({ content: `${EMOJIS.ERROR} Bu butonu kullanmak için yetkiniz yok!`, flags: MessageFlags.Ephemeral });
                }

                if (i.customId === `unjail_${target.id}`) {
                    await i.deferUpdate().catch(() => {});
                    try {
                        const jailRecord = db.db.prepare('SELECT * FROM jail WHERE guild_id = ? AND user_id = ? AND active = true').get(message.guild.id, target.id);
                        if (!jailRecord) {
                            return i.followUp({ content: `${EMOJIS.WARN} Kullanıcı zaten hapiste değil veya kaydı bulunamadı.`, flags: MessageFlags.Ephemeral });
                        }
                        if (target.roles.cache.has(jailRole.id)) {
                            await target.roles.remove(jailRole);
                        }
                        if (jailRecord.old_roles) {
                            try {
                                const oldRolesArr = JSON.parse(jailRecord.old_roles);
                                const validRoles = oldRolesArr.filter((roleId: any) => {
                                    const role = message.guild.roles.cache.get(roleId);
                                    return role && role.id !== message.guild.id && role.id !== jailRole.id;
                                });
                                if (validRoles.length > 0) await target.roles.add(validRoles);
                            } catch (e: any) {
                                console.error('Rol geri yükleme hatası:', e);
                            }
                        }
                        db.db.prepare('UPDATE jail SET active = false WHERE id = ?').run(jailRecord.id);

                        const releasedContainer = buildJailContainer(true, false);
                        const disabledRow = new ActionRowBuilder<any>()
                            .addComponents(
                                new ButtonBuilder().setCustomId(`jail_duration_${target.id}`).setLabel('Süre Değiştir').setEmoji(EMOJIS.CLOCK).setStyle(ButtonStyle.Secondary).setDisabled(true),
                                new ButtonBuilder().setCustomId(`unjail_${target.id}`).setLabel('Çıkarıldı').setEmoji(EMOJIS.SUCCESS).setStyle(ButtonStyle.Success).setDisabled(true),
                                new ButtonBuilder().setCustomId(`jail_history_${target.id}`).setLabel('Geçmiş').setEmoji(EMOJIS.LIST).setStyle(ButtonStyle.Secondary)
                            );
                        releasedContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
                        releasedContainer.addActionRowComponents(disabledRow);

                        await i.editReply({ components: [releasedContainer], flags: MessageFlags.IsComponentsV2 });
                    } catch (err: any) {
                        console.error('Unjail butonu hatası:', err);
                        await i.followUp({ content: `${EMOJIS.WARN} Hapisten çıkarılamadı, belki de zaten çıkarılmış.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                    }
                }
            });

            btnCollector.on('end', () => {
                sentMessage.edit({ components: [] }).catch(() => { });
            });

            // Log kanalına gönder
            const logData = db.getJailLogChannel(message.guild.id);
            if (logData) {
                const logChannel = message.guild.channels.cache.get(logData.log_channel_id);
                if (logChannel) {
                    const logContainer = buildJailContainer(false, false);
                    logContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
                    logContainer.addActionRowComponents(
                        new ActionRowBuilder<any>().addComponents(
                            new ButtonBuilder().setLabel('Mesaja Git').setEmoji(EMOJIS.CHAT).setStyle(ButtonStyle.Link).setURL(sentMessage.url)
                        )
                    );
                    await logChannel.send({ components: [logContainer], flags: MessageFlags.IsComponentsV2 });
                }
            }

            // Kullanıcıya DM gönder
            try {
                const dmContainer = new ContainerBuilder()
                    .setAccentColor(0xE11D48)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `### ${EMOJIS.LOCK} ${message.guild.name} — Hapse Atıldınız\n` +
                            `${EMOJIS.SHIELD} **Yetkili:** ${message.author.tag}  •  ${EMOJIS.EDIT} **Sebep:** ${reason}\n` +
                            `${EMOJIS.CLOCK} **Süre:** \`${durationText}\`  •  **Serbest:** <t:${endUnix}:t> (<t:${endUnix}:R>)\n` +
                            `-# Süre dolduğunda eski rolleriniz otomatik geri verilecektir.`
                        )
                    );
                await target.user.send({ components: [dmContainer], flags: MessageFlags.IsComponentsV2 });
            } catch (err: any) {}
            
            // Süre dolunca otomatik unjail
            setTimeout(async () => {
                await autoUnjail(message.guild, target.id);
            }, durationMs);
            
        } catch (error: any) {
            console.error('Jail komutunda hata:', error);
            
            const errorGif = 'https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExZWRqem81MnZ3Nnk3NWk5aHExeHFzYm43cWR4Y2cwb3JheDRsZzdraCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o7TKJY7emYrBpUTkQ/giphy.gif';
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ **Hapse Atma Başarısız**')
                .setDescription('Kullanıcı hapse atılamadı')
                .addFields(
                    { name: `${EMOJIS.SETTINGS} Hata`, value: `\`${error.message.substring(0, 100)}\``, inline: false }
                )
                .setImage(errorGif)
                .setTimestamp();
            await message.reply({ embeds: [errorEmbed] });
        }
    }
};

// Otomatik unjail fonksiyonu
async function autoUnjail(guild: any, userId: any) {
    try {
        // Kullanıcının aktif jail kaydını bul
        const stmt = db.db.prepare(`
            SELECT * FROM jail 
            WHERE guild_id = ? AND user_id = ? AND active = true
        `);
        const jailData = stmt.get(guild.id, userId);
        
        if (!jailData) return;
        
        const member = await guild.members.fetch(userId).catch(() => null);
        if (!member) {
            // Kullanıcı sunucuda değilse kaydı pasif yap
            db.db.prepare(`
                UPDATE jail SET active = false 
                WHERE id = ?
            `).run(jailData.id);
            return;
        }
        
        // Jail rolünü kontrol et
        const jailRoleData = db.getJailRole(guild.id);
        if (!jailRoleData) return;
        
        const jailRole = guild.roles.cache.get(jailRoleData.role_id);
        if (!jailRole || !member.roles.cache.has(jailRole.id)) return;
        
        // Jail rolünü kaldır
        await member.roles.remove(jailRole);
        
        // ESKİ ROLLERİ GERİ EKLE
        if (jailData.old_roles) {
            try {
                const oldRoles = JSON.parse(jailData.old_roles);
                const validRoles = oldRoles.filter((roleId: any) => {
                    const role = guild.roles.cache.get(roleId);
                    return role && role.id !== guild.id && role.id !== jailRole.id;
                });
                
                if (validRoles.length > 0) {
                    await member.roles.add(validRoles);
                    console.log(`${member.user.tag} kullanıcısına ${validRoles.length} rol geri verildi.`);
                }
            } catch (error: any) {
                console.error('Rol geri yükleme hatası:', error);
            }
        }
        
        // Kaydı pasif yap
        db.db.prepare(`
            UPDATE jail SET active = false 
            WHERE id = ?
        `).run(jailData.id);
        
        // Log kanalına bildirim gönder
        const logData = db.getJailLogChannel(guild.id);
        if (logData) {
            const logChannel = guild.channels.cache.get(logData.log_channel_id);
            if (logChannel) {
                const unjailEmbed = new EmbedBuilder()
                    .setColor(0x2ecc71)
                    .setAuthor({
                        name: `${member.user.username} Adlı kişi otomatik olarak hapisten çıkarıldı.`,
                        iconURL: member.user.displayAvatarURL({ dynamic: true })
                    })
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member.user}`, inline: true },
                        { name: '<:timer:1521966586091667646> Hapis Süresi', value: formatDuration(jailData.duration), inline: true },
                        { name: '<:questionmark:1521967179543875594> Sebep', value: jailData.reason || 'Belirtilmemiş', inline: true }
                    )
                    .setFooter({ text: `ID: ${userId}`, iconURL: 'https://cdn.discordapp.com/emojis/1521966612226248734.png' })
                    .setTimestamp();
                
                await logChannel.send({ embeds: [unjailEmbed] });
            }
        }
        
        console.log(`${member.user.tag} kullanıcısı otomatik olarak hapisten çıkarıldı.`);
        
    } catch (error: any) {
        console.error('Auto unjail hatası:', error);
    }
}

// Süreyi formatlayan yardımcı fonksiyon
function formatDuration(ms: any) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days} gün`;
    if (hours > 0) return `${hours} saat`;
    if (minutes > 0) return `${minutes} dakika`;
    return `${seconds} saniye`;
}
