import { Events, EmbedBuilder } from 'discord.js';
import db = require('../handlers/databaseHandler');
import webhookLogger = require('../utils/webhookLogger');
import { getTodayUTC } from '../utils/timeRangeHelper';
import EMOJIS = require('../utils/emojis');

// Ses takip sistemi in-memory cache: { 'guildId_userId': joinTimestamp }
const voiceJoinTimestamps = new Map();

/**
 * Seste bulunan kullanıcıların o ana kadar seste kaldıkları süreleri veritabanına yazar.
 */
function flushVoiceTimestamps() {
    const now = Date.now();
    const today = getTodayUTC();

    for (const [trackKey, joinTime] of voiceJoinTimestamps.entries()) {
        if (!joinTime) continue;
        const seconds = Math.floor((now - joinTime) / 1000);
        if (seconds > 0) {
            const [guildId, userId] = trackKey.split('_');
            if (guildId && userId) {
                db.addVoiceSeconds(guildId, userId, today, seconds);
                voiceJoinTimestamps.set(trackKey, now);
            }
        }
    }
}

// Her 60 saniyede bir seste kalan kullanıcıların sürelerini veritabanına kaydet
setInterval(() => {
    try {
        flushVoiceTimestamps();
    } catch (err: any) {
        console.error('Ses süresi otomatik kaydetme hatası:', err.message);
    }
}, 60 * 1000);

