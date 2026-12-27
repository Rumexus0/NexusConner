import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'snipe',
    description: 'Silinmiş son mesajları gösterir',
    usage: `.snipe [numara]`,
    category: 'Moderasyon',
    
    async execute(message: any, args: any) {
        const { channel, guild, client } = message;
        
        // Yetki kontrolü eklendi
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısınız.`);
            return message.reply({ embeds: [errorEmbed] });
        }
        
        // Botun snipes storage'ını kontrol et
        if (!client.snipes || !client.snipes.has(channel.id) || client.snipes.get(channel.id).length === 0) {
            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('🔍 Silinmiş Mesaj Yok')
                .setDescription('Bu kanalda henüz silinmiş mesaj bulunmuyor.')
                .addFields({
                    name: `${EMOJIS.INFO} Bilgi`,
                    value: '• Sadece komut kullanıldıktan sonra silinen mesajlar görünür\n• Bot mesajları gösterilmez\n• En son 10 mesaj saklanır'
                })
                .setFooter({ 
                    text: guild.name, 
                    iconURL: guild.iconURL({ dynamic: true }) 
                });
            
            return message.reply({ embeds: [embed] });
        }
        
        const channelSnipes = client.snipes.get(channel.id);
        let index = 0;
        
        // Hangi mesajı gösterecek?
        if (args[0]) {
            const num = parseInt(args[0]);
            if (num >= 1 && num <= channelSnipes.length) {
                index = num - 1;
            } else {
                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} Geçerli bir numara girin (1-${channelSnipes.length})`);
                return message.reply({ embeds: [embed] });
            }
        }
        
        const snipeData = channelSnipes[index];
        
        // Mesaj içeriğini hazırla
        let content = snipeData.content;
        if (!content && snipeData.attachments.length > 0) {
            content = '📎 **Dosya gönderildi**';
        } else if (!content) {
            content = '*İçerik yok*';
        }
        
        // Modern embed
        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('🔍 Silinmiş Mesaj Bulundu')
            .setDescription(`**${snipeData.author}** tarafından silinen mesaj`)
            .addFields(
                {
                    name: `${EMOJIS.USER} Gönderen`,
                    value: `\`${snipeData.author}\``,
                    inline: true
                },
                {
                    name: `${EMOJIS.CLOCK} Zaman`,
                    value: `<t:${Math.floor(snipeData.timestamp / 1000)}:R>`,
                    inline: true
                },
                {
                    name: `${EMOJIS.CHART} Sıra`,
                    value: `${index + 1}/${channelSnipes.length}`,
                    inline: true
                },
                {
                    name: `${EMOJIS.EDIT} Mesaj`,
                    value: content.length > 1000 ? content.substring(0, 1000) + '...' : content,
                    inline: false
                }
            )
            .setThumbnail(snipeData.avatar)
            .setFooter({ 
                text: `${guild.name} • .snipe [1-${channelSnipes.length}]`,
                iconURL: guild.iconURL({ dynamic: true }) 
            })
            .setTimestamp();
        
        // Ek dosyalar
        if (snipeData.attachments.length > 0) {
            embed.addFields({
                name: `📎 Ekler (${snipeData.attachments.length})`,
                value: snipeData.attachments.slice(0, 3).map((url: any, i: any) => `[Dosya ${i + 1}](${url})`).join('\n'),
                inline: false
            });
            
            // İlk resmi göster
            const image = snipeData.attachments.find((url: any) => url.match(/\.(jpg|jpeg|png|gif|webp)$/i));
            if (image) embed.setImage(image);
        }
        
        await message.reply({ embeds: [embed] });
    }
};