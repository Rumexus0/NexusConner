import { EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'kick',
    description: 'Bir kullanıcıyı sunucudan atar',
    usage: `.kick [@kullanıcı/id] <sebep>`,
    category: 'moderasyon',
    aliases: ['at', 'çıkar'],

    async execute(message: any, args: any) {
        const { guild, author, member } = message;

        // Ayarları çekelim
        const kickSettings = db.getKickSettings(guild.id);
        const requiredRole = kickSettings.kick_role_id;

        // Yetki kontrolü (Admin VEYA belirtilen rol VEYA Üyeleri At yetkisi)
        let allowedUsers = [];
        try { allowedUsers = JSON.parse(kickSettings.kick_users || '[]'); } catch(e) {}

        const hasPermission = member.permissions.has(PermissionFlagsBits.Administrator) ||
                              member.permissions.has(PermissionFlagsBits.KickMembers) ||
                              (requiredRole && member.roles.cache.has(requiredRole)) ||
                              allowedUsers.includes(member.id);

        if (!hasPermission) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için gerekli yetkiye sahip değilsin!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Botun yetkisi kontrolü
        if (!guild.members.me.permissions.has(PermissionFlagsBits.KickMembers)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Botun **Üyeleri At** yetkisi yok!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Yardım / Ayarlar menüsü
        if (args.length === 0 || args[0] === 'yardım') {
            const prefix = message.prefix || '.';

            const buildEmbed = () => {
                const settings = db.getKickSettings(guild.id);

                let kickLogChannel = 'Kapalı';
                let kickLogIcon = '<:offline:1522216383033774130>';
                if (settings.kick_log_channel) {
                    kickLogChannel = `<#${settings.kick_log_channel}>`;
                    kickLogIcon = '<:online:1522213448765935766>';
                }

                const gifStatus = settings.kick_gif_url ? '<:online:1522213448765935766> (Özel)' : '<:offline:1522216383033774130> (Standart)';
                const roleStatus = settings.kick_role_id ? `<:online:1522213448765935766> <@&${settings.kick_role_id}>` : '<:offline:1522216383033774130> (Ayarlı Değil)';
                
                let durationFormatted = '1 Saat';
                if (settings.kick_limit_duration) {
                    const msValue = settings.kick_limit_duration * 1000;
                    durationFormatted = require('ms')(msValue, { long: true })
                        .replace(/hours?/g, 'Saat')
                        .replace(/minutes?/g, 'Dakika')
                        .replace(/seconds?/g, 'Saniye')
                        .replace(/days?/g, 'Gün');
                }
                const limitStatus = settings.kick_limit > 0 ? `<:online:1522213448765935766> ${settings.kick_limit} kick (${durationFormatted})` : '<:offline:1522216383033774130> (Ayarlı Değil)';

                return new EmbedBuilder()
                    .setColor(0x2B2D31)
                    .setDescription(`
<:kick:1522955860316393643> **Sunucudan Atma:**
• ${prefix}kick @Kullanıcı [sebep]
• ${prefix}kick ID [sebep]

⚙️ **Ayarlar:**
• 🖼️ Kick Gif: ${gifStatus}
• <:staff:1521966612226248734> Kick Yetkili: ${roleStatus}
• <:metin_kanallari:1522213242338934916> Kick Log: ${kickLogIcon} ${kickLogChannel}
• <:timer:1521966586091667646> Kick Limit: ${limitStatus}
                    `)
                    .setThumbnail(settings.kick_gif_url || 'https://media.tenor.com/r9PEqllm6YMAAAAd/connor-rk800.gif');
            };

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('kick_settings_menu')
                .setPlaceholder('⚙️ Kick ayarlarını yapılandırmak için seçin')
                .addOptions([
                    { label: 'Kick Gif', description: 'Atma görselini özelleştirir', value: 'set_gif', emoji: '<:nc_image:1586395793990881430>' },
                    { label: 'Kick Yetkili Rol', description: 'Kick yetkilisi rolünü ayarlar', value: 'set_role', emoji: '<:staff:1521966612226248734>' },
                    { label: 'Kick Log', description: 'Kick log kanalını ayarlar', value: 'set_log', emoji: '<:metin_kanallari:1522213242338934916>' },
                    { label: 'Kick Limit', description: 'Sunucudaki kick limitini ayarlar', value: 'set_limit', emoji: '<:timer:1521966586091667646>' }
                ]);

            const row1 = new ActionRowBuilder<any>().addComponents(selectMenu);

            const msg = await message.reply({ embeds: [buildEmbed()], components: [row1] });

            const filter = (i: any) => i.user.id === message.author.id;
            const collector = msg.createMessageComponentCollector({ filter, time: 120_000 });

            collector.on('collect', async (i: any) => {
                if (!i.isStringSelectMenu()) return;
                const selected = i.values[0];

                switch (selected) {
                    case 'set_gif': {
                        const modal = new ModalBuilder()
                            .setCustomId(`kick_modal_gif_${i.id}`)
                            .setTitle('🔤 Kick Gif Ayarla');
                        const input = new TextInputBuilder()
                            .setCustomId('kick_gif_value')
                            .setLabel('Gif URL (sil yazarak standart yap)')
                            .setPlaceholder('https://...')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);
                        modal.addComponents(new ActionRowBuilder<any>().addComponents(input));
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `kick_modal_gif_${i.id}` });
                            const val = submit.fields.getTextInputValue('kick_gif_value').trim();
                            if (val.toLowerCase() === 'sil') {
                                db.updateKickSetting(guild.id, 'kick_gif_url', null);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Kick Gif **standart** olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                            } else {
                                db.updateKickSetting(guild.id, 'kick_gif_url', val);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Kick Gif başarıyla ayarlandı!`, flags: MessageFlags.Ephemeral });
                            }
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e) { }
                        break;
                    }
                    case 'set_role': {
                        const modal = new ModalBuilder()
                            .setCustomId(`kick_modal_role_${i.id}`)
                            .setTitle('🛠️ Kick Yetkili Rolü Ayarla');
                        const input = new TextInputBuilder()
                            .setCustomId('kick_role_value')
                            .setLabel('Rol ID (sil yazarak kaldır)')
                            .setPlaceholder('123456789012345678')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);
                        modal.addComponents(new ActionRowBuilder<any>().addComponents(input));
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `kick_modal_role_${i.id}` });
                            const val = submit.fields.getTextInputValue('kick_role_value').trim();
                            if (val.toLowerCase() === 'sil') {
                                db.updateKickSetting(guild.id, 'kick_role_id', null);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Kick yetkili rolü **kaldırıldı**!`, flags: MessageFlags.Ephemeral });
                            } else {
                                const role = guild.roles.cache.get(val);
                                if (!role) return submit.reply({ content: `${EMOJIS.ERROR} Rol bulunamadı!`, flags: MessageFlags.Ephemeral });
                                db.updateKickSetting(guild.id, 'kick_role_id', val);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Kick yetkili rolü <@&${val}> olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                            }
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e) { }
                        break;
                    }
                    case 'set_log': {
                        const modal = new ModalBuilder()
                            .setCustomId(`kick_modal_log_${i.id}`)
                            .setTitle('🔒 Kick Log Kanalı Ayarla');
                        const input = new TextInputBuilder()
                            .setCustomId('kick_log_value')
                            .setLabel('Log kanal ID (sil yazarak kaldır)')
                            .setPlaceholder('123456789012345678')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);
                        modal.addComponents(new ActionRowBuilder<any>().addComponents(input));
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `kick_modal_log_${i.id}` });
                            const val = submit.fields.getTextInputValue('kick_log_value').trim();
                            if (val.toLowerCase() === 'sil') {
                                db.updateKickSetting(guild.id, 'kick_log_channel', null);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Kick log kanalı **kaldırıldı**!`, flags: MessageFlags.Ephemeral });
                            } else {
                                const channel = guild.channels.cache.get(val);
                                if (!channel) return submit.reply({ content: `${EMOJIS.ERROR} Kanal bulunamadı!`, flags: MessageFlags.Ephemeral });
                                db.updateKickSetting(guild.id, 'kick_log_channel', val);
                                await submit.reply({ content: `${EMOJIS.SUCCESS} Kick log kanalı <#${val}> olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                            }
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e) { }
                        break;
                    }
                    case 'set_limit': {
                        const modal = new ModalBuilder()
                            .setCustomId(`kick_modal_limit_${i.id}`)
                            .setTitle('⏱️ Kick Limiti');
                        
                        const limitInput = new TextInputBuilder()
                            .setCustomId('kick_limit_value')
                            .setLabel('Kick Miktarını Gir')
                            .setPlaceholder('Limit kaç olsun')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);

                        const durationInput = new TextInputBuilder()
                            .setCustomId('kick_limit_duration')
                            .setLabel('Süreyi Gir (1 Saat 3 Dakika vs.)')
                            .setPlaceholder('Limit süresi')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true);

                        modal.addComponents(
                            new ActionRowBuilder<any>().addComponents(limitInput),
                            new ActionRowBuilder<any>().addComponents(durationInput)
                        );
                        await i.showModal(modal);

                        try {
                            const submit = await i.awaitModalSubmit({ time: 60_000, filter: (m: any) => m.customId === `kick_modal_limit_${i.id}` });
                            const limitValStr = submit.fields.getTextInputValue('kick_limit_value');
                            const limitVal = parseInt(limitValStr);
                            const durValStr = submit.fields.getTextInputValue('kick_limit_duration');
                            
                            if (isNaN(limitVal) || limitVal < 0) {
                                return submit.reply({ content: `${EMOJIS.ERROR} Geçerli bir miktar girin!`, flags: 64 });
                            }

                            const ms = require('ms');
                            let parsedStr = durValStr.toLowerCase()
                                .replace(/saat/g, 'h').replace(/dakika/g, 'm').replace(/saniye/g, 's')
                                .replace(/gün/g, 'd').replace(/hafta/g, 'w');
                            parsedStr = parsedStr.replace(/\s+/g, '');
                            const parsedMs = ms(parsedStr);

                            if (!parsedMs) {
                                return submit.reply({ content: `${EMOJIS.ERROR} Lütfen geçerli bir süre girin (Örn: 1 saat, 30 dakika)`, flags: 64 });
                            }
                            
                            const durationSeconds = Math.floor(parsedMs / 1000);

                            db.updateKickSetting(guild.id, 'kick_limit', limitVal);
                            db.updateKickSetting(guild.id, 'kick_limit_duration', durationSeconds);
                            
                            await submit.reply({ content: `<:nc_success:1586389522743164950> Kick limiti **${limitVal === 0 ? 'kapatıldı' : `${limitVal} kick / ${durValStr} olarak ayarlandı`}**!`, flags: MessageFlags.Ephemeral });
                            await msg.edit({ embeds: [buildEmbed()] }).catch(() => { });
                        } catch (e) { }
                        break;
                    }
                }
                
                // Menüyü sıfırla
                await i.message.edit({ components: [new ActionRowBuilder<any>().addComponents(
                    StringSelectMenuBuilder.from(i.component).setOptions(i.component.options.map((opt: any) => ({...opt, default: false})))
                )]}).catch(() => {});
            });

            return;
        }

        // ================= KICK İŞLEMİ =================
        const targetId = args[0].replace(/[<@!>]/g, '');
        const reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';
        let target;

        try {
            target = await guild.members.fetch(targetId).catch(() => null);
            if (!target) {
                return message.reply({ content: `${EMOJIS.ERROR} Kullanıcı bulunamadı!` });
            }
        } catch (error) {
            return message.reply({ content: `${EMOJIS.ERROR} Geçersiz ID veya kullanıcı!` });
        }

        // Korumalar
        if (target.id === message.author.id) return message.reply({ content: '<:nc_error:1586389445400076321> Kendini atamazsın!' });
        if (target.id === guild.members.me.id) return message.reply({ content: '<:nc_error:1586389445400076321> Beni atamazsın!' });
        if (target.roles.highest.position >= member.roles.highest.position && message.author.id !== guild.ownerId) {
            return message.reply({ content: `${EMOJIS.ERROR} Senden üstün veya aynı yetkide birini atamazsın!` });
        }
        if (target.roles.highest.position >= guild.members.me.roles.highest.position) {
            return message.reply({ content: `${EMOJIS.ERROR} Botun yetkisi bu kullanıcıyı atmaya yetmiyor!` });
        }

        // Limit kontrolü
        if (kickSettings.kick_limit > 0 && !member.permissions.has(PermissionFlagsBits.Administrator)) {
            try {
                const limitDurationSeconds = kickSettings.kick_limit_duration || 3600;
                const row = db.db.prepare(`
                    SELECT COUNT(*) as cnt FROM kick_logs
                    WHERE guild_id = ? AND moderator_id = ? 
                    AND created_at >= datetime('now', '-' || ? || ' seconds')
                `).get(guild.id, author.id, limitDurationSeconds);

                if (row && row.cnt >= kickSettings.kick_limit) {
                    const ms = require('ms');
                    const durStr = ms(limitDurationSeconds * 1000, { long: true })
                        .replace(/hours?/g, 'saat').replace(/minutes?/g, 'dakika')
                        .replace(/seconds?/g, 'saniye');
                    
                    return message.reply({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${EMOJIS.ERROR} **|** Kick limitinize ulaştınız! (Son **${durStr}** içinde en fazla **${kickSettings.kick_limit}** kişi atabilirsiniz)`)] });
                }
            } catch (e) {
                console.error("Kick limit kontrol hatası: ", e);
            }
        }

        // Kullanıcıyı at
        try {
            // Kullanıcıya DM atma eklenebilir
            try {
                await target.send(`**${guild.name}** sunucusundan atıldınız.\nSebep: \`${reason}\``);
            } catch (e) { }

            await target.kick(`Mod: ${author.tag} | Sebep: ${reason}`);

            // DB'ye log kaydı
            db.addKickLog(guild.id, target.id, target.user.tag, author.id, author.tag, reason);

            // Kompakt Components V2 başarı kartı
            const kickContainer = new ContainerBuilder()
                .setAccentColor(0xEA580C)
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### ${EMOJIS.HAMMER} Üye Atıldı\n` +
                                `${EMOJIS.USER} <@${target.id}> (\`${target.user.username}\`)  •  ${EMOJIS.SHIELD} ${author}\n` +
                                `${EMOJIS.EDIT} **Sebep:** ${reason}`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.user.displayAvatarURL({ extension: 'png', size: 256 })))
                );
            if (kickSettings.kick_gif_url) {
                kickContainer.addMediaGalleryComponents(
                    new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(kickSettings.kick_gif_url))
                );
            }
            kickContainer.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# ${EMOJIS.ID} ${target.id}  •  ${guild.name}`)
            );

            await message.reply({ components: [kickContainer], flags: MessageFlags.IsComponentsV2 });

            // Mod Log
            if (kickSettings.kick_log_channel) {
                const logChannel = guild.channels.cache.get(kickSettings.kick_log_channel);
                if (logChannel) {
                    const logContainer = new ContainerBuilder()
                        .setAccentColor(0xEA580C)
                        .addSectionComponents(
                            new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(
                                        `### ${EMOJIS.HAMMER} Üye Atıldı\n` +
                                        `${EMOJIS.USER} ${target} (\`${target.id}\`)  •  ${EMOJIS.SHIELD} ${author}\n` +
                                        `${EMOJIS.EDIT} **Sebep:** ${reason}`
                                    )
                                )
                                .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.user.displayAvatarURL({ extension: 'png', size: 256 })))
                        );

                    const webhookLogger = require('../../../utils/webhookLogger');
                    await webhookLogger.send(guild, logChannel.id, 'moderasyon', { components: [logContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                }
            }

        } catch (error) {
            console.error('Kick atılırken hata:', error);
            message.reply({ content: `${EMOJIS.ERROR} Kullanıcı atılırken bir hata oluştu.` });
        }
    }
};