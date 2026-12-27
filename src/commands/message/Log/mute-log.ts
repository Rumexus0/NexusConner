import ms = require('ms');
import { PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'mute-log',
    description: 'Mute log kanalını ayarlar',
    usage: `.mute-log #kanal\n.mute-log sıfırla\n.mute-log bilgi`,
    category: 'ayarlar',
    permissions: ['ManageGuild'],
    
    async execute(message: any, args: any) {
        const { guild, member } = message;
        
        if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Sunucuyu Yönet** iznine sahip olmalısın!`);
        }
        
        if (args.length === 0) {
            return message.reply(`${EMOJIS.ERROR} Kullanım: \`.mute-log #kanal | sıfırla | bilgi\``);
        }
        
        const settings = db.getMuteSettings(guild.id);
        if (!settings) {
            return message.reply(`${EMOJIS.ERROR} Önce mute rolü ayarlamalısın! \`${message.prefix || '.'}mute-rol @rol\``);
        }
        
        const action = args[0].toLowerCase();
        
        if (action === 'bilgi') {
            const logChannel = settings.log_channel_id ? 
                guild.channels.cache.get(settings.log_channel_id) : null;
            
            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle('🔇 Mute Log Ayarları')
                .addFields(
                    { name: `${EMOJIS.EDIT} Log Kanalı`, value: logChannel ? `${logChannel}` : `${EMOJIS.ERROR} Ayarlanmamış`, inline: true },
                    { name: `${EMOJIS.SHIELD} Mute Rolü`, value: `<@&${settings.mute_role_id}>`, inline: true },
                    { name: `${EMOJIS.CLOCK} Max Süre`, value: settings.max_duration > 0 ? 
                        ms(settings.max_duration, { long: true }) : 'Sınırsız', inline: true }
                )
                .setFooter({ text: `Ayarlamak için: .mute-log #kanal` });
            
            return message.reply({ embeds: [embed] });
        }
        
        if (action === 'sıfırla') {
            db.setMuteLogChannel(guild.id, null);
            
            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle('✅ Mute Log Kanalı Sıfırlandı')
                .setDescription('Mute logları artık gönderilmeyecek.')
                .setFooter({ text: `Ayarlayan: ${member.user.tag}` });
            
            return message.reply({ embeds: [embed] });
        }
        
        // Kanal ayarla
        const channelMention = args[0].match(/<#(\d+)>/);
        if (!channelMention) {
            return message.reply(`${EMOJIS.ERROR} Geçerli bir kanal etiketleyin!`);
        }
        
        const channelId = channelMention[1];
        const channel = guild.channels.cache.get(channelId);
        
        if (!channel) {
            return message.reply(`${EMOJIS.ERROR} Kanal bulunamadı!`);
        }
        
        if (!channel.isTextBased()) {
            return message.reply(`${EMOJIS.ERROR} Sadece yazı kanalı seçebilirsin!`);
        }
        
        try {
            db.setMuteLogChannel(guild.id, channel.id);
            
            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle('✅ Mute Log Kanalı Ayarlandı')
                .addFields(
                    { name: `${EMOJIS.EDIT} Kanal`, value: `${channel}`, inline: true },
                    { name: `${EMOJIS.CALENDAR} Tarih`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
                )
                .setFooter({ text: `Ayarlayan: ${member.user.tag}` });
            
            await message.reply({ embeds: [embed] });
            
            // Test mesajı gönder
            const testEmbed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle('🔇 Mute Log Testi')
                .setDescription('Bu bir test mesajıdır. Mute logları bu kanala gönderilecek.')
                .setFooter({ text: guild.name })
                .setTimestamp();
            
            await channel.send({ embeds: [testEmbed] });
            
        } catch (error) {
            console.error('Mute log ayarlama hatası:', error);
            message.reply(`${EMOJIS.ERROR} Log kanalı ayarlanırken bir hata oluştu!`);
        }
    }
};
