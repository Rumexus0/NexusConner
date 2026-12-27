/**
 * OzelOdaHandler — Özel Oda Sistemi
 * 
 * Kullanıcılar belirli ses kanalına girdiğinde kendi adlarına
 * özel bir ses kanalı oluşturur, yönetim paneli gönderir.
 * Odadan herkes çıkınca otomatik silinir.
 */

import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder, ChannelType, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('./databaseHandler');

class OzelOdaHandler {
    client!: any;
    constructor(client: any) {
        this.client = client;
    }

    /**
     * Ses kanalına giriş/çıkışta çalışır
     */
    async handleVoiceStateUpdate(oldState: any, newState: any) {
        // Kullanıcı bir ses kanalına katıldı veya değiştirdi
        if (newState.channelId) {
            await this._handleJoin(newState);
        }

        // Kullanıcı bir ses kanalından ayrıldı (veya başka kanala geçti)
        if (oldState.channelId && oldState.channelId !== newState.channelId) {
            await this._handleLeave(oldState);
        }
    }

    /**
     * Kullanıcı ses kanalına girdiğinde
     */
    async _handleJoin(state: any) {
        try {
            const guild = state.guild;
            const member = state.member;
            if (!member || member.user.bot) return;

            // Bu sunucuda özel oda sistemi kurulu mu?
            const ayar = db.getOzelOdaAyar(guild.id);
            if (!ayar) return;

            // Giriş kanalı mı kontrol et
            if (state.channelId !== ayar.join_channel_id) return;

            // Kullanıcının zaten aktif odası var mı?
            const mevcutOda = db.getOzelOdaByOwner(guild.id, member.id);
            if (mevcutOda) {
                // Varsa o odaya taşı
                const existingChannel = guild.channels.cache.get(mevcutOda.channel_id);
                if (existingChannel) {
                    await member.voice.setChannel(existingChannel).catch(() => {});
                    return;
                } else {
                    // Kanal silinmiş, veritabanından da sil
                    db.deleteOzelOda(mevcutOda.channel_id);
                }
            }

            // Yeni özel oda oluştur
            const voiceChannel = await guild.channels.create({
                name: `<:nc_lock:1586389487762677760> ${member.displayName}`,
                type: ChannelType.GuildVoice,
                parent: ayar.category_id,
                permissionOverwrites: [
                    {
                        id: guild.roles.everyone.id,
                        deny: [PermissionFlagsBits.Connect],
                        allow: [PermissionFlagsBits.ViewChannel]
                    },
                    {
                        id: member.id,
                        allow: [
                            PermissionFlagsBits.Connect,
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.Speak,
                            PermissionFlagsBits.Stream,
                            PermissionFlagsBits.MuteMembers,
                            PermissionFlagsBits.DeafenMembers,
                            PermissionFlagsBits.MoveMembers
                        ]
                    },
                    {
                        id: this.client.user.id,
                        allow: [
                            PermissionFlagsBits.Connect,
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.ManageChannels,
                            PermissionFlagsBits.MoveMembers
                        ]
                    }
                ]
            });

            // Veritabanına kaydet
            db.addOzelOda(voiceChannel.id, guild.id, member.id);

            // Kullanıcıyı yeni odaya taşı
            await member.voice.setChannel(voiceChannel).catch(() => {});

            // Yönetim paneli gönder
            await this._sendControlPanel(voiceChannel, member, guild);

        } catch (error) {
            console.error('Özel oda oluşturma hatası:', error);
        }
    }

    /**
     * Kullanıcı ses kanalından ayrıldığında
     */
    async _handleLeave(state: any) {
        try {
            const guild = state.guild;
            const channelId = state.channelId;

            // Bu kanal özel oda mı?
            const oda = db.getOzelOda(channelId);
            if (!oda) return;

            const channel = guild.channels.cache.get(channelId);
            if (!channel) {
                db.deleteOzelOda(channelId);
                return;
            }

            // Kanalda kimse kalmadıysa sil
            if (channel.members.size === 0) {
                await channel.delete('Özel oda: Herkes ayrıldı').catch(() => {});
                db.deleteOzelOda(channelId);
            }
        } catch (error) {
            console.error('Özel oda ayrılma hatası:', error);
        }
    }

