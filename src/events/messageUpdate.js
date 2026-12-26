const { Events, EmbedBuilder } = require('discord.js');
const db = require('../handlers/databaseHandler');
const webhookLogger = require('../utils/webhookLogger');

module.exports = {
    name: Events.MessageUpdate,

    async execute(oldMessage, newMessage) {
        try {
            // Sadece sunucudaki mesajlar ve bot olmayan mesajlar loglanır
            if (!newMessage.guild || newMessage.author?.bot) return;

            // İçerik değişmemişse (Örn: embed yüklendiyse)
            if (oldMessage.content === newMessage.content) return;

            const oldContent = oldMessage.content?.trim() || 'Boş veya Bilinmeyen (Önbellekte yok)';
            let newContent = newMessage.content?.trim() || '';

            if (newContent.length === 0) return;

            // Mesaj log kanalını veritabanından al
            const logData = db.getMesajLogChannel(newMessage.guild.id);
            if (!logData) return;

            const logChannelId = logData.log_channel_id;

            // Log kanalı düzenlenen kanalın ta kendisiyse sonsuz döngüyü önle
            if (newMessage.channel.id === logChannelId) return;

            // Karakter uzunluğu kontrolleri
            let formattedOld = oldContent;
            if (formattedOld.length > 1000) formattedOld = formattedOld.substring(0, 990) + '...';
            
            let formattedNew = newContent;
            if (formattedNew.length > 1000) formattedNew = formattedNew.substring(0, 990) + '...';

            const embed = new EmbedBuilder()
                .setColor(0xE67E22) // Turuncu
                .setTitle('📝 Mesaj Düzenlendi!')
                .setDescription([
                    `> <:member:1521966645734543570> **Kullanıcı:** ${newMessage.author} (\`${newMessage.author.tag}\` / \`${newMessage.author.id}\`)`,
                    `> <:metin_kanallari:1522213242338934916> **Kanal:** ${newMessage.channel} (\`#${newMessage.channel.name}\`)`,
                    `> <:kral:1522213023266246666> **Sunucu:** \`${newMessage.guild.name}\``,
                    `> <:timer:1521966586091667646> **Zaman:** <t:${Math.floor(Date.now() / 1000)}:F>`
                ].join('\n'))
                .addFields(
                    { name: '⬅️ Eski Mesaj', value: `\`\`\`${formattedOld}\`\`\`` },
                    { name: '➡️ Yeni Mesaj', value: `\`\`\`${formattedNew}\`\`\`` }
                )
                .setThumbnail(newMessage.author.displayAvatarURL({ dynamic: true, size: 256 }))
                .setTimestamp()
                .setFooter({ text: `${newMessage.guild.name} • Mesaj Logu`, iconURL: newMessage.guild.iconURL() });

            await webhookLogger.send(newMessage.guild, logChannelId, 'mesaj', { embeds: [embed] });

        } catch (error) {
            console.error('Mesaj güncelleme logu hatası:', error);
        }
    }
};
