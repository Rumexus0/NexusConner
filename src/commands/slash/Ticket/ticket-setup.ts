

import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, ChannelType, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import ticketDb = require('../../../handlers/ticketHandler');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('ticket')
        .setDescription('Ticket sistemini yönet')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(sub =>
            sub.setName('setup')
                .setDescription('Yeni bir ticket paneli oluştur')
                .addChannelOption(opt =>
                    opt.setName('kanal')
                        .setDescription('Panelin gönderileceği kanal')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildText))
                .addStringOption(opt =>
                    opt.setName('başlık')
                        .setDescription('Panel başlığı')
                        .setRequired(false))
                .addStringOption(opt =>
                    opt.setName('açıklama')
                        .setDescription('Panel açıklaması')
                        .setRequired(false))
                .addRoleOption(opt =>
                    opt.setName('yetkili-rol')
                        .setDescription('Ticket yetkilisi rolü')
                        .setRequired(false))
                .addChannelOption(opt =>
                    opt.setName('log-kanal')
                        .setDescription('Ticket log kanalı')
                        .setRequired(false)
                        .addChannelTypes(ChannelType.GuildText))
                .addChannelOption(opt =>
                    opt.setName('transcript-kanal')
                        .setDescription('Transcript kanalı')
                        .setRequired(false)
                        .addChannelTypes(ChannelType.GuildText))
                .addChannelOption(opt =>
                    opt.setName('kategori')
                        .setDescription('Ticket kanallarının oluşturulacağı Discord kategorisi')
                        .setRequired(false)
                        .addChannelTypes(ChannelType.GuildCategory))
                .addIntegerOption(opt =>
                    opt.setName('max-ticket')
                        .setDescription('Kullanıcı başına max açık ticket (varsayılan: 1)')
                        .setRequired(false)
                        .setMinValue(1)
                        .setMaxValue(5))
                .addStringOption(opt =>
                    opt.setName('renk')
                        .setDescription('Embed rengi (hex: #5865F2)')
                        .setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('kategori-ekle')
                .setDescription('Panele yeni bir ticket kategorisi ekle')
                .addIntegerOption(opt =>
                    opt.setName('panel-id')
                        .setDescription('Panel ID (setup sonrası verilen numara)')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('isim')
                        .setDescription('Kategori adı')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('açıklama')
                        .setDescription('Kategori açıklaması')
                        .setRequired(false))
                .addStringOption(opt =>
                    opt.setName('emoji')
                        .setDescription('Kategori emojisi')
                        .setRequired(false))
                .addRoleOption(opt =>
                    opt.setName('yetkili-rol')
                        .setDescription('Bu kategoriye özel yetkili rolü')
                        .setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('panel-gönder')
                .setDescription('Hazırlanan paneli kanala gönder')
                .addIntegerOption(opt =>
                    opt.setName('panel-id')
                        .setDescription('Panel ID')
                        .setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('paneller')
                .setDescription('Sunucudaki tüm ticket panellerini listele')
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Bir ticket panelini sil')
                .addIntegerOption(opt =>
                    opt.setName('panel-id')
                        .setDescription('Silinecek panel ID')
                        .setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('kara-liste')
                .setDescription('Kullanıcıyı ticket kara listesine ekle/çıkar')
                .addUserOption(opt =>
                    opt.setName('kullanıcı')
                        .setDescription('Hedef kullanıcı')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('işlem')
                        .setDescription('Ekle veya çıkar')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Ekle', value: 'add' },
                            { name: 'Çıkar', value: 'remove' }
                        ))
                .addStringOption(opt =>
                    opt.setName('sebep')
                        .setDescription('Kara listeye ekleme sebebi')
                        .setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('istatistik')
                .setDescription('Ticket istatistiklerini görüntüle')
        ),

    async execute(interaction: any) {
        const sub = interaction.options.getSubcommand();

        // ═══════════════════════════════════════════
        // SETUP — Yeni panel oluştur
        // ═══════════════════════════════════════════
        if (sub === 'setup') {
            const channel = interaction.options.getChannel('kanal');
            const title = interaction.options.getString('başlık') || 'Destek Merkezi';
            const description = interaction.options.getString('açıklama') || `Destek talebi oluşturmak için aşağıdaki menüden bir kategori seçin veya ${EMOJIS.CHAT} butonuna tıklayın.`;
            const staffRole = interaction.options.getRole('yetkili-rol');
            const logChannel = interaction.options.getChannel('log-kanal');
            const transcriptChannel = interaction.options.getChannel('transcript-kanal');
            const category = interaction.options.getChannel('kategori');
            const maxTickets = interaction.options.getInteger('max-ticket') || 1;
            const color = interaction.options.getString('renk') || '#5865F2';

            try {
                const panelId = ticketDb.createPanel(interaction.guild.id, channel.id, {
                    panelName: title,
                    panelDescription: description,
                    panelColor: color,
                    staffRoleId: staffRole?.id || null,
                    logChannelId: logChannel?.id || null,
                    transcriptChannelId: transcriptChannel?.id || null,
                    categoryId: category?.id || null,
                    maxOpenTickets: maxTickets
                });

                // Varsayılan "Genel Destek" kategorisini otomatik ekle
                ticketDb.addCategory(panelId, interaction.guild.id, 'Genel Destek', {
                    description: 'Genel destek talebi',
                    emoji: `${EMOJIS.CHAT}`
                });

                const embed = new EmbedBuilder()
                    .setColor('#57F287')
                    .setTitle('✅ Ticket Paneli Oluşturuldu')
                    .setDescription([
                        `**Panel ID:** \`${panelId}\``,
                        `**Başlık:** ${title}`,
                        `**Kanal:** ${channel}`,
                        `**Yetkili Rolü:** ${staffRole || 'Ayarlanmadı'}`,
                        `**Log Kanalı:** ${logChannel || 'Ayarlanmadı'}`,
                        `**Transcript Kanalı:** ${transcriptChannel || 'Ayarlanmadı'}`,
                        `**Kategori:** ${category || 'Ayarlanmadı'}`,
                        `**Max Ticket:** ${maxTickets}`,
                        '',
                        `> ${EMOJIS.LIST} Varsayılan "Genel Destek" kategorisi otomatik eklendi.`,
                        `> ${EMOJIS.FOLDER} Daha fazla kategori eklemek için: \`/ticket kategori-ekle\``,
                        '> 📤 Paneli göndermek için: `/ticket panel-gönder`'
                    ].join('\n'))
                    .setTimestamp();

                await interaction.reply({ embeds: [embed], flags: 64 });

            } catch (error) {
                console.error('Panel oluşturma hatası:', error);
                await interaction.reply({ content: `${EMOJIS.ERROR} Panel oluşturulurken bir hata oluştu.`, flags: 64 });
            }
        }

        // ═══════════════════════════════════════════
        // KATEGORİ EKLE
        // ═══════════════════════════════════════════
        else if (sub === 'kategori-ekle') {
            const panelId = interaction.options.getInteger('panel-id');
            const name = interaction.options.getString('isim');
            const description = interaction.options.getString('açıklama');
            const emoji = interaction.options.getString('emoji') || '<:nc_inbox:1586817924109180988>';
            const staffRole = interaction.options.getRole('yetkili-rol');

            const panel = ticketDb.getPanel(panelId);
            if (!panel || panel.guild_id !== interaction.guild.id) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bu ID ile bir panel bulunamadı.`, flags: 64 });
            }

            const categories = ticketDb.getCategories(panelId);
            if (categories.length >= 25) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bir panelde en fazla 25 kategori olabilir.`, flags: 64 });
            }

            const catId = ticketDb.addCategory(panelId, interaction.guild.id, name, {
                description,
                emoji,
                staffRoleId: staffRole?.id
            });

            const embed = new EmbedBuilder()
                .setColor('#57F287')
                .setTitle('✅ Kategori Eklendi')
                .setDescription([
                    `**Kategori ID:** \`${catId}\``,
                    `**İsim:** ${emoji} ${name}`,
                    `**Açıklama:** ${description || 'Belirtilmedi'}`,
                    `**Yetkili Rolü:** ${staffRole || 'Panel varsayılanı'}`,
                    `**Panel:** \`#${panelId}\` — ${panel.panel_name}`,
                    '',
                    `> Toplam kategori: **${categories.length + 1}**`
                ].join('\n'))
                .setTimestamp();

            await interaction.reply({ embeds: [embed], flags: 64 });
        }

        // ═══════════════════════════════════════════
        // PANEL GÖNDER — Kanala embed + buton/menü gönder
        // ═══════════════════════════════════════════
        else if (sub === 'panel-gönder') {
            const panelId = interaction.options.getInteger('panel-id');
            const panel = ticketDb.getPanel(panelId);

            if (!panel || panel.guild_id !== interaction.guild.id) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bu ID ile bir panel bulunamadı.`, flags: 64 });
            }

            const categories = ticketDb.getCategories(panelId);
            if (categories.length === 0) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bu panelde henüz kategori yok. Önce \`/ticket kategori-ekle\` kullanın.`, flags: 64 });
            }

            const channel = interaction.guild.channels.cache.get(panel.channel_id);
            if (!channel) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Panel kanalı bulunamadı.`, flags: 64 });
            }

            // Panel embed'ini oluştur
            const panelEmbed = new EmbedBuilder()
                .setColor(panel.panel_color || '#5865F2')
                .setTitle(`🎫 ${panel.panel_name}`)
                .setDescription(panel.panel_description)
                .setTimestamp();

            if (panel.panel_image) panelEmbed.setImage(panel.panel_image);
            if (panel.panel_thumbnail) panelEmbed.setThumbnail(panel.panel_thumbnail);

            // Kategoriler embed'de gösterilmeyecek (isteğe bağlı kaldırıldı)

            const components = [];

            // Eğer birden fazla kategori varsa select menu kullan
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

                components.push(new ActionRowBuilder().addComponents(selectMenu));
            }

            // Butonlar
            const buttonRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`ticket_create_${panelId}_0`)
                    .setLabel('Ticket Oluştur')
                    .setStyle(ButtonStyle.Primary)
                    .setEmoji(`${EMOJIS.CHAT}`)
            );
            components.push(buttonRow);

            try {
                const msg = await channel.send({ embeds: [panelEmbed], components });
                ticketDb.updatePanelMessageId(panelId, msg.id);

                await interaction.reply({
                    content: `${EMOJIS.SUCCESS} Panel başarıyla ${channel} kanalına gönderildi!`,
                    flags: 64
                });
            } catch (error) {
                console.error('Panel gönderme hatası:', error);
                await interaction.reply({ content: `${EMOJIS.ERROR} Panel gönderilirken hata oluştu. Bot'un gerekli izinleri olduğundan emin olun.`, flags: 64 });
            }
        }

        // ═══════════════════════════════════════════
        // PANELLER — Tüm panelleri listele
        // ═══════════════════════════════════════════
        else if (sub === 'paneller') {
            const panels = ticketDb.getPanels(interaction.guild.id);
            if (panels.length === 0) {
                return interaction.reply({ content: `${EMOJIS.LIST} Bu sunucuda henüz ticket paneli yok.`, flags: 64 });
            }

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('📋 Ticket Panelleri')
                .setDescription(panels.map((p: any) => {
                    const cats = ticketDb.getCategories(p.id);
                    const ch = interaction.guild.channels.cache.get(p.channel_id);
                    return [
                        `**#${p.id}** — ${p.panel_name}`,
                        `  ├ Kanal: ${ch || 'Silinmiş'}`,
                        `  ├ Kategoriler: ${cats.length}`,
                        `  ├ Max Ticket: ${p.max_open_tickets}`,
                        `  └ Oluşturulma: <t:${Math.floor(new Date(p.created_at).getTime() / 1000)}:R>`
                    ].join('\n');
                }).join('\n\n'))
                .setTimestamp();

            await interaction.reply({ embeds: [embed], flags: 64 });
        }

        // ═══════════════════════════════════════════
        // SİL — Panel sil
        // ═══════════════════════════════════════════
        else if (sub === 'sil') {
            const panelId = interaction.options.getInteger('panel-id');
            const panel = ticketDb.getPanel(panelId);

            if (!panel || panel.guild_id !== interaction.guild.id) {
                return interaction.reply({ content: `${EMOJIS.ERROR} Bu ID ile bir panel bulunamadı.`, flags: 64 });
            }

            // Panel mesajını silmeye çalış
            try {
                const ch = interaction.guild.channels.cache.get(panel.channel_id);
                if (ch && panel.message_id) {
                    const msg = await ch.messages.fetch(panel.message_id).catch(() => null);
                    if (msg) await msg.delete().catch(() => { });
                }
            } catch (e) { }

            ticketDb.deletePanel(panelId);
            await interaction.reply({ content: `${EMOJIS.SUCCESS} Panel **#${panelId}** (${panel.panel_name}) silindi.`, flags: 64 });
        }

        // ═══════════════════════════════════════════
        // KARA LİSTE
        // ═══════════════════════════════════════════
        else if (sub === 'kara-liste') {
            const user = interaction.options.getUser('kullanıcı');
            const action = interaction.options.getString('işlem');
            const reason = interaction.options.getString('sebep');

            if (action === 'add') {
                const success = ticketDb.addToBlacklist(interaction.guild.id, user.id, interaction.user.id, reason);
                if (success) {
                    await interaction.reply({
                        embeds: [new EmbedBuilder().setColor('#ED4245').setDescription(`${EMOJIS.BAN} ${user} ticket kara listesine eklendi.\n**Sebep:** ${reason || 'Belirtilmedi'}`)],
                        flags: 64
                    });
                } else {
                    await interaction.reply({ content: `${EMOJIS.WARN} Bu kullanıcı zaten kara listede.`, flags: 64 });
                }
            } else {
                const success = ticketDb.removeFromBlacklist(interaction.guild.id, user.id);
                if (success) {
                    await interaction.reply({
                        embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`${EMOJIS.SUCCESS} ${user} ticket kara listesinden çıkarıldı.`)],
                        flags: 64
                    });
                } else {
                    await interaction.reply({ content: `${EMOJIS.WARN} Bu kullanıcı kara listede değil.`, flags: 64 });
                }
            }
        }

        // ═══════════════════════════════════════════
        // İSTATİSTİK
        // ═══════════════════════════════════════════
        else if (sub === 'istatistik') {
            const stats = ticketDb.getStats(interaction.guild.id);

            const ratingStars = stats.avgRating
                ? '<:nc_star:1586395828824834240>'.repeat(Math.round(stats.avgRating)) + ` (${stats.avgRating}/5)`
                : 'Henüz değerlendirme yok';

            let staffList = 'Henüz veri yok';
            if (stats.topStaff.length > 0) {
                const lines = [];
                for (const s of stats.topStaff) {
                    try {
                        const member = await interaction.guild.members.fetch(s.claimed_by).catch(() => null);
                        lines.push(`${member?.user?.tag || s.claimed_by} — ${s.count} ticket`);
                    } catch {
                        lines.push(`${s.claimed_by} — ${s.count} ticket`);
                    }
                }
                staffList = lines.join('\n');
            }

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('📊 Ticket İstatistikleri')
                .addFields(
                    { name: `${EMOJIS.LIST} Toplam Ticket`, value: `${stats.total}`, inline: true },
                    { name: `${EMOJIS.DOT_GREEN} Açık`, value: `${stats.open}`, inline: true },
                    { name: `${EMOJIS.DOT_RED} Kapalı`, value: `${stats.closed}`, inline: true },
                    { name: '⭐ Ortalama Puan', value: ratingStars, inline: false },
                    { name: `${EMOJIS.TROPHY} En Aktif Yetkililer`, value: staffList, inline: false }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed], flags: 64 });
        }
    }
};
