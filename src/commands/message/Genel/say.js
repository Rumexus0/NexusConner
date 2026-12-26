const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'say',
    description: 'Sunucudaki üye istatistiklerini gösterir.',
    aliases: ['sunucubilgi', 'members'],
    category: 'Genel',
    async execute(message, args, client) {
        const guild = message.guild;

        const totalMembers = guild.memberCount;
        
        // Ses kanallarındaki üye sayısı
        const voiceChannels = guild.channels.cache.filter(c => c.isVoiceBased());
        let voiceMembersCount = 0;
        voiceChannels.forEach(c => {
            voiceMembersCount += c.members.size;
        });

        // Bot sayısı
        const botCount = guild.members.cache.filter(m => m.user?.bot).size;

        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setAuthor({ name: `${guild.name} Sunucu İstatistikleri`, iconURL: guild.iconURL({ dynamic: true }) })
            .setDescription(`
<:member:1521966645734543570> **Toplam Üye:** \`${totalMembers}\`
<:bots:1522216455725387837> **Bot Sayısı:** \`${botCount}\`
<:ses:1522213507314225152> **Sesteki Üyeler:** \`${voiceMembersCount}\`
            `)
            .setThumbnail(guild.iconURL({ dynamic: true }) || null)
            .setFooter({ text: `${message.author.username} tarafından istendi.`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
            .setTimestamp();

        return message.reply({ embeds: [embed] });
    }
};
