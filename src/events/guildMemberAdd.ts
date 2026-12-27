import { Events, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');

export = {
    name: Events.GuildMemberAdd,

    async execute(member: any, client: any) {
        try {
            const guild = member.guild;
            
            // Panel istatistikleri için üye girişi kaydet
            try {
                db.addMemberJoin(guild.id, member.id);
            } catch (e) {}

            // Davet Takip Sistemi (Invite Tracker)
            try {
                const inviteHandler = require('../handlers/inviteHandler');
                await inviteHandler.handleMemberAdd(member);
            } catch (e) {
                console.error('Davet takip hatası:', e);
            }

            // Üye log kanalını veritabanından al
            const logData = db.getUyeLogChannel(guild.id);
            if (logData) {
                const logChannelId = logData.log_channel_id;

                // Hesap oluşturulma tarihini ve yaşını hesapla
                const createdTimestamp = member.user.createdTimestamp;
                const now = Date.now();
                const accountAgeMs = now - createdTimestamp;
                const accountAgeDays = Math.floor(accountAgeMs / (1000 * 60 * 60 * 24));
                
                // Şüpheli hesap kontrolü (7 günden daha yeni)
                const isSuspicious = accountAgeDays < 7;
                const warningText = isSuspicious 
                    ? '<:nc_warn:1586389557107101698> **DİKKAT: Bu hesap yeni oluşturulmuş! (Şüpheli)**' 
                    : '<:nc_success:1586389522743164950> Güvenli Hesap';

                const embed = new EmbedBuilder()
                    .setColor(isSuspicious ? 0xE74C3C : 0x2ECC71) // Şüpheli ise kırmızı, değilse yeşil
                    .setTitle('📥 Sunucuya Yeni Üye Katıldı!')
                    .setDescription(`**${member.user.tag}** (\`${member.id}\`) sunucuya katıldı.`)
                    .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:date:1521967740913713282> Hesap Oluşturulma', value: `<t:${Math.floor(createdTimestamp / 1000)}:F>\n(<t:${Math.floor(createdTimestamp / 1000)}:R>)`, inline: false },
                        { name: '<:questionmark:1521967179543875594> Durum', value: warningText, inline: false },
                        { name: '<:toplam_rol:1522214370862694453> Sunucu Üye Sayısı', value: `**${guild.memberCount}** üye`, inline: true }
                    )
                    .setTimestamp()
                    .setFooter({ 
                        text: `Sunucu: ${guild.name} • Üye Giriş Logu`,
                        iconURL: guild.iconURL() 
                    });

                await webhookLogger.send(guild, logChannelId, 'uye', { embeds: [embed] });
            }

            // --- HOŞ GELDİN MESAJI BAŞLANGICI ---
            const welcomeData = db.getHosgeldinKanal(guild.id);
            if (welcomeData) {
                const welcomeChannelId = welcomeData.channel_id;
                const welcomeChannel = guild.channels.cache.get(welcomeChannelId);
                
                if (welcomeChannel) {
                    const guildSettings = db.getGuildSettings(guild.id) || {};
                    let welcomeMessage = guildSettings.welcome_message || `Hoşgeldin {user} Seninle Birlikte {memberCount} Kişiyiz`;
                    
                    welcomeMessage = welcomeMessage
                        .replace(/{user}/g, member.toString())
                        .replace(/{memberCount}/g, guild.memberCount.toString());

                    await welcomeChannel.send(welcomeMessage).catch(console.error);
                }
            }
            // --- HOŞ GELDİN MESAJI BİTİŞİ ---

            // --- OTOROL BAŞLANGICI ---
            const guildSettings = db.getGuildSettings(guild.id);
            if (guildSettings && guildSettings.auto_role_enabled && guildSettings.auto_role_id) {
                const roleId = guildSettings.auto_role_id;
                const role = guild.roles.cache.get(roleId);
                
                if (role && guild.members.me && guild.members.me.permissions && guild.members.me.permissions.has('ManageRoles') && role.position < guild.members.me.roles.highest.position) {
                    await member.roles.add(role).catch(console.error);

                    // Otorol loguna sade bir mesaj gönder
                    const otorolLogData = db.getOtorolLogChannel(guild.id);
                    if (otorolLogData) {
                        const otorolLogChannelId = otorolLogData.log_channel_id;
                        await webhookLogger.send(guild, otorolLogChannelId, 'rol', {
                            content: `${EMOJIS.SUCCESS} ${member} (\`${member.id}\`) sunucuya katıldı ve **${role.name}** rolü otomatik olarak verildi.`
                        });
                    }
                }
            }
            // --- OTOROL BİTİŞİ ---

            // --- KAYIT SİSTEMİ BAŞLANGICI ---
            const kayitAyar = db.getKayitAyar(guild.id);
            if (kayitAyar) {
                // Kayıtsız rolünü ver
                if (kayitAyar.kayitsiz_rol) {
                    const kayitsizRole = guild.roles.cache.get(kayitAyar.kayitsiz_rol);
                    if (kayitsizRole && guild.members.me && guild.members.me.permissions && guild.members.me.permissions.has('ManageRoles') && kayitsizRole.position < guild.members.me.roles.highest.position) {
                        await member.roles.add(kayitsizRole).catch(() => {});
                    }
                }

                // Kayıt kanalına bildirim gönder
                if (kayitAyar.kayit_kanal) {
                    const kayitChannel = guild.channels.cache.get(kayitAyar.kayit_kanal);
                    if (kayitChannel) {
                        const botPermissions = kayitChannel.permissionsFor(guild.members.me);
                        if (botPermissions && botPermissions.has('SendMessages')) {
                            
                            let yetkiliPing = '';
                            if (kayitAyar.kayit_yetkili_rol) {
                                yetkiliPing = `<@&${kayitAyar.kayit_yetkili_rol}>`;
                            }

                            const kayitEmbed = new EmbedBuilder()
                                .setColor(0x3498DB)
                                .setTitle('👋 Sunucuya Hoş Geldin!')
                                .setDescription(`Aramıza hoş geldin ${member}! Seninle birlikte **${guild.memberCount}** kişi olduk.\n\nKayıt olmak için lütfen **ismini** sohbete yazarak belirt.\nYetkililerimiz en kısa sürede seninle ilgilenecektir. ${yetkiliPing}`)
                                .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                                .setTimestamp();

                            await kayitChannel.send({ content: `${member} ${yetkiliPing}`, embeds: [kayitEmbed] }).catch(() => {});
                        }
                    }
                }
            }
            // --- KAYIT SİSTEMİ BİTİŞİ ---

        } catch (error) {
            console.error('Üye giriş logu işleme hatası:', error);
        }
    }
};
