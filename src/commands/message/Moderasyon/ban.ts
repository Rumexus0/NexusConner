import { EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'ban',
    description: 'Kullanıcıyı sunucudan yasaklar',
    usage: `.ban [@kullanıcı/id] <sebep>`,
    category: 'moderasyon',
    permissions: ['BAN_MEMBERS'],

    async execute(message: any, args: any) {
        const { guild, author, member } = message;

        // Yetki kontrolü
        if (!member.permissions.has(PermissionFlagsBits.BanMembers)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için **Üyeleri Yasakla** yetkisine sahip olmalısın!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Botun yetkisi kontrolü
        if (!guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Botun **Üyeleri Yasakla** yetkisi yok!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Yardım mesajı
        if (args.length === 0 || args[0] === 'yardım') {
            const prefix = message.prefix || '.';



            const buildEmbed = () => {
                // Ban ayarlarını DB'den çek
                const banSettings = db.getBanSettings(guild.id);

                // Ban log kanalını DB'den çek
                let banLogChannel = 'Kapalı';
                let banLogIcon = '<:offline:1522216383033774130>';
                try {
                    const logData = db.getBanLogChannel(guild.id);
                    if (logData && logData.log_channel_id) {
                        banLogChannel = `<#${logData.log_channel_id}>`;
                        banLogIcon = '<:online:1522213448765935766>';
                    }
                } catch (e: any) { }

                // Ayar göstergeleri
                const gifStatus = banSettings.ban_gif_url ? '<:online:1522213448765935766> (Özel)' : '<:offline:1522216383033774130> (Standart)';
                const roleStatus = banSettings.ban_role_id ? `<:online:1522213448765935766> <@&${banSettings.ban_role_id}>` : '<:offline:1522216383033774130> (Ayarlı Değil)';
                let durationFormatted = '1 Saat';
                if (banSettings.ban_limit_duration) {
                    const msValue = banSettings.ban_limit_duration * 1000;
                    durationFormatted = require('ms')(msValue, { long: true })
                        .replace(/hours?/g, 'Saat')
                        .replace(/minutes?/g, 'Dakika')
                        .replace(/seconds?/g, 'Saniye')
                        .replace(/days?/g, 'Gün');
                }
                const limitStatus = banSettings.ban_limit > 0 ? `<:online:1522213448765935766> ${banSettings.ban_limit} ban (${durationFormatted})` : '<:offline:1522216383033774130> (Ayarlı Değil)';
                const confirmIcon = banSettings.ban_confirm ? '<:online:1522213448765935766>' : '<:offline:1522216383033774130>';
                const reasonIcon = banSettings.ban_reason_required ? '<:online:1522213448765935766>' : '<:offline:1522216383033774130>';

                return new EmbedBuilder()
                    .setColor(0x2B2D31)
                    .setDescription(`
<:ban:1522219130625982584> **Yasaklama:**
• ${prefix}ban @Kullanıcı [sebep]
• ${prefix}ban ID [sebep]

<:unban:1521972799663636480> **Yasak Kaldırma:**
• ${prefix}unban ID
• ${prefix}banaffı (Tüm banları kaldırır)

<:info:1521969761037062355> **Bilgi Komutları:**
• ${prefix}ban bilgi @Üye

⚙️ **Ayarlar:**
• 🖼️ Ban Gif/Fotoğraf: ${gifStatus}
• <:staff:1521966612226248734> Ban Yetkili: ${roleStatus}
• <:metin_kanallari:1522213242338934916> Ban Log: ${banLogIcon} ${banLogChannel}
• <:timer:1521966586091667646> Ban Limit: ${limitStatus}
• <:checkmark:1522836350255104020> Ban Onay: ${confirmIcon}
• <:questionmark:1521967179543875594> Ban Sebep: ${reasonIcon}
                    `)
                    .setThumbnail(banSettings.ban_gif_url || 'https://media.tenor.com/r9PEqllm6YMAAAAd/connor-rk800.gif');
            };

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('ban_settings_menu')
                .setPlaceholder('⚙️ Ban ayarlarını yapılandırmak için seçin')
                .addOptions([
                    { label: 'Ban Limit', description: 'Sunucudaki ban limitini ayarlar', value: 'set_limit', emoji: '<:timer:1521966586091667646>' },
                    { label: 'Ban Log', description: 'Ban log kanalını ayarlar', value: 'set_log', emoji: '<:metin_kanallari:1522213242338934916>' },
                    { label: 'Ban Yetkili Rol', description: 'Ban yetkilisi rolünü ayarlar', value: 'set_role', emoji: '<:staff:1521966612226248734>' },
                    { label: 'Ban Onay Seçeneği', description: 'Ban onay sistemini açıp kapatır', value: 'set_confirm', emoji: '<:checkmark:1522836350255104020>' },
                    { label: 'Ban Sebep', description: 'Ban sebebini zorunlu kılar', value: 'set_reason', emoji: '<:questionmark:1521967179543875594>' },
                    { label: 'Ban Gif/Fotoğraf', description: 'Yasaklama görselini özelleştirir', value: 'set_gif', emoji: '<:nc_image:1586395793990881430>' }
                ]);

            const row1 = new ActionRowBuilder<any>().addComponents(selectMenu);

            const msg = await message.reply({ embeds: [buildEmbed()], components: [row1] });

            // Ayar menüsü etkileşim collector'ı
            const filter = (i: any) => i.user.id === message.author.id;
            const collector = msg.createMessageComponentCollector({ filter, time: 120_000 });

            collector.on('collect', async (i: any) => {
                if (!i.isStringSelectMenu()) return;
                const selected = i.values[0];

                switch (selected) {
                    case 'set_limit': {
                        const modal = new ModalBuilder()
                            .setCustomId(`ban_modal_limit_${i.id}`)
                            .setTitle('Ban Limiti');
                        
                        const limitInput = new TextInputBuilder()
                            .setCustomId('ban_limit_value')
                            .setLabel('Ban Miktarını Gir')
                            .setPlaceholder('Ban limiti kaç olsun')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);

                        const durationInput = new TextInputBuilder()
                            .setCustomId('ban_limit_duration')
                            .setLabel('Süreyi Gir (1 Saat 3 Dakika 37 Saniye)')
                            .setPlaceholder('Limit süresi')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);

                        modal.addComponents(
                            new ActionRowBuilder<any>().addComponents(limitInput),
                            new ActionRowBuilder<any>().addComponents(durationInput)
                        );
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `ban_modal_limit_${i.id}` });
                            const limitValStr = submit.fields.getTextInputValue('ban_limit_value');
                            const limitVal = parseInt(limitValStr);
                            const durValStr = submit.fields.getTextInputValue('ban_limit_duration');
                            
                            if (isNaN(limitVal) || limitVal < 0) {
                                return submit.reply({ content: `${EMOJIS.ERROR} Geçerli bir ban miktarı girin!`, flags: 64 });
                            }

                            // Süre hesaplama (Türkçe format için)
                            const ms = require('ms');
                            let parsedStr = durValStr.toLowerCase()
                                .replace(/saat/g, 'h').replace(/dakika/g, 'm').replace(/saniye/g, 's')
                                .replace(/gün/g, 'd').replace(/hafta/g, 'w');
                            parsedStr = parsedStr.replace(/\s+/g, '');
                            const parsedMs = ms(parsedStr);

                            if (!parsedMs) {
                                return submit.reply({ content: `${EMOJIS.ERROR} Lütfen geçerli bir süre girin (Örn: 1 saat, 30 dakika, 1 gün)`, flags: 64 });
                            }
                            
                            const durationSeconds = Math.floor(parsedMs / 1000);

                            db.updateBanSetting(guild.id, 'ban_limit', limitVal);
                            db.updateBanSetting(guild.id, 'ban_limit_duration', durationSeconds);
                            
                            await submit.reply({ content: `<:nc_success:1586389522743164950> Ban limiti **${limitVal === 0 ? 'kapatıldı' : `${limitVal} ban / ${durValStr} olarak ayarlandı`}**!`, flags: 64 });
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e: any) { }
                        break;
                    }
                    case 'set_log': {
                        const modal = new ModalBuilder()
                            .setCustomId(`ban_modal_log_${i.id}`)
                            .setTitle('#️⃣ Ban Log Kanalı Ayarla');
                        const input = new TextInputBuilder()
                            .setCustomId('ban_log_value')
                            .setLabel('Log kanal ID (sil yazarak kaldır)')
                            .setPlaceholder('123456789012345678')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);
                        modal.addComponents(new ActionRowBuilder<any>().addComponents(input));
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `ban_modal_log_${i.id}` });
                            const val = submit.fields.getTextInputValue('ban_log_value').trim();
                            if (val.toLowerCase() === 'sil') {
                                db.deleteBanLogChannel(guild.id);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Ban log kanalı **kaldırıldı**!`, flags: MessageFlags.Ephemeral });
                            } else {
                                const channel = guild.channels.cache.get(val);
                                if (!channel) return submit.reply({ content: `${EMOJIS.ERROR} Kanal bulunamadı!`, flags: MessageFlags.Ephemeral });
                                db.setBanLogChannel(guild.id, val);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Ban log kanalı <#${val}> olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                            }
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e: any) { }
                        break;
                    }
                    case 'set_role': {
                        const modal = new ModalBuilder()
                            .setCustomId(`ban_modal_role_${i.id}`)
                            .setTitle('🛠️ Ban Yetkili Rolü Ayarla');
                        const input = new TextInputBuilder()
                            .setCustomId('ban_role_value')
                            .setLabel('Rol ID (sil yazarak kaldır)')
                            .setPlaceholder('123456789012345678')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);
                        modal.addComponents(new ActionRowBuilder<any>().addComponents(input));
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `ban_modal_role_${i.id}` });
                            const val = submit.fields.getTextInputValue('ban_role_value').trim();
                            if (val.toLowerCase() === 'sil') {
                                db.updateBanSetting(guild.id, 'ban_role_id', null);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Ban yetkili rolü **kaldırıldı**!`, flags: MessageFlags.Ephemeral });
                            } else {
                                const role = guild.roles.cache.get(val);
                                if (!role) return submit.reply({ content: `${EMOJIS.ERROR} Rol bulunamadı!`, flags: MessageFlags.Ephemeral });
                                db.updateBanSetting(guild.id, 'ban_role_id', val);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Ban yetkili rolü <@&${val}> olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                            }
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e: any) { }
                        break;
                    }
                    case 'set_confirm': {
                        const current = db.getBanSettings(guild.id);
                        const newVal = current.ban_confirm ? 0 : 1;
                        db.updateBanSetting(guild.id, 'ban_confirm', newVal);
                        await i.reply({
                            content: `👩‍⚖️ **Ban Onay sistemi** ${newVal ? '<:online:1522213448765935766> **açıldı**' : '<:offline:1522216383033774130> **kapatıldı**'}!`,
                            flags: MessageFlags.Ephemeral
                        });
                        await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        break;
                    }
                    case 'set_reason': {
                        const current = db.getBanSettings(guild.id);
                        const newVal = current.ban_reason_required ? 0 : 1;
                        db.updateBanSetting(guild.id, 'ban_reason_required', newVal);
                        await i.reply({
                            content: `❓ **Ban Sebep zorunluluğu** ${newVal ? '<:online:1522213448765935766> **açıldı**' : '<:offline:1522216383033774130> **kapatıldı**'}!`,
                            flags: MessageFlags.Ephemeral
                        });
                        await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        break;
                    }
                    case 'set_gif': {
                        const modal = new ModalBuilder()
                            .setCustomId(`ban_modal_gif_${i.id}`)
                            .setTitle('🖼️ Ban Görseli Ayarla');
                        const input = new TextInputBuilder()
                            .setCustomId('ban_gif_value')
                            .setLabel('GIF/Resim URL (sil yazarak sıfırla)')
                            .setPlaceholder('https://media.giphy.com/...')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);
                        modal.addComponents(new ActionRowBuilder<any>().addComponents(input));
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `ban_modal_gif_${i.id}` });
                            const val = submit.fields.getTextInputValue('ban_gif_value').trim();
                            if (val.toLowerCase() === 'sil') {
                                db.updateBanSetting(guild.id, 'ban_gif_url', null);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Ban görseli **varsayılana sıfırlandı**!`, flags: MessageFlags.Ephemeral });
                            } else {
                                if (!val.startsWith('http')) return submit.reply({ content: '<:nc_error:1586389445400076321> Geçerli bir URL girin!', flags: MessageFlags.Ephemeral });
                                db.updateBanSetting(guild.id, 'ban_gif_url', val);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Ban görseli **güncellendi**!`, flags: MessageFlags.Ephemeral });
                            }
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e: any) { }
                        break;
                    }
                }
            });

            collector.on('end', () => {
                msg.edit({ components: [] }).catch(() => { });
            });

            return;
        }

        // Kullanıcıyı bul
        let target;
        let reason = 'Sebep belirtilmedi';

        if (message.mentions.users.size > 0) {
            target = message.mentions.users.first();
            // Sebebi etiketten sonraki kısımdan al
            const argsCopy = [...args];
            const mentionIndex = argsCopy.findIndex(arg => arg.includes('<@'));
            if (mentionIndex !== -1) {
                reason = argsCopy.slice(mentionIndex + 1).join(' ') || 'Sebep belirtilmedi';
            }
        } else {
            // ID ile ban
            const userId = args[0];
            try {
                target = await message.client.users.fetch(userId);
                reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';
            } catch {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Geçerli bir kullanıcı ID'si veya etiketi girin!`);
                return message.reply({ embeds: [errorEmbed] });
            }
        }

        // Kullanıcı kontrolleri
        if (!target) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Kullanıcı bulunamadı!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        if (target.id === author.id) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Kendini yasaklayamazsın!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        const targetMember = await guild.members.fetch(target.id).catch(() => null);

        // Sunucuda var mı kontrolü
        if (targetMember) {
            if (!targetMember.bannable) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Bu kullanıcıyı yasaklayamam!`);
                return message.reply({ embeds: [errorEmbed] });
            }
        }

        // ============================================
        // AYARLARIN (KURALLARIN) UYGULANMASI
        // ============================================
        const banSettings = db.getBanSettings(guild.id);

        // 1. Yetkili Rol ve Kullanıcı Kontrolü
        let hasBanPerm = member.permissions.has(PermissionFlagsBits.Administrator);
        if (!hasBanPerm) {
            let allowedUsers = [];
            try { allowedUsers = JSON.parse(banSettings.ban_users || '[]'); } catch (e: any) {}
            
            if (allowedUsers.includes(member.id)) {
                hasBanPerm = true;
            } else if (banSettings.ban_role_id && member.roles.cache.has(banSettings.ban_role_id)) {
                hasBanPerm = true;
            }
        }

        if (!hasBanPerm && (banSettings.ban_role_id || (banSettings.ban_users && banSettings.ban_users !== '[]'))) {
            return message.reply({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için özel ban yetkilisi olmalısın (yetkili listede veya rolde bulunmalısın)!`)] });
        }

        // 2. Sebep Zorunluluğu Kontrolü
        if (banSettings.ban_reason_required && reason === 'Sebep belirtilmedi') {
            return message.reply({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${EMOJIS.ERROR} **|** Ban ayarlarında sebep zorunlu kılınmış, lütfen bir ban sebebi belirtin!`)] });
        }

        // 3. Ban Limit Kontrolü
        if (banSettings.ban_limit > 0 && !member.permissions.has(PermissionFlagsBits.Administrator)) {
            try {
                // Ayarlanan süreye göre banları say
                const limitDurationSeconds = banSettings.ban_limit_duration || 3600;
                
                const row = db.db.prepare(`
                    SELECT COUNT(*) as cnt FROM ban_logs 
                    WHERE guild_id = ? AND moderator_id = ? 
                    AND created_at >= datetime('now', '-' || ? || ' seconds')
                `).get(guild.id, author.id, limitDurationSeconds);

                if (row && row.cnt >= banSettings.ban_limit) {
                    const ms = require('ms');
                    const durStr = ms(limitDurationSeconds * 1000, { long: true })
                        .replace(/hours?/g, 'saat').replace(/minutes?/g, 'dakika')
                        .replace(/seconds?/g, 'saniye').replace(/days?/g, 'gün');
                    
                    return message.reply({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${EMOJIS.ERROR} **|** Ban limitinize ulaştınız! (Son **${durStr}** içinde en fazla **${banSettings.ban_limit}** ban atabilirsiniz)`)] });
                }
            } catch (e: any) {
                console.error("Ban limit kontrol hatası: ", e);
            }
        }

        // Asıl Ban İşlemi Fonksiyonu
        const executeBan = async (deleteMessages = true) => {
            try {
                // Kullanıcıyı banla
                const banOptions: any = { reason: `${author.tag}: ${reason}` };
                if (deleteMessages) {
                    banOptions.deleteMessageSeconds = 604800; // 7 gün
                } else {
                    banOptions.deleteMessageSeconds = 0;
                }
                await guild.members.ban(target.id, banOptions);

                // Veritabanına ban kaydı ekle
                try {
                    db.addBanLog(guild.id, target.id, target.tag || target.username, author.id, author.tag || author.username, reason, 'Süresiz');
                } catch (err: any) {
                    console.log("Veritabanı kaydı eklenemedi: " + err.message);
                }

                const DEFAULT_BAN_GIF = 'https://media.tenor.com/r9PEqllm6YMAAAAd/connor-rk800.gif';
                const BAN_GIF = banSettings.ban_gif_url || DEFAULT_BAN_GIF;

                // Süreleri hesapla
                const joinedDays = targetMember ? Math.round((Date.now() - targetMember.joinedTimestamp) / (1000 * 60 * 60 * 24)) : 0;
                const createdDays = Math.round((Date.now() - target.createdTimestamp) / (1000 * 60 * 60 * 24));

                const joinedTs = targetMember ? `<t:${Math.floor(targetMember.joinedTimestamp / 1000)}:R>` : 'Bilinmiyor';
                const createdTs = `<t:${Math.floor(target.createdTimestamp / 1000)}:R>`;

                const buildBanContainer = (isUnbanned = false) => {
                    const container = new ContainerBuilder().setAccentColor(isUnbanned ? 0x22C55E : 0xE11D48);
                    const lines = [
                        `### ${isUnbanned ? EMOJIS.UNLOCK : EMOJIS.HAMMER} ${isUnbanned ? 'Yasak Kaldırıldı' : 'Üye Yasaklandı'}`,
                        `${EMOJIS.USER} <@${target.id}> (\`${target.username}\`)  •  ${EMOJIS.SHIELD} ${author}`,
                        `${EMOJIS.EDIT} **Sebep:** ${reason}`,
                        `${EMOJIS.CALENDAR} **Sunucu:** ${joinedTs}  •  **Hesap:** ${createdTs} (${createdDays}g)`
                    ];
                    container.addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.displayAvatarURL({ extension: 'png', size: 256 })))
                    );
                    if (!isUnbanned && BAN_GIF) {
                        container.addMediaGalleryComponents(
                            new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(BAN_GIF))
                        );
                    }
                    container.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`-# ${EMOJIS.ID} ${target.id}  •  ${guild.name}`)
                    );
                    return container;
                };

                // Butonları oluştur
                const row = new ActionRowBuilder<any>()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId(`unban_${target.id}`)
                            .setLabel('Yasağı Kaldır')
                            .setEmoji(EMOJIS.UNLOCK)
                            .setStyle(ButtonStyle.Danger),
                        new ButtonBuilder()
                            .setCustomId(`copy_id_${target.id}`)
                            .setLabel('ID Kopyala')
                            .setEmoji(EMOJIS.ID)
                            .setStyle(ButtonStyle.Secondary)
                    );

                const initContainer = buildBanContainer(false);
                initContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
                initContainer.addActionRowComponents(row);

                const sentMessage = await message.reply({ components: [initContainer], flags: MessageFlags.IsComponentsV2 });

                const collector = sentMessage.createMessageComponentCollector({ time: 3600000 });

                collector.on('collect', async (i: any) => {
                    if (!i.member.permissions.has(PermissionFlagsBits.BanMembers)) {
                        return i.reply({ content: `${EMOJIS.ERROR} Bu butonu kullanmak için yetkiniz yok!`, flags: MessageFlags.Ephemeral });
                    }

                    if (i.customId === `unban_${target.id}`) {
                        try {
                            await guild.members.unban(target.id);

                            const unbannedContainer = buildBanContainer(true);
                            const disabledRow = new ActionRowBuilder<any>()
                                .addComponents(
                                    new ButtonBuilder()
                                        .setCustomId(`unban_${target.id}`)
                                        .setLabel('Yasak Kaldırıldı')
                                        .setEmoji(EMOJIS.SUCCESS)
                                        .setStyle(ButtonStyle.Success)
                                        .setDisabled(true),
                                    new ButtonBuilder()
                                        .setCustomId(`copy_id_${target.id}`)
                                        .setLabel('ID Kopyala')
                                        .setEmoji(EMOJIS.ID)
                                        .setStyle(ButtonStyle.Secondary)
                                );
                            unbannedContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
                            unbannedContainer.addActionRowComponents(disabledRow);

                            await i.update({ components: [unbannedContainer], flags: MessageFlags.IsComponentsV2 });
                        } catch (err: any) {
                            await i.reply({ content: `${EMOJIS.WARN} Yasak kaldırılamadı, belki de zaten kaldırılmış.`, flags: MessageFlags.Ephemeral });
                        }
                    } else if (i.customId === `copy_id_${target.id}`) {
                        await i.reply({ content: `${target.id}`, flags: MessageFlags.Ephemeral });
                    }
                });

                collector.on('end', () => {
                    sentMessage.edit({ components: [] }).catch(() => { });
                });

            } catch (error: any) {
                console.error('Ban hatası:', error);
                const errorGif = 'https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExZWRqem81MnZ3Nnk3NWk5aHExeHFzYm43cWR4Y2cwb3JheDRsZzdraCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o7TKJY7emYrBpUTkQ/giphy.gif';
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle('❌ **Yasaklama Başarısız**')
                    .setDescription('Kullanıcı yasaklanamadı')
                    .addFields(
                        { name: `${EMOJIS.SETTINGS} Hata`, value: `\`${error.message.substring(0, 100)}\``, inline: false }
                    )
                    .setImage(errorGif)
                    .setTimestamp();
                await message.reply({ embeds: [errorEmbed] });
            }
        };

        // 4. Ban Onay Kontrolü
        if (banSettings.ban_confirm) {
            const joinedTime = targetMember ? `<t:${Math.floor(targetMember.joinedTimestamp / 1000)}:R>` : 'Bilinmiyor';
            const createdTime = `<t:${Math.floor(target.createdTimestamp / 1000)}:R>`;

            const confirmRow = new ActionRowBuilder<any>().addComponents(
                new ButtonBuilder().setCustomId('confirm_ban').setLabel('Onayla').setEmoji(EMOJIS.SUCCESS).setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('cancel_ban').setLabel('İptal').setEmoji(EMOJIS.ERROR).setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('confirm_ban_nodelete').setLabel('Mesajları Silme').setEmoji(EMOJIS.CHAT).setStyle(ButtonStyle.Secondary)
            );

            const confirmContainer = new ContainerBuilder()
                .setAccentColor(0xF59E0B)
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### ${EMOJIS.WARN} Yasaklama Onayı\n` +
                                `${EMOJIS.USER} <@${target.id}> (\`${target.username}\`)  •  ${EMOJIS.EDIT} **Sebep:** ${reason}\n` +
                                `${EMOJIS.CALENDAR} **Sunucu:** ${joinedTime}  •  **Hesap:** ${createdTime}`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.displayAvatarURL({ extension: 'png', size: 256 })))
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
                .addActionRowComponents(confirmRow);

            const confirmMsg = await message.reply({ components: [confirmContainer], flags: MessageFlags.IsComponentsV2 });

            const filter = (i: any) => i.user.id === author.id;
            const confirmCollector = confirmMsg.createMessageComponentCollector({ filter, time: 60000 });

            confirmCollector.on('collect', async (i: any) => {
                if (i.customId === 'confirm_ban') {
                    await confirmMsg.delete().catch(() => { });
                    await executeBan(true); // Mesajları sil (varsayılan 7 gün)
                } else if (i.customId === 'confirm_ban_nodelete') {
                    await confirmMsg.delete().catch(() => { });
                    await executeBan(false); // Mesajları silmeden banla
                } else {
                    await confirmMsg.edit({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${EMOJIS.ERROR} **|** Yasaklama işlemi iptal edildi.`)], components: [] }).catch(() => { });
                }
            });

            confirmCollector.on('end', (collected: any) => {
                if (collected.size === 0) {
                    confirmMsg.edit({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${EMOJIS.ERROR} **|** Zamanında cevap verilmediği için yasaklama işlemi iptal edildi.`)], components: [] }).catch(() => { });
                }
            });
        } else {
            await executeBan(true);
        }
    }
};
