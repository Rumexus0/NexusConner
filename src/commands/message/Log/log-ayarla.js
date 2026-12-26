const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ChannelSelectMenuBuilder, ButtonBuilder, ButtonStyle, ComponentType, PermissionFlagsBits, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

// Log türlerini tanımlıyoruz
const logsMap = {
    // MODERASYON
    ban: { name: 'ban-log', emoji: `${EMOJIS.HAMMER}`, cat: 'mod', get: (g) => db.getBanLogChannel(g)?.log_channel_id, set: (g, c) => db.setBanLogChannel(g, c), del: (g) => db.deleteBanLogChannel(g) },
    mute: { name: 'mute-log', emoji: `${EMOJIS.MUTE}`, cat: 'mod', get: (g) => db.getMuteSettings(g)?.log_channel_id, set: (g, c) => db.setMuteLogChannel(g, c), del: (g) => db.deleteMuteLogChannel(g) },
    jail: { name: 'jail-log', emoji: `${EMOJIS.LOCK}`, cat: 'mod', get: (g) => db.getJailLogChannel(g)?.log_channel_id, set: (g, c) => db.setJailLogChannel(g, c), del: (g) => db.deleteJailLogChannel(g) },
    kick: { name: 'kick-log', emoji: `${EMOJIS.KICK}`, cat: 'mod', get: (g) => db.getKickLogChannel(g)?.log_channel_id, set: (g, c) => db.setKickLogChannel(g, c), del: (g) => db.deleteKickLogChannel(g) },
    mod: { name: 'mod-log', emoji: `${EMOJIS.SHIELD}`, cat: 'mod', get: (g) => db.getModLogChannel(g)?.log_channel_id, set: (g, c) => db.setModLogChannel(g, c), del: (g) => db.deleteModLogChannel(g) },

    // GENEL
    koruma: { name: 'koruma-log', emoji: `${EMOJIS.LOCK}`, cat: 'genel', get: (g) => db.getKorumaSettings(g)?.log_channel_id, set: (g, c) => { db.setKorumaLogChannel(g, c); db.setKorumaEnabled(g, true); }, del: (g) => db.resetKorumaLogChannel(g) },
    ticket: { name: 'ticket-log', emoji: `${EMOJIS.TICKET}`, cat: 'genel', get: (g) => db.getTicketLogChannel(g)?.log_channel_id, set: (g, c) => db.setTicketLogChannel(g, c), del: (g) => db.deleteTicketLogChannel(g) },
    komut: { name: 'komut-log', emoji: '⌨️', cat: 'genel', get: (g) => db.getKomutLogChannel(g)?.log_channel_id, set: (g, c) => db.setKomutLogChannel(g, c), del: (g) => db.deleteKomutLogChannel(g) },
    rol: { name: 'rol-log', emoji: `${EMOJIS.MASK}`, cat: 'genel', get: (g) => db.getRolLogChannel(g)?.log_channel_id, set: (g, c) => db.setRolLogChannel(g, c), del: (g) => db.deleteRolLogChannel(g) },
    uyarı: { name: 'uyarı-log', emoji: `${EMOJIS.WARN}`, cat: 'genel', get: (g) => db.getUyariLogChannel(g)?.log_channel_id, set: (g, c) => { db.setUyariLogChannel(g, c); db.setUyariLogEnabled(g, true); }, del: (g) => db.deleteUyariLogChannel(g) },
    mesaj: { name: 'mesaj-log', emoji: `${EMOJIS.CHAT}`, cat: 'genel', get: (g) => db.getMesajLogChannel(g)?.log_channel_id, set: (g, c) => db.setMesajLogChannel(g, c), del: (g) => db.deleteMesajLogChannel(g) },
    profil: { name: 'profil-log', emoji: `${EMOJIS.USER}`, cat: 'genel', get: (g) => db.getProfilLogChannel(g)?.log_channel_id, set: (g, c) => db.setProfilLogChannel(g, c), del: (g) => db.deleteProfilLogChannel(g) },
    ses: { name: 'ses-log', emoji: '🎙️', cat: 'genel', get: (g) => db.getSesLogChannel(g)?.log_channel_id, set: (g, c) => db.setSesLogChannel(g, c), del: (g) => db.deleteSesLogChannel(g) },
    kanal: { name: 'kanal-log', emoji: `${EMOJIS.FOLDER}`, cat: 'genel', get: (g) => db.getKanalLogChannel(g)?.log_channel_id, set: (g, c) => db.setKanalLogChannel(g, c), del: (g) => db.deleteKanalLogChannel(g) },
    uye: { name: 'üye-log', emoji: '📥', cat: 'genel', get: (g) => db.getUyeLogChannel(g)?.log_channel_id, set: (g, c) => db.setUyeLogChannel(g, c), del: (g) => db.deleteUyeLogChannel(g) },
    otorol: { name: 'otorol-log', emoji: `${EMOJIS.BOT}`, cat: 'genel', get: (g) => db.getOtorolLogChannel(g)?.log_channel_id, set: (g, c) => db.setOtorolLogChannel(g, c), del: (g) => db.deleteOtorolLogChannel(g) },
    durum: { name: 'durum-log', emoji: `${EMOJIS.DOT_GREEN}`, cat: 'genel', get: (g) => db.getDurumLogChannel(g)?.log_channel_id, set: (g, c) => db.setDurumLogChannel(g, c), del: (g) => db.deleteDurumLogChannel(g) },
    tepki: { name: 'tepki-log', emoji: '👍', cat: 'genel', get: (g) => db.getTepkiLogChannel(g)?.log_channel_id, set: (g, c) => db.setTepkiLogChannel(g, c), del: (g) => db.deleteTepkiLogChannel(g) }
};

