import { EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, ComponentType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'sıfırla',
    description: 'Sunucudaki bütün üyelerin ya da tek bir kullanıcının bilgilerini sıfırlar.',
    aliases: ['sifirla', 'ranksıfırla', 'sessıfırla', 'davetsıfırla', 'kullanıcıadlarınısıfırla', 'banaffi', 'mesajsıfırla', 'repsıfırla', 'ranksifirla', 'sessifirla', 'davetsifirla', 'kullaniciadlarinisifirla', 'mesajsifirla', 'repsifirla'],
    category: 'Moderasyon',
    
    async execute(message: any, args: any) {
        // Sadece yöneticiler kullanabilsin
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: `${EMOJIS.ERROR} Bu komutu kullanabilmek için **Yönetici** yetkisine sahip olmalısın.` });
        }

        const prefix = 'p!';
        
        let usedPrefix = message.client.config?.bot?.prefix || '.';
        if (message.content.startsWith('p!')) usedPrefix = 'p!';
        if (message.content.startsWith('n+')) usedPrefix = 'n+';
        
        const commandName = message.content.slice(usedPrefix.length).trim().split(/ +/)[0].toLowerCase();

        // Hedef kullanıcıyı bul
        let targetUser = null;
        if (args[0] && args[0] !== 'hepsi' && args[0] !== 'all') {
            targetUser = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        }

        let resetAll = (args[0] === 'hepsi' || args[0] === 'all');
        const targetId = targetUser ? targetUser.id : (resetAll ? null : message.author.id);
        const targetDisplay = resetAll ? 'Tüm Sunucu' : (targetUser ? `<@${targetId}>` : 'Kendi Verin');

        // Eğer ana komut kullanıldıysa (BUTONLU MENÜ)
        if (commandName === 'sıfırla' || commandName === 'sifirla') {
            
            const mainEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setAuthor({ name: `🛠️ Gelişmiş Veri Sıfırlama Merkezi`, iconURL: message.guild.iconURL({ dynamic: true }) || message.client.user.displayAvatarURL() })
                .setDescription(`Aşağıdaki menüyü kullanarak sunucu verilerini güvenle sıfırlayabilirsiniz.\n\n${EMOJIS.TARGET} **Seçili Hedef:** ${targetDisplay}\n\n*Lütfen sıfırlamak istediğiniz veri türünü aşağıdaki menüden seçin.*`)
                .setThumbnail(message.client.user.displayAvatarURL())
                .setFooter({ text: `${message.author.tag} tarafından istendi • ⏱️ Menü 1 dakika aktif`, iconURL: message.author.displayAvatarURL({ dynamic: true }) });

            const helpEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setAuthor({ name: `🛠️ Veri Sıfırlama Sistemi`, iconURL: message.client.user.displayAvatarURL() })
                .setDescription(`Bu komut sayesinde sunucudaki üyelerin istatistik veya seviye gibi kritik verilerini kalıcı olarak sıfırlayabilirsiniz.\nİsterseniz sadece belirli bir kullanıcının verilerini, isterseniz de **tüm sunucuyu** sıfırlayabilirsiniz.\n\n╭─ ✦ **Örnek Kullanımlar** ─╮\n> ▹ \`${prefix}sıfırla\` *(Menüyü açar)*\n> ▹ \`${prefix}ranksıfırla\` *(Kendi seviyenizi sıfırlar)*\n> ▹ \`${prefix}sessıfırla @Üye\` *(Belirtilen üyenin verisini sıfırlar)*\n> ▹ \`${prefix}mesajsıfırla all\` *(Tüm sunucuyu sıfırlar)*`)
                .setThumbnail(message.guild.iconURL({ dynamic: true }))
                .setFooter({ text: `⚠️ Dikkat: Veri sıfırlama işlemi kesinlikle geri alınamaz.`, iconURL: message.author.displayAvatarURL({ dynamic: true }) });

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('sifirla_menu')
                .setPlaceholder('Sıfırlamak istediğiniz veriyi seçin...')
                .addOptions([
                    {
                        label: 'Ses İstatisiklerini Sıfırla',
                        description: 'Ses kanallarındaki aktivite süresini sıfırlar.',
                        emoji: `${EMOJIS.VOICE}`,
                        value: 'sifirla_ses'
                    },
                    {
                        label: 'Seviye (Rank) Sıfırla',
                        description: 'Kazanılan seviye ve XP verilerini sıfırlar.',
                        emoji: `${EMOJIS.CHART}`,
                        value: 'sifirla_rank'
                    },
                    {
                        label: 'Mesaj İstatistiklerini Sıfırla',
                        description: 'Mesaj atma sayısını sıfırlar.',
                        emoji: `${EMOJIS.CHAT}`,
                        value: 'sifirla_mesaj'
                    },
                    {
                        label: 'Alternatif Komutlar',
                        description: 'Sıfırlama sisteminin diğer kullanımlarını gösterir.',
                        emoji: '📜',
                        value: 'sifirla_yardim'
                    },
                    {
                        label: 'İptal',
                        description: 'İşlemi iptal edip menüyü kapatır.',
                        emoji: `${EMOJIS.ERROR}`,
                        value: 'sifirla_iptal'
                    }
                ]);

            const row = new ActionRowBuilder().addComponents(selectMenu);

            const msg = await message.reply({ embeds: [mainEmbed], components: [row] });

            const filter = (i: any) => {
                if (i.user.id !== message.author.id) {
                    i.reply({ content: `${EMOJIS.ERROR} Bu menüyü sadece komutu yazan kişi kullanabilir!`, flags: 64 });
                    return false;
                }
                return true;
            };
            
            // componentType kısıtlamasını kaldırdık ki hem SelectMenu hem de Butonları yakalayabilelim
            const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

            collector.on('collect', async (i: any) => {
                
                if (i.isStringSelectMenu()) {
                    const action = i.values[0];

                    if (action === 'sifirla_iptal') {
                        await i.update({ content: `${EMOJIS.ERROR} İşlem iptal edildi.`, embeds: [], components: [] });
                        collector.stop();
                        return;
                    }

                    if (action === 'sifirla_yardim') {
                        await i.update({ embeds: [helpEmbed], components: [row] });
                        return;
                    }

                    // Onay embedi oluşturma
                    const confEmbed = new EmbedBuilder()
                        .setColor(0xFEE75C) // Sarı Uyarı Rengi
                        .setAuthor({ name: '⚠️ İşlem Onayı Bekleniyor' });

                    let statText = '';
                    let actionName = '';

                    if (action === 'sifirla_mesaj') {
                        actionName = 'Mesaj istatistikleri';
                        if (resetAll) {
                            const total = db.getMessageTotal(message.guild.id, null)?.total_count || 0;
                            statText = `Şu anda tüm sunucuda toplam **${total}** mesaj verisi bulunuyor.`;
                        } else {
                            const total = db.getMessageActivity(message.guild.id, targetId, null)?.total_count || 0;
                            statText = `Bu hedefin şu anda **${total}** mesajı bulunuyor.`;
                        }
                    } else if (action === 'sifirla_ses') {
                        actionName = 'Ses istatistikleri';
                        if (resetAll) {
                            const total = db.getVoiceTotal(message.guild.id, null)?.total_seconds || 0;
                            statText = `Şu anda tüm sunucuda toplam **${(total / 3600).toFixed(1)} saat** ses verisi bulunuyor.`;
                        } else {
                            const total = db.getVoiceActivity(message.guild.id, targetId, null)?.total_seconds || 0;
                            statText = `Bu hedefin şu anda **${(total / 3600).toFixed(1)} saat** ses verisi bulunuyor.`;
                        }
                    } else if (action === 'sifirla_rank') {
                        actionName = 'Seviye (Rank) verileri';
                        if (resetAll) {
                            statText = `Sunucudaki tüm kullanıcıların XP ve Seviye verileri sıfırlanacak.`;
                        } else {
                            const userLevel = db.getUserLevel(targetId, message.guild.id);
                            statText = `Bu hedefin şu anda **Seviye: ${userLevel ? userLevel.level : 0} | XP: ${userLevel ? userLevel.xp : 0}** verisi bulunuyor.`;
                        }
                    }

                    confEmbed.setDescription(`Şu anda işlem yapılacak hedef: **${targetDisplay}**\nSıfırlanacak Veri: **${actionName}**\n\n${EMOJIS.CHART} ${statText}\n\n**Bu işlemi kalıcı olarak onaylıyor musunuz? Geri alınamaz!**`);

                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`sifirla_onay_${action}`).setLabel('Evet, Sıfırla').setEmoji('✅').setStyle(ButtonStyle.Success),
                        new ButtonBuilder().setCustomId('sifirla_iptal').setLabel('Hayır, İptal Et').setEmoji('✖️').setStyle(ButtonStyle.Danger)
                    );

                    const confirmRes = await i.reply({ embeds: [confEmbed], components: [confirmRow], flags: 64, withResponse: true });
                    const ephemeralMsg = confirmRes?.resource?.message || confirmRes;

                    const confirmCollector = ephemeralMsg.createMessageComponentCollector({ time: 60000 });

                    confirmCollector.on('collect', async (ci: any) => {
                        const confirmAction = ci.customId;

                        if (confirmAction === 'sifirla_iptal') {
                            await ci.update({ content: `${EMOJIS.ERROR} İşlem iptal edildi.`, embeds: [], components: [] });
                            confirmCollector.stop();
                            return;
                        }

                        if (confirmAction.startsWith('sifirla_onay_')) {
                            const originalAction = confirmAction.replace('sifirla_onay_', ''); // sifirla_ses, sifirla_mesaj, vs
                            let success = false;
                            let actionName = '';

                            if (originalAction === 'sifirla_ses') {
                                success = db.resetUserVoiceStats(message.guild.id, targetId);
                                actionName = 'Ses istatistikleri';
                            } else if (originalAction === 'sifirla_rank') {
                                success = db.resetUserRank(message.guild.id, targetId);
                                actionName = 'Seviye (Rank) verileri';
                            } else if (originalAction === 'sifirla_mesaj') {
                                success = db.resetUserMessageStats(message.guild.id, targetId);
                                actionName = 'Mesaj istatistikleri';
                            }

                            const resultEmbed = new EmbedBuilder().setColor(success ? 0x57F287 : 0xED4245);

                            if (success) {
                                if (resetAll) {
                                    resultEmbed.setDescription(`${EMOJIS.SUCCESS} Sunucudaki tüm üyelerin **${actionName}** başarıyla sıfırlandı!`);
                                } else {
                                    const targetDisplayMsg = targetUser ? `<@${targetId}> adlı hedefin` : 'kendi';
                                    resultEmbed.setDescription(`${EMOJIS.SUCCESS} Başarıyla ${targetDisplayMsg} **${actionName}** sıfırlandı!`);
                                }
                            } else {
                                resultEmbed.setDescription(`${EMOJIS.ERROR} **${actionName}** sıfırlanırken bir hata oluştu.`);
                            }

                            await ci.update({ embeds: [resultEmbed], components: [] });
                            confirmCollector.stop();
                        }
                    });
                }
            });

            collector.on('end', () => {
                if (msg.editable) {
                    msg.edit({ components: [] }).catch(() => {});
                }
            });

            return;
        }

        // --- DİREKT (HIZLI) SIFIRLAMA İŞLEMLERİ (Örn: .ranksıfırla) ---
        let success = false;
        let actionName = '';

        try {
            switch (commandName) {
                case 'mesajsıfırla':
                case 'mesajsifirla':
                    success = db.resetUserMessageStats(message.guild.id, targetId);
                    actionName = 'Mesaj istatistikleri';
                    break;
                case 'sessıfırla':
                case 'sessifirla':
                    success = db.resetUserVoiceStats(message.guild.id, targetId);
                    actionName = 'Ses istatistikleri';
                    break;
                case 'ranksıfırla':
                case 'ranksifirla':
                    success = db.resetUserRank(message.guild.id, targetId);
                    actionName = 'Seviye (Rank) verileri';
                    break;
                case 'davetsıfırla':
                case 'davetsifirla':
                case 'repsıfırla':
                case 'repsifirla':
                case 'kullanıcıadlarınısıfırla':
                case 'kullaniciadlarinisifirla':
                    return message.reply({ content: `${EMOJIS.WARN} Bu veri türü için sıfırlama sistemi henüz aktif değildir.` });
                case 'banaffi':
                case 'banaffı':
                    if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) {
                        return message.reply({ content: `${EMOJIS.ERROR} Bu işlem için **Üyeleri Yasakla** yetkisine sahip olmalısın.` });
                    }
                    message.reply({ content: `${EMOJIS.LOADING} Sunucudaki tüm yasaklamalar kaldırılıyor...` }).then(async (msg: any) => {
                        const bans = await message.guild.bans.fetch();
                        if (bans.size === 0) return msg.edit({ content: '<:nc_error:1586389445400076321> Sunucuda yasaklı kullanıcı bulunmuyor.' });
                        
                        let count = 0;
                        for (const ban of bans.values()) {
                            await message.guild.bans.remove(ban.user.id, `Toplu ban affı - ${message.author.tag}`).catch(() => {});
                            count++;
                        }
                        msg.edit({ content: `${EMOJIS.SUCCESS} Toplam **${count}** kullanıcının yasaklaması kaldırıldı!` });
                    });
                    return; 
                default:
                    return message.reply({ content: `${EMOJIS.ERROR} Bilinmeyen bir sıfırlama komutu kullanıldı.` });
            }

            if (success) {
                if (resetAll) {
                    message.reply({ content: `${EMOJIS.SUCCESS} Sunucudaki tüm üyelerin **${actionName}** başarıyla sıfırlandı!` });
                } else {
                    const targetDisplayMsg = targetUser ? `<@${targetId}> kullanıcısının` : 'kendi';
                    message.reply({ content: `${EMOJIS.SUCCESS} Başarıyla ${targetDisplayMsg} **${actionName}** sıfırlandı!` });
                }
            } else {
                message.reply({ content: `${EMOJIS.ERROR} **${actionName}** sıfırlanırken bir hata oluştu.` });
            }

        } catch (error) {
            console.error('Sıfırlama hatası:', error);
            message.reply({ content: `${EMOJIS.ERROR} İşlem sırasında sistemsel bir hata oluştu.` });
        }
    }
};
