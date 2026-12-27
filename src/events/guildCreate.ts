import { Events, ActivityType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../utils/emojis');

// Q Bot Client ID
const Q_BOT_ID = '1537093482303332453';
const Q_INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${Q_BOT_ID}&permissions=36793344&scope=bot%20applications.commands`;

export = {
    name: Events.GuildCreate,
    async execute(guild: any) {
        const client = guild.client;

        // Botun durumunu günceller
        client.user.setPresence({
            activities: [{ name: `${client.guilds.cache.size} Sunucu`, type: ActivityType.Watching }],
            status: 'online',
        });

        console.log(`[BİLGİ] Yeni bir sunucuya katıldım: ${guild.name}. Güncel sunucu sayısı: ${client.guilds.cache.size}`);

        // ═══ Q BOT BAĞLANTI SİSTEMİ ═══
        // Q botunun sunucuda olup olmadığını kontrol et
        try {
            const qBotMember = guild.members.cache.get(Q_BOT_ID) || await guild.members.fetch(Q_BOT_ID).catch(() => null);

            if (!qBotMember) {
                // NexusMusic botu sunucuda yok — sunucu sahibine bildir ve kanala mesaj at
                const embed = new EmbedBuilder()
                    .setColor(0x1DB954)
                    .setTitle('🎶 Nexus Müzik Botu Eksik!')
                    .setDescription(
                        `Merhaba! Ben **${client.user.username}**, sunucunuza başarıyla katıldım! ${EMOJIS.PARTY}\n\n` +
                        `Tam deneyim için **müzik botum NexusMusic**'i de eklemeniz gerekiyor.\n` +
                        `NexusMusic botu; YouTube, Spotify ve SoundCloud'dan müzik çalma, playlist yönetimi, şarkı sözleri ve daha fazlasını sunar.\n\n` +
                        `**Aşağıdaki butona tıklayarak Q'yu da sunucunuza ekleyin!**`
                    )
                    .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
                    .setFooter({ text: `${client.user.username} • Bağlantılı Bot Sistemi` })
                    .setTimestamp();

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('🎵 Q Müzik Botunu Ekle')
                        .setURL(Q_INVITE_URL)
                        .setStyle(ButtonStyle.Link)
                );

                // Sunucu sahibine DM gönder
                try {
                    const owner = await guild.fetchOwner();
                    if (owner) {
                        await owner.send({ embeds: [embed], components: [row] }).catch(() => { });
                        console.log(`[Q-LINK] Sunucu sahibine (${owner.user.tag}) Q bot davet linki gönderildi.`);
                    }
                } catch (e: any) {
                    console.log(`[Q-LINK] Sunucu sahibine DM gönderilemedi: ${e.message}`);
                }

                // Ayrıca sunucunun ilk yazılabilir kanalına da mesaj gönder
                try {
                    const systemChannel = guild.systemChannel;
                    const firstTextChannel = systemChannel || guild.channels.cache
                        .filter((ch: any) => ch.isTextBased() && !ch.isVoiceBased() && ch.permissionsFor(guild.members.me)?.has('SendMessages'))
                        .sort((a: any, b: any) => a.position - b.position)
                        .first();

                    if (firstTextChannel) {
                        await firstTextChannel.send({ embeds: [embed], components: [row] });
                        console.log(`[Q-LINK] #${firstTextChannel.name} kanalına Q bot davet mesajı gönderildi.`);
                    }
                } catch (e: any) {
                    console.log(`[Q-LINK] Kanala mesaj gönderilemedi: ${e.message}`);
                }
            } else {
                console.log(`[Q-LINK] Q botu zaten ${guild.name} sunucusunda mevcut.`);
            }
        } catch (error: any) {
            console.error('[Q-LINK] Q bot kontrol hatası:', error.message);
        }
    },
};
