import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

const cooldowns = new Map();
const activeCooldownWarnings = new Set();

export = {
    name: 'owner',
    description: 'Sunucunun kurucusunu (sahibini) gösterir',
    category: 'Kullanıcı',

    async execute(message: any, args: any) {
        const cooldownTime = 5000; // 5 saniye (milisaniye cinsinden)
        const now = Date.now();
        const userId = message.author.id;

        // --- NORMAL COOLDOWN KONTROLÜ (5 Saniye) ---
        if (cooldowns.has(userId)) {
            const expirationTime = cooldowns.get(userId) + cooldownTime;
            if (now < expirationTime) {
                if (!activeCooldownWarnings.has(userId)) {
                    activeCooldownWarnings.add(userId);
                    const unixTimestamp = Math.floor(expirationTime / 1000);
                    const timeLeftMs = expirationTime - now;
                    message.reply(`${EMOJIS.CLOCK} | **${message.author.username}**! Yavaşla ve komutu tekrar dene **<t:${unixTimestamp}:R>**`).then((msg: any) => {
                        setTimeout(() => msg.delete().catch(() => {}), timeLeftMs); // Geri sayım bittiği an uyarı mesajını sil
                    });
                }
                return; // Zaten uyarı atıldıysa sessizce yok say
            }
        }

        cooldowns.set(userId, now);
        setTimeout(() => {
            cooldowns.delete(userId);
            activeCooldownWarnings.delete(userId); // Cooldown bitince kilidi aç
        }, cooldownTime);

        try {
            // Sunucu sahibini (owner) bul
            const owner = await message.guild.fetchOwner();

            const embed = new EmbedBuilder()
                .setColor('#FFD700') // Altın sarısı (taç rengi)
                .setTitle('<:kral:1522213023266246666> Sunucu Sahibi')
                .setDescription(`Bu sunucunun kurucusu ve tacın sahibi:\n\n**${owner.user.tag}** (<@${owner.id}>)`)
                .setThumbnail(owner.user.displayAvatarURL({ dynamic: true, size: 256 }))
                .setFooter({
                    text: `${message.guild.name} • Owner`,
                    iconURL: message.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await message.reply({
                embeds: [embed],
                allowedMentions: { parse: [] } // Etiket gitmesin (rahatsız etmemek için)
            });

        } catch (error) {
            console.error('Owner komutu hatası:', error);
            await message.reply(`${EMOJIS.ERROR} Sunucu sahibi bulunurken bir hata oluştu.`);
        }
    }
};
