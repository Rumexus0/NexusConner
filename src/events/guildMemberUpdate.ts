import { Events, EmbedBuilder } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');
import EMOJIS = require('../utils/emojis');

export = {
    name: Events.GuildMemberUpdate,

    async execute(oldMember: any, newMember: any) {
        try {
            // Sadece bot olmayan kullanıcıları kontrol et
            if (newMember.user.bot) return;

            // Değişiklikleri kontrol et
            const changes = [];

            // Sunucu İçi Takma Ad (Nickname) Değişikliği
            if (oldMember.nickname !== newMember.nickname) {
                changes.push({
                    name: '<:board:1521969761037062355> Sunucu İçi İsim (Nickname) Değişikliği',
                    value: `**Eski:** \`${oldMember.nickname || 'Yok'}\`\n**Yeni:** \`${newMember.nickname || 'Yok'}\``
                });
            }

            // Sunucu İçi Avatar Değişikliği
            if (oldMember.avatar !== newMember.avatar) {
                const oldAvatar = oldMember.avatarURL({ dynamic: true }) || 'Yok';
                const newAvatar = newMember.avatarURL({ dynamic: true }) || 'Yok';
                
                changes.push({
                    name: '<:member:1521966645734543570> Sunucu Avatarı Değişikliği',
                    value: `[Eski Avatar](${oldAvatar}) ${EMOJIS.getEmoji('RIGHT')} [Yeni Avatar](${newAvatar})`
                });
            }

            // Eğer hiçbir değişiklik yoksa dön
            if (changes.length === 0) {
                // Sadece hata ayıklama için (isteğe bağlı)
                // console.log(`[Profil Log] guildMemberUpdate Değişiklik bulunamadı: ${newMember.user.tag}`);
                return;
            }

            console.log(`[Profil Log] guildMemberUpdate tetiklendi: ${newMember.user.tag} (Sunucu: ${newMember.guild.name})`);
            console.log(`[Profil Log] Değişiklikler bulundu: ${changes.map(c => c.name).join(', ')}`);

            // Sunucuda profil log kanalı ayarlı mı kontrol et
            const logData = db.getProfilLogChannel(newMember.guild.id);
            if (!logData) return; // Ayarlı değilse sadece konsola loglar, embed atmaz

            const logChannelId = logData.log_channel_id;

            const embed = new EmbedBuilder()
                .setColor(0xE67E22) // Turuncu
                .setTitle('🔄 Sunucu Profili Güncellendi!')
                .setThumbnail(newMember.displayAvatarURL({ dynamic: true }))
                .setDescription(`**Kullanıcı:** ${newMember.user} (\`${newMember.id}\`) sunucu profilini güncelledi.`)
                .addFields(changes)
                .setTimestamp()
                .setFooter({ text: `${newMember.guild.name} • Profil Logu`, iconURL: newMember.guild.iconURL() });

            // Avatar değişmişse büyük resmi embed'e ekle
            if (oldMember.avatar !== newMember.avatar && newMember.avatar) {
                embed.setImage(newMember.avatarURL({ dynamic: true, size: 512 }));
            }

            await webhookLogger.send(newMember.guild, logChannelId, 'profil', { embeds: [embed] });

        } catch (error) {
            console.error('Kullanıcı sunucu profil güncelleme logu hatası:', error);
        }
    }
};
