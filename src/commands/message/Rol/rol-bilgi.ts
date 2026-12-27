import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField, ComponentType, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'rol-bilgi',
    description: 'Bir rolün detaylı bilgilerini gösterir',
    category: 'Moderasyon',
    aliases: ['rolbilgi', 'role-info', 'roleinfo'],
    usage: `.rol-bilgi <@rol veya rol adı>`,

    async execute(message: any, args: any) {
        const prefix = message.client.config?.bot?.prefix || '.';

        if (args.length < 1) {
            const helpEmbed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setDescription(`Kullanım: \`${prefix}rol-bilgi <@rol veya rol adı>\``);
            return message.reply({ embeds: [helpEmbed] });
        }

        let role = null;

        // Mention kontrolü
        const roleMatch = args[0].match(/<@&(\d+)>/);
        if (roleMatch) {
            role = message.guild.roles.cache.get(roleMatch[1]);
        }

        // İsim ile arama
        if (!role) {
            const roleName = args.join(' ').toLowerCase();
            role = message.guild.roles.cache.find((r: any) =>
                r.name.toLowerCase() === roleName ||
                r.name.toLowerCase().includes(roleName)
            );
        }

        // ID ile arama
        if (!role && /^\d+$/.test(args[0])) {
            role = message.guild.roles.cache.get(args[0]);
        }

        if (!role) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Belirtilen rol sunucuda bulunamadı!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Embed için fonksiyon
        const generateRoleEmbed = (role: any) => {
            const memberCount = role.members.size;
            const createdTimestamp = Math.floor(role.createdTimestamp / 1000);
            const hexColor = role.hexColor === '#000000' ? '#99AAB5' : role.hexColor;
            
            // İzinler
            let permsDisplay = '';
            if (role.permissions.has(PermissionsBitField.Flags.Administrator)) {
                permsDisplay = '<:kral:1522213023266246666> Yönetici';
            } else {
                const totalPerms = Object.keys(PermissionsBitField.Flags).length;
                const allowedPerms = role.permissions.toArray().length;
                const deniedPerms = totalPerms - allowedPerms;
                permsDisplay = `<:nc_dot_green:1586389435451445310> ${allowedPerms} 🔘 ${deniedPerms}`;
            }

            // Üye İstatistikleri
            const online = role.members.filter((m: any) => m.presence?.status === 'online').size;
            const idle = role.members.filter((m: any) => m.presence?.status === 'idle').size;
            const dnd = role.members.filter((m: any) => m.presence?.status === 'dnd').size;
            const offline = memberCount - (online + idle + dnd);
            const bots = role.members.filter((m: any) => m.user.bot).size;
            const inVoice = role.members.filter((m: any) => m.voice.channelId).size;

            const memberStats = `🫂 ${memberCount} <:nc_dot_green:1586389435451445310> ${online} <:nc_dot_yellow:1586395818120970260> ${idle} <:nc_dot_red:1586389438551040093> ${dnd} ⚪ ${offline} <:nc_bot:1586389417709539438> ${bots} <:nc_voice:1586389554548576348> ${inVoice}`;

            const infoEmbed = new EmbedBuilder()
                .setColor(role.color || 0x2B2D31)
                .setAuthor({ name: `${role.name} isimli rolün bilgileri.` })
                .addFields(
                    { name: 'Rolün Adı:', value: `🏷️ <@&${role.id}>`, inline: true },
                    { name: 'Rolün Rengi:', value: `🎨 ${hexColor}`, inline: true },
                    { name: '\u200b', value: '\u200b', inline: true },
                    { name: 'Rolün Ekleniş Tarihi:', value: `${EMOJIS.CALENDAR} <t:${createdTimestamp}:R>`, inline: true },
                    { name: 'Rolün İzinleri:', value: permsDisplay, inline: true },
                    { name: '\u200b', value: '\u200b', inline: true },
                    { name: 'Rolün ID\'si:', value: `${EMOJIS.ID} **${role.id}**`, inline: false },
                    { name: 'Role Sahip Üyeler:', value: memberStats, inline: false }
                )
                .setFooter({
                    text: `Sorgulayan: ${message.author.tag} | Son güncellenme`,
                    iconURL: message.author.displayAvatarURL({ dynamic: true })
                })
                .setTimestamp();

            if (role.iconURL()) {
                infoEmbed.setThumbnail(role.iconURL());
            }

            return infoEmbed;
        };

        // Menü ve Butonlar
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('role_actions')
            .setPlaceholder('⚙️ İşlemler')
            .addOptions([
                { label: 'Rolü Sil', value: 'delete', emoji: `${EMOJIS.TRASH}` },
                { label: 'Rolün Adını Değiştir', value: 'rename', emoji: '<:nc_tag:1586395800223613181>' },
                { label: 'Rolün Rengini Değiştir', value: 'recolor', emoji: '<:nc_palette:1586817900877189283>' },
                { label: 'Rolün İkonunu Değiştir', value: 'reicon', emoji: '<:nc_image:1586395793990881430>' },
                { label: 'Rolü Herkese Ver', value: 'giveall', emoji: `${EMOJIS.SHIELD}` },
                { label: 'Rolü Herkesten Al', value: 'removeall', emoji: `${EMOJIS.BAN}` }
            ]);

        const refreshBtn = new ButtonBuilder()
            .setCustomId('role_refresh')
            .setLabel('Menüyü Güncelle')
            .setEmoji(`${EMOJIS.REFRESH}`)
            .setStyle(ButtonStyle.Secondary);

        const infoBtn = new ButtonBuilder()
            .setLabel('Daha fazla bilgi için tıkla')
            .setEmoji(`${EMOJIS.INFO}`)
            .setURL('https://support.discord.com/hc/en-us/articles/214836687-Role-Management-101')
            .setStyle(ButtonStyle.Link);

        const membersBtn = new ButtonBuilder()
            .setCustomId('show_role_members')
            .setLabel('Role Sahip Üyeleri Göster')
            .setEmoji(`${EMOJIS.USERS}`)
            .setStyle(ButtonStyle.Primary);

        const row1 = new ActionRowBuilder<any>().addComponents(selectMenu);
        const row2 = new ActionRowBuilder<any>().addComponents(refreshBtn, infoBtn, membersBtn);

        const msg = await message.reply({ 
            embeds: [generateRoleEmbed(role)], 
            components: [row1, row2] 
        });

        const filter = (i: any) => i.user.id === message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, time: 300000 });

        collector.on('collect', async (i: any) => {
            if (!i.member.permissions.has('ManageRoles')) {
                return i.reply({ content: `${EMOJIS.ERROR} Bu işlemleri yapmak için **Rolleri Yönet** yetkisine sahip olmalısınız!`, flags: MessageFlags.Ephemeral });
            }

            if (i.isButton() && i.customId === 'role_refresh') {
                const updatedRole = message.guild.roles.cache.get(role.id);
                if (!updatedRole) {
                    return i.update({ content: `${EMOJIS.ERROR} Rol artık mevcut değil.`, embeds: [], components: [] });
                }
                await i.update({ embeds: [generateRoleEmbed(updatedRole)], components: [row1, row2] });
            }

            if (i.isButton() && i.customId === 'show_role_members') {
                const members = role.members.map((m: any) => `<@${m.id}> (${m.user.username})`);
                
                if (members.length === 0) {
                    return i.reply({ content: `${EMOJIS.ERROR} Bu role sahip hiç üye yok.`, flags: MessageFlags.Ephemeral });
                }

                let description = members.slice(0, 50).join('\n');
                if (members.length > 50) {
                    description += `\n\n*...ve ${members.length - 50} üye daha.*`;
                }

                const membersEmbed = new EmbedBuilder()
                    .setTitle(`👥 ${role.name} Rolüne Sahip Üyeler`)
                    .setColor(role.color || 0x2B2D31)
                    .setDescription(description)
                    .setFooter({ text: `Toplam ${members.length} üye` })
                    .setTimestamp();

                return i.reply({ embeds: [membersEmbed], flags: MessageFlags.Ephemeral });
            }

            if (i.isStringSelectMenu() && i.customId === 'role_actions') {
                const action = i.values[0];
                
                const botMember = message.guild.members.me;
                if (role.position >= botMember.roles.highest.position) {
                    return i.reply({ content: `${EMOJIS.ERROR} **${role.name}** rolü benim rolümden yüksek olduğu için üzerinde işlem yapamam!`, flags: MessageFlags.Ephemeral });
                }

                if (action === 'delete') {
                    const confirmRow = new ActionRowBuilder<any>().addComponents(
                        new ButtonBuilder().setCustomId('confirm_delete').setLabel('Evet, Sil').setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('cancel_delete').setLabel('İptal').setStyle(ButtonStyle.Secondary)
                    );
                    const reply = await i.reply({ content: `${EMOJIS.WARN} **${role.name}** rolünü silmek istediğinize emin misiniz?`, components: [confirmRow], flags: MessageFlags.Ephemeral, withResponse: true });
                    
                    try {
                        const btnInt = await reply.awaitMessageComponent({ filter: (x: any) => x.user.id === i.user.id, time: 15000 });
                        if (btnInt.customId === 'confirm_delete') {
                            await role.delete();
                            await btnInt.update({ content: `${EMOJIS.SUCCESS} Rol başarıyla silindi.`, components: [] });
                        } else {
                            await btnInt.update({ content: `${EMOJIS.ERROR} İşlem iptal edildi.`, components: [] });
                        }
                    } catch (e) {
                        await i.editReply({ content: `${EMOJIS.LOADING} Zaman aşımına uğradı.`, components: [] });
                    }
                } else if (action === 'rename') {
                    const modal = new ModalBuilder()
                        .setCustomId('modal_rename')
                        .setTitle('Rol Adını Değiştir');
                    
                    const nameInput = new TextInputBuilder()
                        .setCustomId('new_name')
                        .setLabel('Yeni Rol Adı')
                        .setStyle(TextInputStyle.Short)
                        .setValue(role.name)
                        .setRequired(true);
                    
                    modal.addComponents(new ActionRowBuilder<any>().addComponents(nameInput));
                    await i.showModal(modal);

                    try {
                        const modalInt = await i.awaitModalSubmit({ filter: (x: any) => x.user.id === i.user.id && x.customId === 'modal_rename', time: 60000 });
                        const newName = modalInt.fields.getTextInputValue('new_name');
                        await role.edit({ name: newName });
                        await modalInt.reply({ content: `${EMOJIS.SUCCESS} Rol adı **${newName}** olarak değiştirildi.`, flags: MessageFlags.Ephemeral });
                    } catch (e) {}
                } else if (action === 'recolor') {
                    const modal = new ModalBuilder()
                        .setCustomId('modal_recolor')
                        .setTitle('Rol Rengini Değiştir');
                    
                    const colorInput = new TextInputBuilder()
                        .setCustomId('new_color')
                        .setLabel('Yeni Renk (Örn: #ff0000)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('#000000')
                        .setRequired(true);
                    
                    modal.addComponents(new ActionRowBuilder<any>().addComponents(colorInput));
                    await i.showModal(modal);

                    try {
                        const modalInt = await i.awaitModalSubmit({ filter: (x: any) => x.user.id === i.user.id && x.customId === 'modal_recolor', time: 60000 });
                        const newColor = modalInt.fields.getTextInputValue('new_color');
                        await role.edit({ color: newColor });
                        await modalInt.reply({ content: `${EMOJIS.SUCCESS} Rol rengi başarıyla güncellendi.`, flags: MessageFlags.Ephemeral });
                    } catch (e) {
                        try {
                            // If edit failed due to invalid hex
                            await message.channel.send({ content: `${EMOJIS.ERROR} Renk güncellenirken hata oluştu. (Geçerli bir Hex kodu girdiğinizden emin olun).`, flags: MessageFlags.Ephemeral });
                        } catch(err){}
                    }
                } else if (action === 'reicon') {
                    if (message.guild.premiumTier < 2) {
                        return i.reply({ content: `${EMOJIS.ERROR} Sunucunun rol ikonu değiştirmek için Seviye 2 takviyeye (Boost) ihtiyacı var.`, flags: MessageFlags.Ephemeral });
                    }
                    const modal = new ModalBuilder()
                        .setCustomId('modal_reicon')
                        .setTitle('Rol İkonunu Değiştir');
                    
                    const iconInput = new TextInputBuilder()
                        .setCustomId('new_icon')
                        .setLabel('İkon URL (Boş bırakarak silebilirsiniz)')
                        .setStyle(TextInputStyle.Short)
                        .setRequired(false);
                    
                    modal.addComponents(new ActionRowBuilder<any>().addComponents(iconInput));
                    await i.showModal(modal);

                    try {
                        const modalInt = await i.awaitModalSubmit({ filter: (x: any) => x.user.id === i.user.id && x.customId === 'modal_reicon', time: 60000 });
                        const newIcon = modalInt.fields.getTextInputValue('new_icon');
                        await role.edit({ icon: newIcon || null });
                        await modalInt.reply({ content: `${EMOJIS.SUCCESS} Rol ikonu başarıyla güncellendi.`, flags: MessageFlags.Ephemeral });
                    } catch (e) {}
                } else if (action === 'giveall') {
                    await i.deferReply({ flags: MessageFlags.Ephemeral });
                    let success = 0;
                    try {
                        const members = await message.guild.members.fetch();
                        for (const member of members.values()) {
                            if (!member.roles.cache.has(role.id) && !member.user.bot) {
                                try {
                                    await member.roles.add(role);
                                    success++;
                                } catch (e) {}
                            }
                        }
                        await i.followUp({ content: `${EMOJIS.SUCCESS} İşlem tamamlandı. ${success} kullanıcıya **${role.name}** rolü verildi.`, flags: MessageFlags.Ephemeral });
                    } catch (error) {
                        await i.followUp({ content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral });
                    }
                } else if (action === 'removeall') {
                    await i.deferReply({ flags: MessageFlags.Ephemeral });
                    let success = 0;
                    try {
                        const members = await message.guild.members.fetch();
                        for (const member of members.values()) {
                            if (member.roles.cache.has(role.id)) {
                                try {
                                    await member.roles.remove(role);
                                    success++;
                                } catch (e) {}
                            }
                        }
                        await i.followUp({ content: `${EMOJIS.SUCCESS} İşlem tamamlandı. ${success} kullanıcıdan **${role.name}** rolü alındı.`, flags: MessageFlags.Ephemeral });
                    } catch (error) {
                        await i.followUp({ content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral });
                    }
                }
                
                await msg.edit({ components: [row1, row2] }).catch(() => {});
            }
        });

        collector.on('end', () => {
            selectMenu.setDisabled(true);
            refreshBtn.setDisabled(true);
            const disabledRow1 = new ActionRowBuilder<any>().addComponents(selectMenu);
            const disabledRow2 = new ActionRowBuilder<any>().addComponents(refreshBtn, infoBtn, membersBtn.setDisabled(true));
            msg.edit({ components: [disabledRow1, disabledRow2] }).catch(() => {});
        });
    }
};
