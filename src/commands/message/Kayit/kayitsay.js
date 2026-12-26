const { EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'kayıtsay',
    description: 'Kayıt istatistiklerini gösterir.',
    aliases: ['kayitsay', 'ks', 'kayıtistatistik'],
    category: 'Moderation',

    async execute(message, args) {
        const guildId = message.guild.id;
        const ayar = db.getKayitAyar(guildId);

        if (!ayar) {
            return message.reply(`${EMOJIS.ERROR} Kayıt sistemi henüz ayarlanmamış!`);
        }

        const topList = db.getKayitTop(guildId, 10);
        const totalKayit = db.getTotalKayitCount(guildId);

        if (!topList || topList.length === 0) {
            return message.reply(`${EMOJIS.CHART} Henüz hiç kayıt yapılmamış!`);
        }

        let siraText = '';
        for (let i = 0; i < topList.length; i++) {
            const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `**${i + 1}.**`;
            siraText += `${medal} <@${topList[i].yetkili_id}> — **${topList[i].count}** kayıt\n`;
        }

        const embed = new EmbedBuilder()
            .setColor(0x2F3136)
            .setTitle('📊 Kayıt İstatistikleri')
            .setDescription(siraText)
            .addFields(
                { name: `${EMOJIS.LIST} Toplam Kayıt`, value: `**${totalKayit}**`, inline: true },
            )
            .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
            .setTimestamp();

        message.channel.send({ embeds: [embed] });
    }
};
