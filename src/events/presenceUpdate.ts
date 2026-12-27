import { Events, EmbedBuilder } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');
import EMOJIS = require('../utils/emojis');

export = {
    name: Events.PresenceUpdate,

    async execute(oldPresence: any, newPresence: any) {
        try {
            // Presence null olabilir
            if (!newPresence || !newPresence.user) return;
            
            // Sadece bot olmayan kullanıcıları kontrol et
            if (newPresence.user.bot) return;

            // Değişiklikleri kontrol et
            const changes = [];

            if (oldPresence && oldPresence.user) {
                // İsim (Username) Değişikliği
                if (oldPresence.user.username !== newPresence.user.username) {
                    changes.push({
                        name: `${EMOJIS.getEmoji('USER')} Kullanıcı Adı Değişikliği (Presence)`,
                        value: `**Eski:** \`${oldPresence.user.username}\`\n**Yeni:** \`${newPresence.user.username}\``
                    });
                }

                // Avatar Değişikliği
                if (oldPresence.user.avatar !== newPresence.user.avatar) {
                    const oldAvatar = oldPresence.user.avatarURL({ dynamic: true }) || 'Yok';
                    const newAvatar = newPresence.user.avatarURL({ dynamic: true }) || 'Yok';
                    
                    changes.push({
                        name: `${EMOJIS.getEmoji('IMAGE')} Avatar Değişikliği (Presence)`,
                        value: `[Eski Avatar](${oldAvatar}) ${EMOJIS.getEmoji('RIGHT')} [Yeni Avatar](${newAvatar})`
                    });
                }
            }

            // --- DURUM (CUSTOM STATUS) LOG İŞLEMİ ---
            const oldActivities = oldPresence?.activities || [];
            const newActivities = newPresence.activities || [];
            
            const oldCustomStatus = oldActivities.find((a: any) => a.type === 4); // 4 = Custom
            const newCustomStatus = newActivities.find((a: any) => a.type === 4);

            const getStatusText = (statusObj: any) => {
                if (!statusObj) return 'Yok';
                const emoji = statusObj.emoji ? (statusObj.emoji.id ? `<${statusObj.emoji.animated ? 'a' : ''}:${statusObj.emoji.name}:${statusObj.emoji.id}>` : statusObj.emoji.name) + ' ' : '';
                const text = statusObj.state || '';
                const result = `${emoji}${text}`.trim();
                return result.length > 0 ? result : 'Yok';
            };

            const oldText = getStatusText(oldCustomStatus);
            const newText = getStatusText(newCustomStatus);

            if (oldText !== newText) {
                const durumData = db.getDurumLogChannel(newPresence.guild.id);
                if (durumData) {
                    const durumChannelId = durumData.log_channel_id;
                    const durumEmbed = new EmbedBuilder()
                        .setColor(0x9B59B6) // Mor
                        .setTitle('📝 Özel Durum (Custom Status) Değişti')
                        .setThumbnail(newPresence.user.displayAvatarURL({ dynamic: true }))
                        .setDescription(`**Kullanıcı:** ${newPresence.user} (\`${newPresence.user.id}\`)`)
                        .addFields(
                            { name: 'Eski Durum', value: oldText, inline: false },
                            { name: 'Yeni Durum', value: newText, inline: false }
                        )
                        .setTimestamp()
                        .setFooter({ text: `${newPresence.guild.name} • Özel Durum Logu`, iconURL: newPresence.guild.iconURL() });

                    await webhookLogger.send(newPresence.guild, durumChannelId, 'durum', { embeds: [durumEmbed] });
                }
            }

            // Eğer hiçbir değişiklik yoksa dön
            if (changes.length === 0) return;

            console.log(`[Profil Log] presenceUpdate üzerinden değişiklik bulundu: ${newPresence.user.tag}`);

            // Sunucuda profil log kanalı ayarlı mı kontrol et
            const logData = db.getProfilLogChannel(newPresence.guild.id);
            if (!logData) return;

            const logChannelId = logData.log_channel_id;

            const embed = new EmbedBuilder()
                .setColor(0x3498DB) // Mavi
                .setTitle('🔄 Kullanıcı Profili Güncellendi! (Presence)')
                .setThumbnail(newPresence.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**Kullanıcı:** ${newPresence.user} (\`${newPresence.user.id}\`) profilini güncelledi.`)
                .addFields(changes)
                .setTimestamp()
                .setFooter({ text: `${newPresence.guild.name} • Profil Logu`, iconURL: newPresence.guild.iconURL() });

            // Avatar değişmişse büyük resmi embed'e ekle
            if (oldPresence.user.avatar !== newPresence.user.avatar && newPresence.user.avatar) {
                embed.setImage(newPresence.user.avatarURL({ dynamic: true, size: 512 }));
            }

            await webhookLogger.send(newPresence.guild, logChannelId, 'profil', { embeds: [embed] });

        } catch (error) {
            console.error('Presence güncelleme logu hatası:', error);
        }
    }
};