    /**
     * Yönetim paneli embed + butonlar gönder
     */
    async _sendControlPanel(voiceChannel: any, owner: any, guild: any) {
        try {
            const prefix = this.client.config?.bot?.prefix || '.';
            const createdAt = Math.floor(Date.now() / 1000);

            const embed = new EmbedBuilder()
                .setColor(0x2B2D31)
                .setAuthor({
                    name: `${owner.displayName} Kişisinin özel odası`,
                    iconURL: owner.user.displayAvatarURL({ dynamic: true })
                })
                .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }))
                .setDescription([
                    `${EMOJIS.VOICE} **Komutlar:**\n`,
                    `\`${prefix}v kapat\` — Odayı siler`,
                    `\`${prefix}v kilit\` — Odayı kilitler/açar`,
                    `\`${prefix}v isim <isim>\` — Oda ismini değiştirir`,
                    `\`${prefix}v limit <sayı>\` — Kullanıcı limitini ayarlar`,
                    `\`${prefix}v kbps <sayı>\` — Ses kalitesini ayarlar`,
                    `\`${prefix}v ekle&çıkar <@üye>\` — Üyeye giriş izni verir/alır`,
                    `\`${prefix}v ban&unban <@üye>\` — Üyeyi yasaklar/yasağı kaldırır`,
                    `\`${prefix}v kick <@üye>\` — Üyeyi odadan atar`,
                    `\n${EMOJIS.USERS} **Bulunduğun oda:** ${EMOJIS.VOICE} ${owner}`,
                    `<:nc_clock:1586389429524631724> **Açılış Tarihi:** <t:${createdAt}:f>`,
                    `( <t:${createdAt}:R> )`
                ].join('\n'))
                .setFooter({ text: `${guild.name} • Özel Oda Sistemi`, iconURL: guild.iconURL() });

            // Select Menu - Girebilecek üyeler
            const allowSelectRow = new ActionRowBuilder().addComponents(
                new UserSelectMenuBuilder()
                    .setCustomId(`ozeloda_allow_${voiceChannel.id}`)
                    .setPlaceholder('🔓 Odana girebilecek üyeleri seç')
                    .setMinValues(1)
                    .setMaxValues(10)
            );

            // Select Menu - Yasaklama
            const banSelectRow = new ActionRowBuilder().addComponents(
                new UserSelectMenuBuilder()
                    .setCustomId(`ozeloda_ban_${voiceChannel.id}`)
                    .setPlaceholder('🚫 Yasaklamak istediğin üyeyi seç')
                    .setMinValues(1)
                    .setMaxValues(5)
            );

            // Buton Satırı 1
            const buttonRow1 = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`ozeloda_lock_${voiceChannel.id}`)
                    .setLabel('Odayı Kilitle!')
                    .setEmoji(`${EMOJIS.LOCK}`)
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`ozeloda_unlock_${voiceChannel.id}`)
                    .setLabel('Odayı göster!')
                    .setEmoji('👁️')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`ozeloda_kbps_${voiceChannel.id}`)
                    .setLabel('Kbps ayarla!')
                    .setEmoji(`${EMOJIS.VOICE}`)
                    .setStyle(ButtonStyle.Secondary)
            );

            // Buton Satırı 2
            const buttonRow2 = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`ozeloda_rename_${voiceChannel.id}`)
                    .setLabel('İsmini Değiştir!')
                    .setEmoji(`${EMOJIS.EDIT}`)
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`ozeloda_limit_${voiceChannel.id}`)
                    .setLabel('Limitini Değiştir!')
                    .setEmoji(`${EMOJIS.USERS}`)
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`ozeloda_delete_${voiceChannel.id}`)
                    .setLabel('Odayı Sil!')
                    .setEmoji(`${EMOJIS.TRASH}`)
                    .setStyle(ButtonStyle.Danger)
            );

            await voiceChannel.send({
                content: `${owner} Selamm özel odanı bu menüden yönetebiliysin 🥳`,
                embeds: [embed],
                components: [allowSelectRow, banSelectRow, buttonRow1, buttonRow2]
            });

        } catch (error) {
            console.error('Özel oda panel gönderme hatası:', error);
        }
    }

    // ═══════════════════════════════════════════════
    //  ETKİLEŞİM İŞLEYİCİLERİ (BUTON + SELECT MENU)
    // ═══════════════════════════════════════════════

    async handleInteraction(interaction: any) {
        const customId = interaction.customId;

        // Kanal ID'sini çıkar
        const parts = customId.split('_');
        const channelId = parts[parts.length - 1];

        // Oda veritabanından kontrol
        const oda = db.getOzelOda(channelId);
        if (!oda) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu özel oda artık mevcut değil.`, flags: 64 });
        }

        // Sadece oda sahibi mi?
        if (oda.owner_id !== interaction.user.id) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu özel odayı sadece oda sahibi yönetebilir!`, flags: 64 });
        }

        const guild = interaction.guild;
        const channel = guild.channels.cache.get(channelId);
        if (!channel) {
            db.deleteOzelOda(channelId);
            return interaction.reply({ content: `${EMOJIS.ERROR} Özel oda bulunamadı.`, flags: 64 });
        }

        // Select Menu - Üye ekleme
        if (interaction.isUserSelectMenu() && customId.startsWith('ozeloda_allow_')) {
            const users = interaction.values;
            let addedNames = [];
            for (const userId of users) {
                await channel.permissionOverwrites.edit(userId, {
                    Connect: true,
                    ViewChannel: true
                }).catch(() => {});
                const member = guild.members.cache.get(userId);
                if (member) addedNames.push(member.displayName);
            }
            return interaction.reply({ content: `${EMOJIS.SUCCESS} **${addedNames.join(', ')}** odana girebilir!`, flags: 64 });
        }

        // Select Menu - Üye yasaklama
        if (interaction.isUserSelectMenu() && customId.startsWith('ozeloda_ban_')) {
            const users = interaction.values;
            let bannedNames = [];
            for (const userId of users) {
                if (userId === oda.owner_id) continue; // Kendini yasaklayamaz

                await channel.permissionOverwrites.edit(userId, {
                    Connect: false,
                    ViewChannel: false
                }).catch(() => {});

                // Odadaysa at
                const member = guild.members.cache.get(userId);
                if (member && member.voice.channelId === channelId) {
                    await member.voice.disconnect('Özel oda: Yasaklandı').catch(() => {});
                }
                if (member) bannedNames.push(member.displayName);
            }
            return interaction.reply({ content: `${EMOJIS.BAN} **${bannedNames.join(', ')}** odandan yasaklandı!`, flags: 64 });
        }

        // Butonlar
        if (interaction.isButton()) {
            const action = parts.slice(1, -1).join('_'); // ozeloda_lock -> lock

            switch (action) {
                case 'lock': {
                    // Herkese bağlantıyı kapat (zaten kapalı ama görünürlüğü de kapat)
                    await channel.permissionOverwrites.edit(guild.roles.everyone.id, {
                        Connect: false,
                        ViewChannel: false
                    }).catch(() => {});
                    return interaction.reply({ content: `${EMOJIS.LOCK} Odan kilitlendi ve gizlendi! Artık kimse odanı göremez.`, flags: 64 });
                }

                case 'unlock': {
                    // Herkese görünür yap ama connect kapalı kalsın
                    await channel.permissionOverwrites.edit(guild.roles.everyone.id, {
                        Connect: false,
                        ViewChannel: true
                    }).catch(() => {});
                    return interaction.reply({ content: '👁️ Odan artık herkese görünür! Ama girmek için izin gerekiyor.', flags: 64 });
                }

                case 'kbps': {
                    // Modal ile bitrate ayarla
                    const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
                    const modal = new ModalBuilder()
                        .setCustomId(`ozeloda_kbps_modal_${channelId}`)
                        .setTitle('🔊 Kbps Ayarla');

                    const kbpsInput = new TextInputBuilder()
                        .setCustomId('kbps_value')
                        .setLabel('Ses kalitesi (8-384 arası)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('64')
                        .setRequired(true)
                        .setMinLength(1)
                        .setMaxLength(3);

                    modal.addComponents(new ActionRowBuilder().addComponents(kbpsInput));
                    return interaction.showModal(modal);
                }

                case 'rename': {
                    const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
                    const modal = new ModalBuilder()
                        .setCustomId(`ozeloda_rename_modal_${channelId}`)
                        .setTitle('✏️ Oda İsmini Değiştir');

                    const nameInput = new TextInputBuilder()
                        .setCustomId('name_value')
                        .setLabel('Yeni oda ismi')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Benim Odam')
                        .setRequired(true)
                        .setMaxLength(50);

                    modal.addComponents(new ActionRowBuilder().addComponents(nameInput));
                    return interaction.showModal(modal);
                }

                case 'limit': {
                    const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
                    const modal = new ModalBuilder()
                        .setCustomId(`ozeloda_limit_modal_${channelId}`)
                        .setTitle('👥 Kullanıcı Limiti Değiştir');

                    const limitInput = new TextInputBuilder()
                        .setCustomId('limit_value')
                        .setLabel('Kullanıcı limiti (0 = limitsiz, max 99)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('0')
                        .setRequired(true)
                        .setMaxLength(2);

                    modal.addComponents(new ActionRowBuilder().addComponents(limitInput));
                    return interaction.showModal(modal);
                }

                case 'delete': {
                    await channel.delete('Özel oda: Sahip tarafından silindi').catch(() => {});
                    db.deleteOzelOda(channelId);
                    return interaction.reply({ content: `${EMOJIS.TRASH} Özel odan silindi!`, flags: 64 });
                }
            }
        }
    }

    /**
     * Modal submit işleyicisi
     */
    async handleModalSubmit(interaction: any) {
        const customId = interaction.customId;
        const parts = customId.split('_');
        const channelId = parts[parts.length - 1];

        const oda = db.getOzelOda(channelId);
        if (!oda) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu özel oda artık mevcut değil.`, flags: 64 });
        }
        if (oda.owner_id !== interaction.user.id) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu özel odayı sadece oda sahibi yönetebilir!`, flags: 64 });
        }

        const guild = interaction.guild;
        const channel = guild.channels.cache.get(channelId);
        if (!channel) {
            db.deleteOzelOda(channelId);
            return interaction.reply({ content: `${EMOJIS.ERROR} Özel oda bulunamadı.`, flags: 64 });
        }

        // Kbps Modal
        if (customId.startsWith('ozeloda_kbps_modal_')) {
            const kbpsValue = parseInt(interaction.fields.getTextInputValue('kbps_value'));
            if (isNaN(kbpsValue) || kbpsValue < 8 || kbpsValue > 384) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Geçersiz değer! 8-384 arası bir sayı gir.`, flags: 64 });
            }
            await channel.setBitrate(kbpsValue * 1000).catch(() => {});
            return interaction.reply({ content: `${EMOJIS.VOICE} Ses kalitesi **${kbpsValue} kbps** olarak ayarlandı!`, flags: 64 });
        }

        // Rename Modal
        if (customId.startsWith('ozeloda_rename_modal_')) {
            const newName = interaction.fields.getTextInputValue('name_value');
            await channel.setName(newName).catch(() => {});
            return interaction.reply({ content: `${EMOJIS.EDIT} Oda ismi **${newName}** olarak değiştirildi!`, flags: 64 });
        }

        // Limit Modal
        if (customId.startsWith('ozeloda_limit_modal_')) {
            const limitValue = parseInt(interaction.fields.getTextInputValue('limit_value'));
            if (isNaN(limitValue) || limitValue < 0 || limitValue > 99) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Geçersiz değer! 0-99 arası bir sayı gir.`, flags: 64 });
            }
            await channel.setUserLimit(limitValue).catch(() => {});
            return interaction.reply({ content: `<:nc_users:1586389551587266581> Kullanıcı limiti **${limitValue === 0 ? 'Limitsiz' : limitValue}** olarak ayarlandı!`, flags: 64 });
        }
    }

    // ═══════════════════════════════════════════════
    //  PREFIX KOMUT İŞLEYİCİLERİ (.v komutları)
    // ═══════════════════════════════════════════════

    async handlePrefixCommand(message: any, args: any) {
        try {
            if (!message.member.voice.channel) {
                return message.reply(`${EMOJIS.ERROR} Bir ses kanalında olmalısın!`);
            }

            const channelId = message.member.voice.channelId;
            const oda = db.getOzelOda(channelId);
            if (!oda) {
                return message.reply(`${EMOJIS.ERROR} Bulunduğun kanal bir özel oda değil!`);
            }
            if (oda.owner_id !== message.author.id) {
                return message.reply(`${EMOJIS.ERROR} Bu özel odayı sadece oda sahibi yönetebilir!`);
            }

            const guild = message.guild;
            const channel = guild.channels.cache.get(channelId);
            if (!channel) return;

            const subCommand = (args[0] || '').toLowerCase();

            switch (subCommand) {
                case 'kapat': {
                    await channel.delete('Özel oda: Sahip tarafından silindi').catch(() => {});
                    db.deleteOzelOda(channelId);
                    break;
                }

                case 'kilit': {
                    const everyonePerms = channel.permissionOverwrites.cache.get(guild.roles.everyone.id);
                    const isLocked = everyonePerms?.deny?.has(PermissionFlagsBits.ViewChannel);

                    if (isLocked) {
                        await channel.permissionOverwrites.edit(guild.roles.everyone.id, {
                            Connect: false,
                            ViewChannel: true
                        });
                        await message.reply(`${EMOJIS.UNLOCK} Oda kilidi açıldı! (Görünür ama giriş izinli)`);
                    } else {
                        await channel.permissionOverwrites.edit(guild.roles.everyone.id, {
                            Connect: false,
                            ViewChannel: false
                        });
                        await message.reply(`${EMOJIS.LOCK} Oda kilitlendi ve gizlendi!`);
                    }
                    break;
                }

                case 'isim': {
                    const newName = args.slice(1).join(' ');
                    if (!newName) return message.reply(`${EMOJIS.ERROR} Kullanım: \`.v isim <yeni isim>\``);
                    await channel.setName(newName).catch(() => {});
                    await message.reply(`${EMOJIS.EDIT} Oda ismi **${newName}** olarak değiştirildi!`);
                    break;
                }

                case 'limit': {
                    const limit = parseInt(args[1]);
                    if (isNaN(limit) || limit < 0 || limit > 99) return message.reply(`${EMOJIS.ERROR} Kullanım: \`.v limit <0-99>\``);
                    await channel.setUserLimit(limit).catch(() => {});
                    await message.reply(`<:nc_users:1586389551587266581> Kullanıcı limiti **${limit === 0 ? 'Limitsiz' : limit}** olarak ayarlandı!`);
                    break;
                }

                case 'kbps': {
                    const kbps = parseInt(args[1]);
                    if (isNaN(kbps) || kbps < 8 || kbps > 384) return message.reply(`${EMOJIS.ERROR} Kullanım: \`.v kbps <8-384>\``);
                    await channel.setBitrate(kbps * 1000).catch(() => {});
                    await message.reply(`${EMOJIS.VOICE} Ses kalitesi **${kbps} kbps** olarak ayarlandı!`);
                    break;
                }

                case 'ekle&çıkar':
                case 'ekle': {
                    const targetUser = message.mentions.members.first();
                    if (!targetUser) return message.reply(`${EMOJIS.ERROR} Kullanım: \`.v ekle&çıkar @üye\``);

                    const currentPerms = channel.permissionOverwrites.cache.get(targetUser.id);
                    const hasAccess = currentPerms?.allow?.has(PermissionFlagsBits.Connect);

                    if (hasAccess) {
                        await channel.permissionOverwrites.delete(targetUser.id).catch(() => {});
                        await message.reply(`${EMOJIS.ERROR} **${targetUser.displayName}** odana erişimi kaldırıldı!`);
                    } else {
                        await channel.permissionOverwrites.edit(targetUser.id, {
                            Connect: true,
                            ViewChannel: true
                        });
                        await message.reply(`${EMOJIS.SUCCESS} **${targetUser.displayName}** artık odana girebilir!`);
                    }
                    break;
                }

                case 'ban&unban':
                case 'ban': {
                    const targetUser = message.mentions.members.first();
                    if (!targetUser) return message.reply(`${EMOJIS.ERROR} Kullanım: \`.v ban&unban @üye\``);
                    if (targetUser.id === message.author.id) return message.reply('<:nc_error:1586389445400076321> Kendini yasaklayamazsın!');

                    const currentPerms = channel.permissionOverwrites.cache.get(targetUser.id);
                    const isBanned = currentPerms?.deny?.has(PermissionFlagsBits.Connect) && currentPerms?.deny?.has(PermissionFlagsBits.ViewChannel);

                    if (isBanned) {
                        await channel.permissionOverwrites.delete(targetUser.id).catch(() => {});
                        await message.reply(`${EMOJIS.SUCCESS} **${targetUser.displayName}** yasağı kaldırıldı!`);
                    } else {
                        await channel.permissionOverwrites.edit(targetUser.id, {
                            Connect: false,
                            ViewChannel: false
                        });
                        // Odadaysa at
                        if (targetUser.voice.channelId === channelId) {
                            await targetUser.voice.disconnect('Özel oda: Yasaklandı').catch(() => {});
                        }
                        await message.reply(`${EMOJIS.BAN} **${targetUser.displayName}** odandan yasaklandı!`);
                    }
                    break;
                }

                case 'kick': {
                    const targetUser = message.mentions.members.first();
                    if (!targetUser) return message.reply(`${EMOJIS.ERROR} Kullanım: \`.v kick @üye\``);
                    if (targetUser.id === message.author.id) return message.reply('<:nc_error:1586389445400076321> Kendini atamazsın!');

                    if (targetUser.voice.channelId === channelId) {
                        await targetUser.voice.disconnect('Özel oda: Atıldı').catch(() => {});
                        await message.reply(`👢 **${targetUser.displayName}** odandan atıldı!`);
                    } else {
                        await message.reply(`${EMOJIS.ERROR} Bu kullanıcı odanda değil!`);
                    }
                    break;
                }

                default:
                    await message.reply(`${EMOJIS.ERROR} Bilinmeyen alt komut! Kullanılabilir: \`kapat, kilit, isim, limit, kbps, ekle&çıkar, ban&unban, kick\``);
            }
        } catch (error) {
            console.error('Özel oda prefix komut hatası:', error);
            await message.reply(`${EMOJIS.ERROR} İşlem sırasında bir hata oluştu!`).catch(() => {});
        }
    }
}

export = OzelOdaHandler;