export = {
    name: Events.VoiceStateUpdate,
    // Diğer dosyalardan erişim için dışarı aktarıyoruz
    voiceJoinTimestamps,
    flushVoiceTimestamps,

    async execute(oldState: any, newState: any, client: any) {
        try {
            const guild = newState.guild || oldState.guild;
            if (!guild) return;

            const member = newState.member || oldState.member;
            if (!member || member.user.bot) return; // Botların ses logunu tutmayalım

            // === SES AKTİVİTE TAKİBİ ===
            const trackKey = `${guild.id}_${member.id}`;
            const now = Date.now();

            // Sese giriş
            if (!oldState.channelId && newState.channelId) {
                voiceJoinTimestamps.set(trackKey, now);
            }
            // Sesten çıkış
            else if (oldState.channelId && !newState.channelId) {
                const joinTime = voiceJoinTimestamps.get(trackKey);
                if (joinTime) {
                    const seconds = Math.floor((now - joinTime) / 1000);
                    if (seconds > 0) {
                        db.addVoiceSeconds(guild.id, member.id, getTodayUTC(), seconds);
                    }
                    voiceJoinTimestamps.delete(trackKey);
                }
            }
            // Kanal değiştirme (süreyi biriktirip sıfırla)
            else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
                const joinTime = voiceJoinTimestamps.get(trackKey);
                if (joinTime) {
                    const seconds = Math.floor((now - joinTime) / 1000);
                    if (seconds > 0) {
                        db.addVoiceSeconds(guild.id, member.id, getTodayUTC(), seconds);
                    }
                }
                // Yeni kanal için sayacı yeniden başlat
                voiceJoinTimestamps.set(trackKey, now);
            }

            // ═══ ÖZEL ODA SİSTEMİ ═══
            try {
                if (client.ozelOdaHandler) {
                    await client.ozelOdaHandler.handleVoiceStateUpdate(oldState, newState);
                }
            } catch (error: any) {
                console.error('Özel oda voiceState hatası:', error);
            }

            // Ses log kanalını veritabanından al
            const logData = db.getSesLogChannel(guild.id);
            if (!logData) return; // Log kanalı ayarlanmamış

            const logChannelId = logData.log_channel_id;

            const embed = new EmbedBuilder()
                .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                .setTimestamp()
                .setFooter({ 
                    text: `Sunucu: ${guild.name} • Ses Log Sistemi`,
                    iconURL: guild.iconURL() 
                });

            // 1. Giriş Kontrolü (Eski ses kanalı yok, yeni ses kanalı var)
            if (!oldState.channelId && newState.channelId) {
                const channel = newState.channel;
                const channelName = channel ? channel.name : 'Bilinmiyor';
                embed.setColor(0x2ECC71) // Yeşil
                    .setTitle('🔊 Sese Katıldı')
                    .setDescription(`**${member.user.tag}** (\`${member.id}\`) bir ses kanalına katıldı.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Katıldığı Kanal', value: `${channel || 'Bilinmiyor'} (\`${channelName}\`)`, inline: false }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

            // 2. Çıkış Kontrolü (Eski ses kanalı var, yeni ses kanalı yok)
            if (oldState.channelId && !newState.channelId) {
                const channel = oldState.channel;
                const channelName = channel ? channel.name : 'Silinmiş Kanal';
                embed.setColor(0xE74C3C) // Kırmızı
                    .setTitle('🔇 Sesten Ayrıldı')
                    .setDescription(`**${member.user.tag}** (\`${member.id}\`) bir ses kanalından ayrıldı.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Ayrıldığı Kanal', value: `${channel || 'Bilinmiyor'} (\`${channelName}\`)`, inline: false }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

            // 3. Kanal Değiştirme / Taşıma Kontrolü (Eski ses kanalı var, yeni ses kanalı var ve farklı)
            if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
                const oldChannel = oldState.channel;
                const newChannel = newState.channel;
                const oldName = oldChannel ? oldChannel.name : 'Silinmiş Kanal';
                const newName = newChannel ? newChannel.name : 'Bilinmiyor';
                
                embed.setColor(0x3498DB) // Mavi
                    .setTitle('🔄 Ses Kanalı Değiştirdi')
                    .setDescription(`**${member.user.tag}** (\`${member.id}\`) ses kanalını değiştirdi.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Eski Kanal', value: `${oldChannel || 'Bilinmiyor'} (\`${oldName}\`)`, inline: true },
                        { name: '<:ses:1522213507314225152> Yeni Kanal', value: `${newChannel || 'Bilinmiyor'} (\`${newName}\`)`, inline: true }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

            // 4. Mikrofon Susturma / Açma Kontrolü (Kendi kendine)
            if (oldState.selfMute !== newState.selfMute) {
                const stateText = newState.selfMute ? `Susturdu ${EMOJIS.getEmoji('MUTE')}` : `Susturmasını Açtı ${EMOJIS.getEmoji('VOICE')}`;
                const color = newState.selfMute ? 0xE67E22 : 0x2ECC71;
                embed.setColor(color)
                    .setTitle('🎙️ Mikrofon Durumu Değişti')
                    .setDescription(`**${member.user.tag}** mikrofonunu ${newState.selfMute ? 'susturdu' : 'açtı'}.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Kanal', value: `${newState.channel || 'Bilinmiyor'}`, inline: true },
                        { name: '<:board:1521969761037062355> Yeni Durum', value: `**${stateText}**`, inline: false }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

            // 5. Kulaklık Sağırlaştırma / Açma Kontrolü (Kendi kendine)
            if (oldState.selfDeaf !== newState.selfDeaf) {
                const stateText = newState.selfDeaf ? `Sağırlaştırdı ${EMOJIS.getEmoji('MUTE')}` : `Sağırlaştırmasını Açtı ${EMOJIS.getEmoji('VOICE')}`;
                const color = newState.selfDeaf ? 0xE67E22 : 0x2ECC71;
                embed.setColor(color)
                    .setTitle('🎧 Kulaklık Durumu Değişti')
                    .setDescription(`**${member.user.tag}** kulaklığını ${newState.selfDeaf ? 'sağırlaştırdı' : 'açtı'}.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Kanal', value: `${newState.channel || 'Bilinmiyor'}`, inline: true },
                        { name: '<:board:1521969761037062355> Yeni Durum', value: `**${stateText}**`, inline: false }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

            // 6. Sunucu Susturması Kontrolü (Server Mute)
            if (oldState.serverMute !== newState.serverMute) {
                const stateText = newState.serverMute ? `Sunucu Susturması Verildi ${EMOJIS.getEmoji('DOT_RED')}` : `Sunucu Susturması Kaldırıldı ${EMOJIS.getEmoji('DOT_GREEN')}`;
                const color = newState.serverMute ? 0x9B59B6 : 0x2ECC71;
                embed.setColor(color)
                    .setTitle('🔇 Sunucu Susturması Güncellemesi')
                    .setDescription(`**${member.user.tag}** sunucu susturma durumu güncellendi.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Kanal', value: `${newState.channel || 'Bilinmiyor'}`, inline: true },
                        { name: '<:board:1521969761037062355> Yeni Durum', value: `**${stateText}**`, inline: false }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

            // 7. Sunucu Sağırlaştırması Kontrolü (Server Deaf)
            if (oldState.serverDeaf !== newState.serverDeaf) {
                const stateText = newState.serverDeaf ? `Sunucu Sağırlaştırması Verildi ${EMOJIS.getEmoji('DOT_RED')}` : `Sunucu Sağırlaştırması Kaldırıldı ${EMOJIS.getEmoji('DOT_GREEN')}`;
                const color = newState.serverDeaf ? 0x9B59B6 : 0x2ECC71;
                embed.setColor(color)
                    .setTitle('🎧 Sunucu Sağırlaştırması Güncellemesi')
                    .setDescription(`**${member.user.tag}** sunucu sağırlaştırma durumu güncellendi.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Kanal', value: `${newState.channel || 'Bilinmiyor'}`, inline: true },
                        { name: '<:board:1521969761037062355> Yeni Durum', value: `**${stateText}**`, inline: false }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

            // 8. Ekran Paylaşımı / Yayın (Streaming) Kontrolü
            if (oldState.streaming !== newState.streaming) {
                const stateText = newState.streaming ? 'Yayın Başlattı 📺' : `Yayını Sonlandırdı ${EMOJIS.getEmoji('ERROR')}`;
                const color = newState.streaming ? 0x9B59B6 : 0x95A5A6;
                embed.setColor(color)
                    .setTitle('📺 Yayın Durumu Değişti')
                    .setDescription(`**${member.user.tag}** ekran yayını durumunu güncelledi.`)
                    .addFields(
                        { name: '<:member:1521966645734543570> Kullanıcı', value: `${member} (${member.user.tag})`, inline: true },
                        { name: '<:board:1521969761037062355> Kullanıcı ID', value: `\`${member.id}\``, inline: true },
                        { name: '<:ses:1522213507314225152> Kanal', value: `${newState.channel || 'Bilinmiyor'}`, inline: true },
                        { name: '<:board:1521969761037062355> Yeni Durum', value: `**${stateText}**`, inline: false }
                    );

                return await webhookLogger.send(guild, logChannelId, 'ses', { embeds: [embed] });
            }

        } catch (error: any) {
            console.error('Ses logu işleme hatası:', error);
        }
    }
};
