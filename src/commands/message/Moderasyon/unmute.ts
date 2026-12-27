import { PermissionFlagsBits, EmbedBuilder, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import ms = require('ms');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'unmute',
    description: 'Kullanıcının mute\'unu kaldırır',
    usage: `.unmute @kullanıcı [sebep]`,
    category: 'moderasyon',
    permissions: ['ManageRoles'],
    
    async execute(message: any, args: any) {
        const { guild, member, author, client } = message; // <:nc_success:1586389522743164950> client'ı message'dan al
        
        if (!member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Üyeleri Yasakla** iznine sahip olmalısın!`);
        }
        
        if (args.length === 0) {
            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Geçersiz Kullanım')
                .setDescription(`**Kullanım:** \`${message.prefix || '.'}unmute @kullanıcı [sebep]\``)
                .addFields(
                    { name: 'Örnekler', value: '`.unmute @user`\n`.unmute @user Hata yapıldı`' }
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
            return message.reply(`${EMOJIS.ERROR} Botların mute'unu kaldıramazsın!`);
        }
        
        if (targetMember.id === author.id) {
            return message.reply(`${EMOJIS.ERROR} Kendinin mute'unu kaldıramazsın! (zaten mute'lu olamazsın)`);
        }
        
        // Yetki kontrolü
        if (targetMember.roles.highest.position >= member.roles.highest.position && !member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} Bu kullanıcı senden daha yüksek veya eşit role sahip!`);
        }
        
        const settings = db.getMuteSettings(guild.id);
        if (!settings) {
            return message.reply(`${EMOJIS.ERROR} Mute sistemi ayarlanmamış! Önce \`.mute-rol\` komutu ile rol ayarlayın.`);
        }
        
        const muteRole = guild.roles.cache.get(settings.mute_role_id);
        if (!muteRole) {
            return message.reply(`${EMOJIS.ERROR} Mute rolü bulunamadı! Lütfen \`.mute-rol\` komutu ile tekrar ayarlayın.`);
        }
        
        // Botun yetki kontrolü
        if (!targetMember.manageable) {
            return message.reply(`${EMOJIS.ERROR} Bu kullanıcının mute'unu kaldıramam! (Botun rolü kullanıcıdan düşük)`);
        }
        
        // Kullanıcıda mute rolü var mı?
        const hasMuteRole = targetMember.roles.cache.has(muteRole.id);
        
        // Aktif mute kaydı var mı?
        const activeMute = db.getActiveMute(guild.id, targetMember.id);
        
        // Ne mute rolü var ne de aktif kayıt
        if (!hasMuteRole && !activeMute) {
            const embed = new EmbedBuilder()
                .setColor(0xFEE75C)
                .setTitle('⚠️ Kullanıcı Zaten Mute\'lu Değil')
                .addFields(
                    { name: `${EMOJIS.USER} Kullanıcı`, value: `${targetMember} (\`${targetMember.user.tag}\`)` },
                    { name: `${EMOJIS.INFO} Durum`, value: 'Kullanıcıda mute rolü yok ve aktif mute kaydı bulunamadı.' }
                );
            return message.reply({ embeds: [embed] });
        }
        
        // Sebep
        const reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';
        
        try {
            // Mute rolü varsa kaldır
            if (hasMuteRole) {
                await targetMember.roles.remove(muteRole);
            }
            
            // Aktif mute kaydı varsa sonlandır
            if (activeMute) {
                db.endMute(guild.id, targetMember.id);
                
                // ✅ GÜVENLİ MUTE MANAGER KULLANIMI - DÜZELTİLMİŞ KISIM
                try {
                    // client kontrolü yap
                    if (client && typeof client === 'object') {
                        if (client.muteManager && typeof client.muteManager.stopUserTimer === 'function') {
                            client.muteManager.stopUserTimer(guild.id, targetMember.id);
                            console.log(`✅ ${targetMember.user.tag} için mute timer temizlendi.`);
                        } else {
                            console.warn(`⚠️  Mute Manager veya stopUserTimer fonksiyonu bulunamadı.`);
                            // Fallback: Global timers'ı kontrol et
                            if (client.muteTimers && typeof client.muteTimers === 'object') {
                                const timerKey = `${guild.id}_${targetMember.id}`;
                                if (client.muteTimers.has(timerKey)) {
                                    clearTimeout(client.muteTimers.get(timerKey));
                                    client.muteTimers.delete(timerKey);
                                    console.log(`✅ Eski timer sistemi: ${timerKey} temizlendi.`);
                                }
                            }
                        }
                    } else {
                        console.warn(`⚠️  Client objesi geçerli değil veya tanımlanmamış.`);
                    }
                } catch (timerError: any) {
                    console.error('❌ Timer temizleme hatası:', timerError);
                    // Timer hatası unmute işlemini durdurmamalı
                }
            }
            
            // Kompakt Components V2 kartı
            const buildUnmuteContainer = async (isLog = false) => {
                const container = new ContainerBuilder().setAccentColor(0x22C55E);
                const lines = [
                    `### ${EMOJIS.VOICE} Mute Kaldırıldı`,
                    `${EMOJIS.USER} ${targetMember} (\`${targetMember.user.username}\`)  •  ${EMOJIS.SHIELD} ${author}`,
                    `${EMOJIS.EDIT} **Sebep:** ${reason.length > 300 ? reason.substring(0, 300) + '...' : reason}`
                ];

                if (activeMute && !isLog) {
                    const duration = ms(activeMute.duration, { long: true });
                    const timeLeft = activeMute.end_time - Date.now();
                    let originalModeratorTag = 'Bilinmiyor';
                    try {
                        if (client?.users) {
                            const origMod = await client.users.fetch(activeMute.moderator_id).catch(() => null);
                            originalModeratorTag = origMod ? origMod.username : 'Bilinmiyor';
                        }
                    } catch (e: any) {}
                    lines.push(`${EMOJIS.CLOCK} **Süre:** \`${duration}\`  •  **Kalan:** \`${timeLeft > 0 ? ms(timeLeft, { long: true }) : 'Dolmuş'}\``);
                    container.addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetMember.user.displayAvatarURL({ extension: 'png', size: 256 })))
                    );
                    const origReason = activeMute.reason ? `  •  ${activeMute.reason.slice(0, 80)}` : '';
                    container.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`-# ${EMOJIS.ID} #${activeMute.id}  •  Mute atan: ${originalModeratorTag}${origReason}`)
                    );
                } else {
                    container.addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetMember.user.displayAvatarURL({ extension: 'png', size: 256 })))
                    );
                    const idPart = activeMute ? `${EMOJIS.ID} #${activeMute.id}  •  ` : '';
                    container.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`-# ${idPart}${guild.name}`)
                    );
                }
                return container;
            };

            // Log kanalına gönder
            if (settings.log_channel_id) {
                const logChannel = guild.channels.cache.get(settings.log_channel_id);
                if (logChannel) {
                    try {
                        await logChannel.send({
                            components: [await buildUnmuteContainer(true)],
                            flags: MessageFlags.IsComponentsV2
                        });
                    } catch (logError: any) {
                        console.error('Log kanalına gönderilemedi:', logError);
                    }
                }
            }

            await message.reply({
                components: [await buildUnmuteContainer(false)],
                flags: MessageFlags.IsComponentsV2
            });

            // Kullanıcıya DM gönder
            try {
                const dmContainer = new ContainerBuilder()
                    .setAccentColor(0x22C55E)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `### ${EMOJIS.VOICE} ${guild.name} — Mute'unuz Kaldırıldı\n` +
                            `${EMOJIS.SHIELD} **Yetkili:** ${author.tag}  •  ${EMOJIS.EDIT} **Sebep:** ${reason}\n` +
                            `-# Artık mesaj gönderebilir ve sesli kanallara katılabilirsiniz.`
                        )
                    );
                await targetMember.send({ components: [dmContainer], flags: MessageFlags.IsComponentsV2 });
            } catch (dmError: any) {
                console.log(`${targetMember.user.tag} kullanıcısına DM gönderilemedi (DM'ler kapalı olabilir).`);
            }
            
            console.log(`✅ ${targetMember.user.tag} kullanıcısının mute'u ${author.tag} tarafından kaldırıldı. (Sebep: ${reason})`);
            
        } catch (error: any) {
            console.error('Unmute hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Unmute Hatası')
                .setDescription('Mute kaldırılırken bir hata oluştu!')
                .addFields(
                    { name: 'Hata Detayı', value: error.message || 'Bilinmeyen hata' }
                );
            
            await message.reply({ embeds: [errorEmbed] });
        }
    }
};