module.exports = {
    name: 'log-ayarla',
    description: 'Botun tüm log kanallarını ayarlamanızı sağlar.',
    usage: `.log-ayarla`,
    category: 'Ayarlar',
    permissions: ['Administrator'],

    async execute(message, args) {
        const { guild, member, author } = message;

        if (!member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Yönetici** iznine sahip olmalısın!`);
        }

        // Ana menü fonksiyonu (Kompakt 4 sütunlu Components V2 düzeni)
        const generateMainMenu = () => {
            const modEntries = Object.values(logsMap).filter(l => l.cat === 'mod');
            const genelEntries = Object.values(logsMap).filter(l => l.cat === 'genel');

            // 4 sütunlu satırlar halinde grupla
            const buildGrid = (entries, cols = 4) => {
                const rows = [];
                for (let i = 0; i < entries.length; i += cols) {
                    const chunk = entries.slice(i, i + cols).map(log => {
                        const chId = log.get(guild.id);
                        const dot = chId ? EMOJIS.DOT_GREEN : EMOJIS.DOT_RED;
                        const label = log.name.replace(/-log$/, '');
                        const val = chId ? `<#${chId}>` : '`Kapalı`';
                        return `${log.emoji} \`${label}\` ${dot} ${val}`;
                    });
                    rows.push(chunk.join('  │  '));
                }
                return rows.join('\n');
            };

            const selectMenu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('log_select')
                    .setPlaceholder('Ayarlamak istediğiniz log türünü seçin...')
                    .addOptions(
                        Object.keys(logsMap).map(key => ({
                            label: logsMap[key].name,
                            value: key,
                            emoji: logsMap[key].emoji,
                            description: `${logsMap[key].name} kanalını ayarlayın veya sıfırlayın.`
                        }))
                    )
            );

            const buttonRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('log_main_refresh')
                    .setLabel('Güncelle')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji(`${EMOJIS.REFRESH}`),
                new ButtonBuilder()
                    .setCustomId('log_main_auto_setup')
                    .setLabel('Kanalları Kur')
                    .setStyle(ButtonStyle.Primary)
                    .setEmoji(`${EMOJIS.PLUS}`),
                new ButtonBuilder()
                    .setCustomId('log_main_remove')
                    .setLabel('Logları Kaldır')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji(`${EMOJIS.TRASH}`)
            );

            const container = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `### ${EMOJIS.SETTINGS} ${guild.name} — Log Paneli\n` +
                        `${EMOJIS.SHIELD} **Moderasyon Logları**\n${buildGrid(modEntries, 4)}\n\n` +
                        `${EMOJIS.LIST} **Genel Loglar**\n${buildGrid(genelEntries, 4)}\n` +
                        `-# ${EMOJIS.USER} ${author.tag}  •  ${EMOJIS.CLOCK} ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
                .addActionRowComponents(selectMenu)
                .addActionRowComponents(buttonRow);

            return { content: null, embeds: [], components: [container], flags: MessageFlags.IsComponentsV2 };
        };

        const msg = await message.reply(generateMainMenu());

        // Collector oluştur
        const collector = msg.createMessageComponentCollector({
            filter: i => i.user.id === author.id,
            time: 300000 // 5 dakika
        });

        collector.on('collect', async (interaction) => {
            if (interaction.isStringSelectMenu() && interaction.customId === 'log_select') {
                const selectedKey = interaction.values[0];
                const logData = logsMap[selectedKey];

                const channelSelect = new ActionRowBuilder().addComponents(
                    new ChannelSelectMenuBuilder()
                        .setCustomId(`log_channel_${selectedKey}`)
                        .setPlaceholder(`# ${logData.name} kanalını seçin...`)
                        .addChannelTypes(0) // Sadece yazı kanalları (GUILD_TEXT)
                );

                const buttons = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`log_disable_${selectedKey}`)
                        .setLabel('Deaktif Et')
                        .setStyle(ButtonStyle.Danger)
                        .setEmoji(`${EMOJIS.TRASH}`),
                    new ButtonBuilder()
                        .setCustomId('log_back')
                        .setLabel('Geri Dön')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji('↩️')
                );

                const setupEmbed = new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle(`⚙️ ${logData.emoji} ${logData.name} Ayarı`)
                    .setDescription(`Lütfen aşağıdaki menüden **${logData.name}** için bir kanal seçin.\n\nKapatmak isterseniz **Deaktif Et** butonuna basabilirsiniz.`)
                    .setFooter({ text: `Ayar: ${logData.name}` });

                await interaction.update({ embeds: [setupEmbed], components: [channelSelect, buttons] });
            }

            else if (interaction.isChannelSelectMenu() && interaction.customId.startsWith('log_channel_')) {
                const selectedKey = interaction.customId.split('_')[2];
                const channelId = interaction.values[0];
                const logData = logsMap[selectedKey];

                try {
                    logData.set(guild.id, channelId);
                    await interaction.update(generateMainMenu());

                    interaction.followUp({ content: `${EMOJIS.SUCCESS} **${logData.name}** başarıyla <#${channelId}> olarak ayarlandı.`, flags: MessageFlags.Ephemeral });
                } catch (error) {
                    console.error('Log ayarlama hatası:', error);
                    interaction.followUp({ content: `${EMOJIS.ERROR} Ayar kaydedilirken bir hata oluştu.`, flags: MessageFlags.Ephemeral });
                }
            }

            else if (interaction.isStringSelectMenu() && interaction.customId === 'log_remove_execute') {
                const selectedKey = interaction.values[0];
                
                try {
                    await interaction.update({ content: `${EMOJIS.LOADING} İşlem yapılıyor, kanallar siliniyor...`, embeds: [], components: [] });

                    if (selectedKey === 'all_logs') {
                        const activeLogs = Object.keys(logsMap).filter(k => logsMap[k].get(guild.id));
                        let deletedCount = 0;
                        for (const key of activeLogs) {
                            const channelId = logsMap[key].get(guild.id);
                            if (channelId) {
                                const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
                                if (channel) await channel.delete().catch(() => {});
                                deletedCount++;
                            }
                            logsMap[key].del(guild.id);
                        }
                        await interaction.followUp({ content: `${EMOJIS.SUCCESS} **Tüm loglar** deaktif edildi ve **${deletedCount}** kanal silindi.`, flags: MessageFlags.Ephemeral });
                    } else {
                        const logData = logsMap[selectedKey];
                        const channelId = logData.get(guild.id);
                        if (channelId) {
                            const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
                            if (channel) await channel.delete().catch(() => {});
                        }
                        logData.del(guild.id);
                        await interaction.followUp({ content: `${EMOJIS.SUCCESS} **${logData.name}** kanalı silindi ve sistemden kaldırıldı.`, flags: MessageFlags.Ephemeral });
                    }
                    await msg.edit({ content: '', ...generateMainMenu() });
                } catch (error) {
                    console.error('Log kaldırma hatası:', error);
                    await interaction.followUp({ content: `${EMOJIS.ERROR} Log(lar) silinirken bir hata oluştu.`, flags: MessageFlags.Ephemeral });
                }
            }

            else if (interaction.isButton()) {
                if (interaction.customId === 'log_main_refresh') {
                    await interaction.update(generateMainMenu());
                }
                
                else if (interaction.customId === 'log_main_auto_setup') {
                    await interaction.deferUpdate();
                    try {
                        const category = await guild.channels.create({
                            name: '📋 Sunucu Logları',
                            type: 4, // GuildCategory
                            permissionOverwrites: [
                                {
                                    id: guild.roles.everyone.id,
                                    deny: [PermissionFlagsBits.ViewChannel]
                                }
                            ]
                        });

                        for (const key in logsMap) {
                            const log = logsMap[key];
                            const channel = await guild.channels.create({
                                name: log.name,
                                type: 0, // GuildText
                                parent: category.id
                            });
                            log.set(guild.id, channel.id);
                        }

                        await msg.edit(generateMainMenu());
                        interaction.followUp({ content: `${EMOJIS.SUCCESS} Bütün log kanalları özel bir kategori altında otomatik olarak kuruldu!`, flags: MessageFlags.Ephemeral });
                    } catch (error) {
                        console.error('Otomatik kurulum hatası:', error);
                        interaction.followUp({ content: `${EMOJIS.ERROR} Log kanalları kurulurken bir hata oluştu. Lütfen botun "Kanalları Yönet" yetkisi olduğundan emin olun.`, flags: MessageFlags.Ephemeral });
                    }
                }
                
                else if (interaction.customId === 'log_main_remove') {
                    const activeLogs = Object.keys(logsMap).filter(k => logsMap[k].get(guild.id));
                    if (activeLogs.length === 0) return interaction.reply({ content: '❌ Şu anda aktif olan hiçbir log kanalı bulunmuyor.', flags: MessageFlags.Ephemeral });

                    const removeOptions = activeLogs.map(k => ({
                        label: logsMap[k].name,
                        value: k,
                        emoji: logsMap[k].emoji
                    }));

                    if (activeLogs.length > 1) {
                        removeOptions.unshift({
                            label: 'Tüm Log Kanallarını Sil',
                            value: 'all_logs',
                            emoji: '💥',
                            description: 'Sistemdeki logları deaktif eder ve kanallarını siler.'
                        });
                    }

                    const removeSelect = new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder()
                            .setCustomId('log_remove_execute')
                            .setPlaceholder('Kaldırmak istediğiniz logu seçin...')
                            .addOptions(removeOptions)
                    );

                    const backButtonRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId('log_back')
                            .setLabel('Geri Dön')
                            .setStyle(ButtonStyle.Secondary)
                            .setEmoji('↩️')
                    );

                    const removeEmbed = new EmbedBuilder()
                        .setColor(0xED4245)
                        .setTitle('🗑️ Log Kaldırma Menüsü')
                        .setDescription('Sistemden tamamen kaldırmak istediğiniz log kanalını aşağıdaki menüden seçin.')
                        .setFooter({ text: 'İptal etmek için Geri Dön butonuna basabilirsiniz.' });

                    await interaction.update({ embeds: [removeEmbed], components: [removeSelect, backButtonRow] });
                }
                
                else if (interaction.customId.startsWith('log_disable_')) {
                    const selectedKey = interaction.customId.split('_')[2];
                    const logData = logsMap[selectedKey];

                    try {
                        logData.del(guild.id);
                        await interaction.update({ content: '', ...generateMainMenu() });

                        interaction.followUp({ content: `${EMOJIS.TRASH} **${logData.name}** kanalı silindi ve deaktif edildi.`, flags: MessageFlags.Ephemeral });
                    } catch (error) {
                        console.error('Log silme hatası:', error);
                        interaction.followUp({ content: `${EMOJIS.ERROR} Ayar silinirken bir hata oluştu.`, flags: MessageFlags.Ephemeral });
                    }
                }

                else if (interaction.customId === 'log_back') {
                    await interaction.update(generateMainMenu());
                }
            }
        });

        collector.on('end', () => {
            msg.edit({ components: [] }).catch(() => { });
        });
    }
};
