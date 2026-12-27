import { Events, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

// NexusConner Bot Client ID
const NEXUS_BOT_ID = '1505650826587410533';
const NEXUS_INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${NEXUS_BOT_ID}&permissions=8&scope=bot%20applications.commands`;

export = {
    name: Events.GuildCreate,
    async execute(guild: any) {
        const client = guild.client;
        console.log(`[BİLGİ] NexusMusic yeni bir sunucuya katıldı: ${guild.name}`);

        // ═══ NEXUSCONNER BAĞLANTI SİSTEMİ ═══
        // NexusConner botunun sunucuda olup olmadığını kontrol et
        try {
            const nexusMember = guild.members.cache.get(NEXUS_BOT_ID) || await guild.members.fetch(NEXUS_BOT_ID).catch(() => null);

            if (!nexusMember) {
                // NexusConner sunucuda yok — bildir
                const embed = new EmbedBuilder()
                    .setColor(0xFF6B6B)
                    .setTitle('⚠️ NexusConner Ana Bot Eksik!')
                    .setDescription(
                        `Merhaba! Ben **NexusMusic**. 🎶\n\n` +
                        `Tam deneyim için ana bot **NexusConner**'ı da sunucunuza eklemeniz gerekiyor!\n` +
                        `NexusConner; moderasyon, kayıt, seviye, istatistik, koruma ve daha birçok sistem sunar.\n\n` +
                        `**Aşağıdaki butona tıklayarak NexusConner'ı da sunucunuza ekleyin!**`
                    )
                    .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
                    .setFooter({ text: `${client.user.username} • NexusMusic Sistemi` })
                    .setTimestamp();

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('🤖 NexusConner Ekle')
                        .setURL(NEXUS_INVITE_URL)
                        .setStyle(ButtonStyle.Link)
                );

                // Sunucu sahibine DM gönder
                try {
                    const owner = await guild.fetchOwner();
                    if (owner) {
                        await owner.send({ embeds: [embed], components: [row] }).catch(() => {});
                        console.log(`[NEXUS-LINK] Sunucu sahibine (${owner.user.tag}) NexusConner davet linki gönderildi.`);
                    }
                } catch (e: any) {
                    console.log(`[NEXUS-LINK] Sunucu sahibine DM gönderilemedi: ${e.message}`);
                }

                // Sunucunun ilk yazılabilir kanalına mesaj gönder
                try {
                    const systemChannel = guild.systemChannel;
                    const firstTextChannel = systemChannel || guild.channels.cache
                        .filter((ch: any) => ch.isTextBased() && !ch.isVoiceBased() && ch.permissionsFor(guild.members.me)?.has('SendMessages'))
                        .sort((a: any, b: any) => a.position - b.position)
                        .first();

                    if (firstTextChannel) {
                        await firstTextChannel.send({ embeds: [embed], components: [row] });
                        console.log(`[NEXUS-LINK] #${firstTextChannel.name} kanalına NexusConner davet mesajı gönderildi.`);
                    }
                } catch (e: any) {
                    console.log(`[NEXUS-LINK] Kanala mesaj gönderilemedi: ${e.message}`);
                }
            } else {
                console.log(`[NEXUS-LINK] NexusConner zaten ${guild.name} sunucusunda mevcut.`);
            }
        } catch (error: any) {
            console.error('[NEXUS-LINK] NexusConner kontrol hatası:', error.message);
        }
    },
};
