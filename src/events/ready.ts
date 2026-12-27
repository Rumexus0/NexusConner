import { Events, REST, Routes, ActivityType } from 'discord.js';
import { joinVoiceChannel, entersState, VoiceConnectionStatus } from '@discordjs/voice';
import db = require('../handlers/databaseHandler');
require('dotenv').config();

export = {
    name: Events.ClientReady,
    once: true,
    async execute(client: any) {
        // BOT İLE İLGİLİ DAVET ÖN BELLEĞİNİ BAŞLAT
        try {
            const inviteHandler = require('../handlers/inviteHandler');
            await inviteHandler.initCache(client);
        } catch (inviteErr: any) {
            console.error('Davet önbellek başlatma hatası:', inviteErr);
        }

        // Botun durumunu ayarla
        client.user.setPresence({
            activities: [{ name: `${client.guilds.cache.size} Sunucu`, type: ActivityType.Watching }],
            status: 'online',
        });

        // OTOMATİK SES KANALINA BAĞLANMA (VERİTABANI İLE)
        const autoVoiceChannels = db.getAllAutoVoiceChannels();

        if (autoVoiceChannels && autoVoiceChannels.length > 0) {
            for (const record of autoVoiceChannels) {
                try {
                    const voiceChannel = await client.channels.fetch(record.channel_id).catch(() => null);

                    if (voiceChannel && voiceChannel.isVoiceBased()) {
                        let connection = joinVoiceChannel({
                            channelId: voiceChannel.id,
                            guildId: voiceChannel.guild.id,
                            adapterCreator: voiceChannel.guild.voiceAdapterCreator,
                            selfDeaf: true,
                            selfMute: true,
                        });

                        try {
                            // Bağlantı hazır olana kadar bekle
                            await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
                            console.log(`🔊 Otomatik olarak ${voiceChannel.name} (${voiceChannel.guild.name}) kanalına bağlandım! 🎵`);
                        } catch (err: any) {
                            console.error(`❌ ${record.guild_id} sunucusunda ses bağlantısı hatası (${err.message}). Bağlantı temizlenip yeniden deneniyor...`);
                            connection.destroy();
                            
                            // Hata durumunda (örneğin ENOTFOUND DNS hatası) 5 saniye bekleyip tekrar dene
                            setTimeout(async () => {
                                try {
                                    connection = joinVoiceChannel({
                                        channelId: voiceChannel.id,
                                        guildId: voiceChannel.guild.id,
                                        adapterCreator: voiceChannel.guild.voiceAdapterCreator,
                                        selfDeaf: true,
                                        selfMute: true,
                                    });
                                    await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
                                    console.log(`🔊 (Tekrar Deneme) ${voiceChannel.name} kanalına başarıyla bağlandım!`);
                                } catch (retryErr: any) {
                                    connection.destroy();
                                    console.error(`❌ ${record.guild_id} sunucusuna tekrar deneme de başarısız oldu:`, retryErr.message);
                                }
                            }, 5000);
                        }
                    } else {
                        console.log(`❌ Ses kanalı bulunamadı veya geçersiz! (Kanal ID: ${record.channel_id})`);
                        db.deleteAutoVoiceChannel(record.guild_id);
                    }
                } catch (error: any) {
                    console.error(`❌ ${record.guild_id} sunucusunda beklenmedik hata:`, error.message);
                }
            }
        } else {
            console.log('ℹ️  Veritabanında kayıtlı otomatik ses kanalı bulunamadı.');
        }

        // Config'den ayarı kontrol et - GÜVENLİ ERİŞİM
        const autoDeploy = client.config?.settings?.autoDeploySlash;
        if (!autoDeploy) {
            console.log('ℹ️  Auto slash komut deploy kapalı.');
            return;
        }

        // Token kontrolü
        if (!process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN === 'your_bot_token_here') {
            console.log('❌ HATA: DISCORD_TOKEN ayarlanmamış!');
            return;
        }

        try {
            const rest = new REST().setToken(process.env.DISCORD_TOKEN);

            console.log('🔄 Slash komutları kaydediliyor...');

            const commands = Array.from(client.slashCommands.values()).map((command: any) => command.data.toJSON());

            if (commands.length === 0) {
                console.log('⚠️  Kaydedilecek slash komutu bulunamadı.');
                return;
            }

            await rest.put(
                Routes.applicationCommands(process.env.CLIENT_ID!),
                { body: commands }
            );

            console.log(`✅ ${commands.length} slash komutu (Global) olarak kaydedildi!`);
        } catch (error: any) {
            console.error('❌ Komut kaydedilirken hata:', error.message);
        }

    },
};
