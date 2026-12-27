import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

// Komutları yükle
function loadCommands() {
    return db.getCustomCommands();
}

export = {
    name: 'komutlar-genel',
    description: 'Eklenen özel komutları listeler',
    category: 'Moderasyon',
    aliases: ['komutlargenel'],
    usage: `.komutlar-genel`,

    async execute(message: any, args: any) {
        if (!message.member.permissions.has('Administrator')) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için **Yönetici** yetkisine sahip olmalısın!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        const prefix = message.client.config?.bot?.prefix || '.';
        const serverId = message.guild.id;

        // Komutları yükle
        const commands = loadCommands();
        const cmds = commands[serverId] || {};
        const keys = Object.keys(cmds);

        if (keys.length === 0) {
            const emptyEmbed = new EmbedBuilder()
                .setColor(0xFEE75C)
                .setDescription('📭 Bu sunucuda henüz özel komut oluşturulmamış!');
            return message.reply({ embeds: [emptyEmbed] });
        }

        // Sayfa sistemi (10 komut/sayfa)
        const page = parseInt(args[0]) || 1;
        const perPage = 10;
        const totalPages = Math.ceil(keys.length / perPage);
        const currentPage = Math.min(Math.max(page, 1), totalPages);
        const startIndex = (currentPage - 1) * perPage;
        const pageKeys = keys.slice(startIndex, startIndex + perPage);

        const commandList = pageKeys.map((cmd, i) => {
            const data = cmds[cmd];
            const status = data.lastAction === 'added' ? '<:nc_success:1586389522743164950>' :
                          data.lastAction === 'removed' ? '<:nc_error:1586389445400076321>' : '<:nc_minus:1586395815126245430>';
            return `\`${startIndex + i + 1}.\` ${status} **${prefix}${cmd}** → <@&${data.roleId}> • \`${data.usageCount}\` kullanım`;
        }).join('\n');

        const listEmbed = new EmbedBuilder()
            .setColor(0x9B59B6)
            .setTitle(`📚 Sunucu Komutları (${keys.length})`)
            .setDescription(commandList)
            .setFooter({ text: `Sayfa ${currentPage}/${totalPages}` });

        return message.reply({ embeds: [listEmbed] });
    }
};
