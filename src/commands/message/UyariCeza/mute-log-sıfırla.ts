import { PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'mute-log-sıfırla',
    description: 'Mute log kanalını sıfırlar',
    usage: `.mute-log-sıfırla`,
    category: 'ayarlar',
    permissions: ['Administrator'],
    
    async execute(message: any, args: any) {
        const { guild, member } = message;
        
        if (!member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Yönetici** izni gereklidir!`);
        }
        
        // Mute ayarlarını kontrol et
        const settings = db.getMuteSettings(guild.id);
        if (!settings) {
            return message.reply(`${EMOJIS.ERROR} Mute sistemi ayarlanmamış! Önce \`.mute-rol\` komutu ile rol ayarlayın.`);
        }
        
        // Zaten log kanalı ayarlı değilse
        if (!settings.log_channel_id) {
            const embed = new EmbedBuilder()
                .setColor(0xFEE75C)
                .setTitle('ℹ️ Mute Log Kanalı Zaten Ayarlı Değil')
                .setDescription('Mute log kanalı zaten sıfırlanmış durumda.')
                .addFields(
                    { name: `${EMOJIS.MASK} Mute Rolü`, value: settings.mute_role_id ? `<@&${settings.mute_role_id}>` : 'Ayarlanmamış', inline: true },
                    { name: `${EMOJIS.EDIT} Log Kanalı`, value: `${EMOJIS.ERROR} Ayarlanmamış`, inline: true }
                )
                .setFooter({ text: `Log kanalı ayarlamak için: .mute-log #kanal` });
            
            return message.reply({ embeds: [embed] });
        }
        
        // Mevcut log kanalını kontrol et
        const currentLogChannel = guild.channels.cache.get(settings.log_channel_id);
        const channelInfo = currentLogChannel ? `${currentLogChannel} (${currentLogChannel.name})` : `\`${settings.log_channel_id}\` (Kanal bulunamadı)`;
        
        // Onay embed'i
        const confirmEmbed = new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle('⚠️ MUTE LOG KANALINI SIFIRLA')
            .setDescription('Mute log kanalını sıfırlamak istediğinize emin misiniz?')
            .addFields(
                { name: `${EMOJIS.EDIT} Mevcut Log Kanalı`, value: channelInfo, inline: false },
                { name: `${EMOJIS.MASK} Mute Rolü`, value: `<@&${settings.mute_role_id}>`, inline: true },
                { name: `${EMOJIS.TARGET} Sunucu`, value: guild.name, inline: true }
            )
            .addFields(
                { name: `${EMOJIS.WARN} Uyarı`, value: 'Bu işlem log kanalı ayarını **sadece sıfırlar**.\nMute kayıtları ve rolleri **silinmez**!', inline: false }
            )
            .setFooter({ text: 'Onaylamak için "evet" yazın, iptal için "hayır"' });
        
        await message.reply({ embeds: [confirmEmbed] });
        
        // Onay bekleyelim
        const filter = (m: any) => m.author.id === member.id && 
                          ['evet', 'hayır', 'cancel', 'iptal'].includes(m.content.toLowerCase());
        
        try {
            const collected = await message.channel.awaitMessages({
                filter,
                max: 1,
                time: 30000,
                errors: ['time']
            });
            
            const response = collected.first().content.toLowerCase();
            
            if (response === 'evet') {
                try {
                    // Log kanalını sıfırla (null yap)
                    db.setMuteLogChannel(guild.id, null);
                    
                    const successEmbed = new EmbedBuilder()
                        .setColor(0x57F287)
                        .setTitle('✅ Mute Log Kanalı Sıfırlandı')
                        .setDescription('Mute log kanalı başarıyla sıfırlandı.')
                        .addFields(
                            { name: `${EMOJIS.EDIT} Eski Log Kanalı`, value: channelInfo, inline: true },
                            { name: `${EMOJIS.MASK} Mute Rolü`, value: `<@&${settings.mute_role_id}>`, inline: true },
                            { name: `${EMOJIS.USER} Sıfırlayan`, value: member.user.tag, inline: true }
                        )
                        .addFields(
                            { name: `${EMOJIS.INFO} Bilgi`, value: `Artık mute işlemleri log kanalına gönderilmeyecek.\nYeni log kanalı ayarlamak için: \`${message.prefix || '.'}mute-log #kanal\``, inline: false }
                        )
                        .setFooter({ text: guild.name })
                        .setTimestamp();
                    
                    await message.channel.send({ embeds: [successEmbed] });
                    
                    // Eski log kanalı hala varsa ve erişilebiliyorsa bilgilendirme gönder
                    if (currentLogChannel) {
                        try {
                            const channelEmbed = new EmbedBuilder()
                                .setColor(0x5865F2)
                                .setTitle('🔇 Mute Log Kanalı Değişikliği')
                                .setDescription('Bu kanal artık mute log kanalı olarak ayarlı değil.')
                                .addFields(
                                    { name: `${EMOJIS.USER} Sıfırlayan`, value: member.user.tag },
                                    { name: `${EMOJIS.CALENDAR} Tarih`, value: `<t:${Math.floor(Date.now() / 1000)}:F>` }
                                )
                                .setFooter({ text: 'Yeni log kanalı ayarlanana kadar mute logları gönderilmeyecek' });
                            
                            await currentLogChannel.send({ embeds: [channelEmbed] });
                        } catch (channelError: any) {
                            // Kanal erişilemezse sorun değil
                        }
                    }
                    
                } catch (error: any) {
                    console.error('Mute log kanalı sıfırlama hatası:', error);
                    
                    const errorEmbed = new EmbedBuilder()
                        .setColor(0xED4245)
                        .setTitle('❌ Mute Log Kanalı Sıfırlanamadı')
                        .setDescription('Log kanalı sıfırlanırken bir hata oluştu!')
                        .addFields(
                            { name: 'Hata', value: error.message || 'Bilinmeyen hata' }
                        );
                    
                    await message.channel.send({ embeds: [errorEmbed] });
                }
                
            } else {
                const cancelEmbed = new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle('❌ İşlem İptal Edildi')
                    .setDescription('Mute log kanalı sıfırlama işlemi iptal edildi.')
                    .setFooter({ text: 'Hiçbir değişiklik yapılmadı' });
                
                await message.channel.send({ embeds: [cancelEmbed] });
            }
            
        } catch (error: any) {
            const timeoutEmbed = new EmbedBuilder()
                .setColor(0xFEE75C)
                .setTitle('⏰ Zaman Aşımı')
                .setDescription('30 saniye içinde yanıt verilmediği için işlem iptal edildi.')
                .setFooter({ text: 'Hiçbir değişiklik yapılmadı' });
            
            await message.channel.send({ embeds: [timeoutEmbed] });
        }
    }
};
