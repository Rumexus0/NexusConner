import { Events, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');

export = {
    name: Events.VoiceStateUpdate,
    async execute(oldState: any, newState: any) {
        const client = oldState.client;
        const botId = client.user.id;

        // 1. DURUM: Bot ses kanalından ayrıldı, bağlantısı kesildi veya atıldı
        if (oldState.id === botId && oldState.channelId && !newState.channelId) {
            const guildId = oldState.guild.id;
            const musicHandler = client.musicHandler;
            if (musicHandler) {
                const queue = musicHandler.getQueue(guildId);
                if (queue) {
                    console.log(`[Müzik] 🔊 Bot ses kanalından ayrıldı veya atıldı (${oldState.guild.name}). Aktif şarkı, sıra ve oynatma listesi tamamen sonlandırıldı.`);
                    if (queue.textChannel) {
                        const embed = new EmbedBuilder()
                            .setColor(0xFF6B6B)
                            .setDescription(`${EMOJIS.VOICE} **Bot ses kanalından ayrıldığı veya atıldığı için** çalınan şarkı, sıra ve oynatma listesi tamamen sonlandırıldı.`)
                            .setTimestamp();
                        queue.textChannel.send({ embeds: [embed] }).catch(() => {});
                    }
                    musicHandler.stop(guildId);
                }

                // Bot kanaldan ayrıldığı için kanal durumunu temizle
                try {
                    if (oldState.channel && typeof oldState.channel.setStatus === 'function') {
                        oldState.channel.setStatus('').catch(() => {});
                    } else if (client.rest && oldState.channelId) {
                        client.rest.put(`/channels/${oldState.channelId}/voice-status`, { body: { status: '' } }).catch(() => {});
                    }
                } catch (e) {}
            }
            return;
        }

        // 2. DURUM: Bot ses kanalında yalnız kaldıysa (Tüm üyeler çıktıysa)
        const myVoiceChannelId = newState.guild.members.me?.voice?.channelId;
        if (myVoiceChannelId) {
            const voiceChannel = newState.guild.channels.cache.get(myVoiceChannelId);
            if (voiceChannel) {
                const humanMembers = voiceChannel.members.filter((m: any) => !m.user.bot);
                const musicHandler = client.musicHandler;
                const queue = musicHandler?.getQueue(newState.guild.id);

                if (humanMembers.size === 0) {
                    // Odada sadece botlar kaldıysa 60 saniye sonra kanaldan ayrıl ve sırayı bitir
                    if (queue && !queue._aloneTimeout) {
                        queue._aloneTimeout = setTimeout(() => {
                            const ch = newState.guild.channels.cache.get(myVoiceChannelId);
                            if (ch && ch.members.filter((m: any) => !m.user.bot).size === 0) {
                                console.log(`[Müzik] ℹ️ Ses kanalında kimse kalmadığı için bağlantı ve sıra sonlandırıldı (${newState.guild.name}).`);
                                if (queue.textChannel) {
                                    const embed = new EmbedBuilder()
                                        .setColor(0xFF6B6B)
                                        .setDescription(`${EMOJIS.INFO} Ses kanalında kimse kalmadığı için müzik oturumu sonlandırıldı.`)
                                        .setTimestamp();
                                    queue.textChannel.send({ embeds: [embed] }).catch(() => {});
                                }
                                musicHandler.stop(newState.guild.id);
                            }
                            if (queue) queue._aloneTimeout = null;
                        }, 60000);
                    }
                } else {
                    // Kullanıcı odaya geri geldiyse sayacı sıfırla
                    if (queue && queue._aloneTimeout) {
                        clearTimeout(queue._aloneTimeout);
                        queue._aloneTimeout = null;
                    }
                }
            }
        }
    }
};

