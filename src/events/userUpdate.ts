import { Events, EmbedBuilder } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');
import EMOJIS = require('../utils/emojis');

export = {
    name: Events.UserUpdate,

    async execute(oldUser: any, newUser: any) {
        try {
            // Sadece bot olmayan kullanıcıları kontrol et
            if (newUser.bot) return;

            // Değişiklikleri kontrol et
            const changes = [];

            // İsim (Username) Değişikliği
            if (oldUser.username !== newUser.username) {
                changes.push({
                    name: '<:member:1521966645734543570> Kullanıcı Adı Değişikliği',
                    value: `**Eski:** \`${oldUser.username}\`\n**Yeni:** \`${newUser.username}\``
                });
            }

            // Görünen İsim (Global Name) Değişikliği
            if (oldUser.globalName !== newUser.globalName) {
                changes.push({
                    name: '<:board:1521969761037062355> Görünen İsim Değişikliği',
                    value: `**Eski:** \`${oldUser.globalName || 'Yok'}\`\n**Yeni:** \`${newUser.globalName || 'Yok'}\``
                });
            }

            // Avatar Değişikliği
            if (oldUser.avatar !== newUser.avatar) {
                const oldAvatar = oldUser.avatarURL({ dynamic: true }) || 'Yok';
                const newAvatar = newUser.avatarURL({ dynamic: true }) || 'Yok';
                
                changes.push({
                    name: '<:member:1521966645734543570> Avatar Değişikliği',
                    value: `[Eski Avatar](${oldAvatar}) ${EMOJIS.getEmoji('RIGHT')} [Yeni Avatar](${newAvatar})`
                });
            }

            // Banner Değişikliği
            if (oldUser.banner !== newUser.banner) {
                const oldBanner = oldUser.bannerURL({ dynamic: true }) || 'Yok';
                const newBanner = newUser.bannerURL({ dynamic: true }) || 'Yok';
                
                changes.push({
                    name: '<:board:1521969761037062355> Banner Değişikliği',
                    value: `[Eski Banner](${oldBanner}) ${EMOJIS.getEmoji('RIGHT')} [Yeni Banner](${newBanner})`
                });
            }

            // Eğer hiçbir değişiklik yoksa veya değişiklik desteklenmiyorsa dön
            if (changes.length === 0) {
                // Sadece hata ayıklama için (isteğe bağlı)
                // console.log(`[Profil Log] userUpdate Değişiklik bulunamadı: ${newUser.tag}`);
                return;
            }

            console.log(`[Profil Log] userUpdate tetiklendi: ${newUser.tag} (${newUser.id})`);
            console.log(`[Profil Log] Değişiklikler bulundu: ${changes.map(c => c.name).join(', ')}`);

            // Tüm sunucuları döngüye al
            for (const guild of newUser.client.guilds.cache.values()) {
                // Sunucuda profil log kanalı ayarlı mı kontrol et
                const logData = db.getProfilLogChannel(guild.id);
                if (!logData) continue;

                // Kullanıcı bu sunucuda var mı?
                const member = await guild.members.fetch(newUser.id).catch(() => null);
                if (!member) {
                    continue;
                }

                const logChannelId = logData.log_channel_id;

                const embed = new EmbedBuilder()
                    .setColor(0x9B59B6) // Mor
                    .setTitle('🔄 Kullanıcı Profili Güncellendi!')
                    .setThumbnail(newUser.displayAvatarURL({ dynamic: true }))
                    .setDescription(`**Kullanıcı:** ${newUser} (\`${newUser.id}\`) profilini güncelledi.`)
                    .addFields(changes)
                    .setTimestamp()
                    .setFooter({ text: `${guild.name} • Profil Logu`, iconURL: guild.iconURL() });

                // Avatar veya banner değişmişse büyük resmi embed'e ekle
                if (oldUser.avatar !== newUser.avatar && newUser.avatar) {
                    embed.setImage(newUser.avatarURL({ dynamic: true, size: 512 }));
                } else if (oldUser.banner !== newUser.banner && newUser.banner) {
                    embed.setImage(newUser.bannerURL({ dynamic: true, size: 512 }));
                }

                await webhookLogger.send(guild, logChannelId, 'profil', { embeds: [embed] });
            }

        } catch (error) {
            console.error('Kullanıcı güncelleme logu hatası:', error);
        }
    }
};
