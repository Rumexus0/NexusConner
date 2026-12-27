import { PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, ThumbnailBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import ms = require('ms');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'mute',
    description: 'Kullanıcıyı belirtilen süre boyunca susturur',
    usage: `.mute @kullanıcı <süre> [sebep]\nÖrnek: .mute @user 1h Spam yapmak`,
    category: 'moderasyon',
    permissions: ['ManageRoles'],
    
    async execute(message: any, args: any, client: any) {
        const { guild, member, author } = message;
        
        if (!member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Üyeleri Yasakla** iznine sahip olmalısın!`);
        }
        
        if (args.length < 2) {
            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Geçersiz Kullanım')
                .setDescription(`**Kullanım:** \`${message.prefix || '.'}mute @kullanıcı <süre> [sebep]\``)
                .addFields(
                    { name: 'Örnekler', value: '`.mute @user 1h Spam yapmak`\n`.mute @user 30m Küfür`' },
                    { name: 'Süre Formatları', value: '`s` = saniye\n`m` = dakika\n`h` = saat\n`d` = gün\n`w` = hafta' }
                );
            return message.reply({ embeds: [embed] });
        }
        
        const userMention = args[0].match(/<@!?(\d+)>/);
        const userId = userMention ? userMention[1] : args[0];
        
        // Kullanıcıyı fetch et
        let targetMember;
        try {
            targetMember = await guild.members.fetch(userId);
        } catch (error: any) {
            return message.reply(`${EMOJIS.ERROR} Kullanıcı bulunamadı! Kullanıcının sunucuda olduğundan emin olun.`);
        }
        
        if (!targetMember) {
            return message.reply(`${EMOJIS.ERROR} Kullanıcı bulunamadı!`);
        }
        
        if (targetMember.user.bot) {
            return message.reply(`${EMOJIS.ERROR} Botları mute edemezsin!`);
        }
        
        if (targetMember.id === author.id) {
            return message.reply(`${EMOJIS.ERROR} Kendini mute edemezsin!`);
        }
        
        // Yetki kontrolü
        if (targetMember.roles.highest.position >= member.roles.highest.position && !member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} Bu kullanıcı senden daha yüksek veya eşit role sahip!`);
        }
        
        // Botun yetki kontrolü
        if (!targetMember.manageable) {
            return message.reply(`${EMOJIS.ERROR} Bu kullanıcıyı mute edemem! (Botun rolü kullanıcıdan düşük)`);
        }
        
        // Süreyi parse et
        const durationArg = args[1].toLowerCase();
        const duration = ms(durationArg as any) as unknown as number;
        
        if (!duration || duration < 60000) { // En az 1 dakika
            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Geçersiz Süre')
                .setDescription('Geçerli bir süre belirtin! (En az 1 dakika)')
                .addFields(
                    { name: 'Örnekler', value: '`1h` = 1 saat\n`30m` = 30 dakika\n`2d` = 2 gün' },
                    { name: 'Desteklenen Formatlar', value: '`s`, `m`, `h`, `d`, `w`' }
                );
            return message.reply({ embeds: [embed] });
        }
        
        // Maksimum süre kontrolü (28 gün = Discord limiti)
        const MAX_DURATION = 28 * 24 * 60 * 60 * 1000; // 28 gün
        if (duration > MAX_DURATION) {
            return message.reply(`${EMOJIS.ERROR} Maksimum mute süresi 28 gündür!`);
        }
        
        const settings = db.getMuteSettings(guild.id);
        if (!settings) {
            return message.reply(`${EMOJIS.ERROR} Mute rolü ayarlanmamış! Önce \`${message.prefix || '.'}mute-rol @rol\` komutu ile rol ayarlayın.`);
        }
        
        const muteRole = guild.roles.cache.get(settings.mute_role_id);
        if (!muteRole) {
            return message.reply(`${EMOJIS.ERROR} Mute rolü bulunamadı! Lütfen \`${message.prefix || '.'}mute-rol @rol\` komutu ile tekrar ayarlayın.`);
        }
        
        // Botun mute rolünü verebilir mi kontrol et
        if (muteRole.position >= guild.members.me.roles.highest.position) {
            return message.reply(`${EMOJIS.ERROR} Mute rolü benim en yüksek rolümden daha yüksek! Lütfen rol sıralamasını ayarlayın.`);
        }
        
        // Zaten mute'li mi?
        const activeMute = db.getActiveMute(guild.id, targetMember.id);
        if (activeMute) {
            const timeLeft = activeMute.end_time - Date.now();
            const embed = new EmbedBuilder()
                .setColor(0xFEE75C)
                .setTitle('⚠️ Kullanıcı Zaten Mute Edilmiş')
                .addFields(
                    { name: `${EMOJIS.USER} Kullanıcı`, value: `${targetMember}`, inline: true },
                    { name: `${EMOJIS.CLOCK} Kalan Süre`, value: ms(timeLeft, { long: true }), inline: true },
                    { name: '🕒 Bitiş', value: `<t:${Math.floor(activeMute.end_time / 1000)}:R>`, inline: true }
                )
                .setDescription(`Kullanıcının mute'unu kaldırmak için: \`.unmute ${targetMember.user.username}\``);
            return message.reply({ embeds: [embed] });
        }
        
        // Zaten mute rolü var mı? (veritabanı kaydı olmasa bile)
        if (targetMember.roles.cache.has(muteRole.id)) {
            // Eğer rolü varsa ama veritabanı kaydı yoksa, rolü kaldır ve devam et
            await targetMember.roles.remove(muteRole);
        }
        
        // Sebep
        const reason = args.slice(2).join(' ') || 'Sebep belirtilmedi';
        const startTime = Date.now();
        const endTime = startTime + duration;
        
        try {
            // Mute rolünü ver
            await targetMember.roles.add(muteRole);
            
            // Veritabanına kaydet
            const muteId = db.addMuteInfraction(
                guild.id,
                targetMember.id,
                author.id,
                reason,
                duration,
                startTime,
                endTime
            );
            
            // Kalıcı log kaydı
            db.addMuteLog(
                guild.id,
                targetMember.id,
                targetMember.user.tag,
                author.id,
                author.tag,
                reason,
                ms(duration, { long: true })
            );
            
            // ✅ GÜVENLİ MUTE MANAGER KULLANIMI - DÜZELTİLMİŞ KISIM
            try {
                if (client && client.muteManager) {
                    // Mute manager varsa kullan
                    const timerKey = client.muteManager.startMuteTimer(guild.id, targetMember.id, endTime, muteId);
                    if (timerKey) {
                        console.log(`✅ Mute timer başlatıldı: ${timerKey}`);
                    }
                } else {
                    // Mute manager yoksa uyarı ver ve manuel timer oluştur
                    console.warn('⚠️  Mute Manager bulunamadı! Manuel timer oluşturuluyor...');
                    
                    // Manuel timer oluştur
                    const timeLeft = endTime - Date.now();
                    if (timeLeft > 0) {
                        setTimeout(async () => {
                            try {
                                const member = await guild.members.fetch(targetMember.id).catch(() => null);
                                if (member && member.roles.cache.has(muteRole.id)) {
                                    await member.roles.remove(muteRole);
                                    db.endMute(guild.id, targetMember.id);
                                    console.log(`✅ Manuel timer: ${targetMember.user.tag} mute'u kaldırıldı.`);
                                    
                                    // Log kanalına bildir
                                    if (settings.log_channel_id) {
                                        const logChannel = guild.channels.cache.get(settings.log_channel_id);
                                        if (logChannel) {
                                            const embed = new EmbedBuilder()
                                                .setColor(0x57F287)
                                                .setTitle('🔊 Mute Süresi Doldu (Manuel Timer)')
                                                .addFields(
                                                    { name: `${EMOJIS.USER} Kullanıcı`, value: `${member} (${member.user.tag})`, inline: true },
                                                    { name: `${EMOJIS.EDIT} Mute ID`, value: `#${muteId}`, inline: true }
                                                )
                                                .setFooter({ text: 'Manuel Timer ile Kaldırıldı' })
                                                .setTimestamp();
                                            
                                            await logChannel.send({ embeds: [embed] }).catch(() => {});
                                        }
                                    }
                                }
                            } catch (error: any) {
                                console.error('❌ Manuel timer hatası:', error);
                            }
                        }, timeLeft);
                        console.log(`⏱️  Manuel timer başlatıldı: ${targetMember.user.tag} için (${ms(timeLeft, { long: true })} sonra)`);
                    }
                }
            } catch (timerError: any) {
                console.error('❌ Timer başlatma hatası:', timerError);
                // Timer hatası mute işlemini durdurmamalı
            }
            
            // Süre çevirisi
            function translateTime(ms: any) {
                const days = Math.floor(ms / (24 * 60 * 60 * 1000));
                const daysms = ms % (24 * 60 * 60 * 1000);
                const hours = Math.floor(daysms / (60 * 60 * 1000));
                const hoursms = ms % (60 * 60 * 1000);
                const minutes = Math.floor(hoursms / (60 * 1000));
                
                let timeStr = '';
                if (days > 0) timeStr += `${days} Gün `;
                if (hours > 0) timeStr += `${hours} Saat `;
                if (minutes > 0) timeStr += `${minutes} Dakika `;
                return timeStr.trim() || '1 Dakika';
            }
            
            const timeFormatted = translateTime(duration);

            // Mute sayılarını al
            const userMuteCount = db.db.prepare('SELECT COUNT(*) as count FROM mute_logs WHERE guild_id = ? AND user_id = ?').get(guild.id, targetMember.id)?.count || 1;
            const modMuteCount = db.db.prepare('SELECT COUNT(*) as count FROM mute_logs WHERE guild_id = ? AND moderator_id = ?').get(guild.id, author.id)?.count || 1;

            const endUnix = Math.floor(endTime / 1000);

            // Butonları oluştur (kompakt etiketler + özel nc_* emojiler)
            const row = new ActionRowBuilder<any>()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`mute_duration_${targetMember.id}_${muteId}`)
                        .setLabel('Süre Değiştir')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji(EMOJIS.CLOCK),
                    new ButtonBuilder()
                        .setCustomId(`unmute_${targetMember.id}_${muteId}`)
                        .setLabel('Cezayı Kaldır')
                        .setStyle(ButtonStyle.Danger)
                        .setEmoji(EMOJIS.UNLOCK),
                    new ButtonBuilder()
                        .setCustomId(`mute_history_${targetMember.id}`)
                        .setLabel('Geçmiş')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji(EMOJIS.LIST)
                );

            const buildMuteContainer = (includeMessageLink = false) => {
                const container = new ContainerBuilder().setAccentColor(0xE11D48);

                const bodyLines = [
                    `### ${EMOJIS.MUTE} Mute Uygulandı`,
                    `${EMOJIS.USER} ${targetMember} (\`${targetMember.user.username}\`)  •  ${EMOJIS.SHIELD} ${author}`,
                    `${EMOJIS.EDIT} **Sebep:** ${reason}`,
                    `${EMOJIS.CLOCK} **Süre:** \`${timeFormatted}\`  •  **Bitiş:** <t:${endUnix}:t> (<t:${endUnix}:R>)`
                ];

                const section = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(bodyLines.join('\n'))
                    )
                    .setThumbnailAccessory(
                        new ThumbnailBuilder().setURL(targetMember.user.displayAvatarURL({ extension: 'png', size: 256 }))
                    );

                container.addSectionComponents(section);

                const footerLine = includeMessageLink
                    ? `-# ${EMOJIS.ID} #${muteId}  •  Yetkili: ${modMuteCount} mute  •  Üye: ${userMuteCount} mute  •  ${EMOJIS.CHAT} [Mesaja git](${message.url})`
                    : `-# ${EMOJIS.ID} #${muteId}  •  Yetkili: ${modMuteCount} mute  •  Üye: ${userMuteCount} mute`;

                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footerLine));

                if (!includeMessageLink) {
                    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
                    container.addActionRowComponents(row);
                }

                return container;
            };

            // Log kanalına gönder
            if (settings.log_channel_id) {
                const logChannel = guild.channels.cache.get(settings.log_channel_id);
                if (logChannel) {
                    try {
                        await logChannel.send({
                            components: [buildMuteContainer(true)],
                            flags: MessageFlags.IsComponentsV2
                        });
                    } catch (logError: any) {
                        console.error('Log kanalına gönderilemedi:', logError);
                    }
                }
            }

            await message.reply({
                components: [buildMuteContainer(false)],
                flags: MessageFlags.IsComponentsV2
            });
            
            // Kullanıcıya DM gönder
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0xF59E0B)
                    .setTitle(`${EMOJIS.MUTE} ${guild.name} Sunucusunda Mute Edildiniz`)
                    .setDescription(
                        `${EMOJIS.CLOCK} **Süre:** \`${timeFormatted}\`  •  **Bitiş:** <t:${endUnix}:t> (<t:${endUnix}:R>)\n` +
                        `${EMOJIS.EDIT} **Sebep:** ${reason}\n` +
                        `${EMOJIS.SHIELD} **Yetkili:** ${author.tag}`
                    )
                    .setFooter({ text: 'Süre dolunca otomatik kaldırılır • İtiraz için yetkililerle iletişime geçin.' });
                
                await targetMember.send({ embeds: [dmEmbed] });
            } catch (dmError: any) {
                // DM gönderilemezse sorun değil, log'a ekle
                console.log(`${targetMember.user.tag} kullanıcısına DM gönderilemedi (DM'ler kapalı olabilir).`);
            }
            
        } catch (error: any) {
            console.error('Mute hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Mute Hatası')
                .setDescription('Kullanıcı mute edilirken bir hata oluştu!')
                .addFields(
                    { name: 'Hata Detayı', value: error.message || 'Bilinmeyen hata' }
                );
            
            await message.reply({ embeds: [errorEmbed] });
        }
    }
};
