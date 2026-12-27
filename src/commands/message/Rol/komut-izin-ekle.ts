import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

// Komutları yükle
function loadCommands() {
    return db.getCustomCommands();
}

// İzinleri yükle
function loadPermissions() {
    return db.getCommandPermissions();
}

// İzinleri kaydet
function savePermissions(permissions: any) {
    db.setCommandPermissions(permissions);
    return true;
}

// Rol ID çıkar
function getRoleId(mention: any) {
    if (!mention) return null;
    const match = mention.match(/<@&(\d+)>/);
    return match ? match[1] : null;
}

// Kullanıcı ID çıkar
function getUserId(mention: any) {
    if (!mention) return null;
    const match = mention.match(/<@!?(\d+)>/);
    return match ? match[1] : null;
}

export = {
    name: 'komut-izin-ekle',
    description: 'Özel komut kullanma izni verir',
    category: 'Moderasyon',
    aliases: ['komutizinekle', 'command-permission'],
    usage: `.komut-izin-ekle <@rol> <@kullanıcı>`,

    async execute(message: any, args: any) {
        const prefix = message.client.config?.bot?.prefix || '.';
        const serverId = message.guild.id;

        // Yetki kontrolü
        if (!message.member.permissions.has('ManageRoles')) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Bu komutu kullanmak için **Rolleri Yönet** yetkisine sahip olmalısın!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Parametre kontrolü
        if (args.length < 2) {
            const helpEmbed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setDescription(`Kullanım: \`${prefix}komut-izin-ekle <komut> <@kullanıcı>\``);
            return message.reply({ embeds: [helpEmbed] });
        }

        const commandNameInput = args[0].toLowerCase();
        const userId = getUserId(args[1]);

        // Kullanıcı ID kontrolü
        if (!userId) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Geçerli bir kullanıcı etiketlemelisin!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Komut var mı kontrol et
        const commands = loadCommands();
        const serverCommands = commands[serverId] || {};
        
        if (!serverCommands[commandNameInput]) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **${commandNameInput}** adında bir özel komut bulunamadı!`);
            return message.reply({ embeds: [errorEmbed] });
        }
        
        const foundCommandName = commandNameInput;

        // Kullanıcıyı sunucuda kontrol et
        const user = await message.guild.members.fetch(userId).catch(() => null);
        if (!user) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Bu kullanıcı sunucuda bulunamadı!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // İzin ekle
        let permissions = loadPermissions();

        if (!permissions[serverId]) {
            permissions[serverId] = {};
        }

        if (!permissions[serverId][foundCommandName]) {
            permissions[serverId][foundCommandName] = [];
        }

        // Kullanıcı zaten izinli mi?
        if (permissions[serverId][foundCommandName].includes(userId)) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFEE75C)
                .setDescription(`${EMOJIS.WARN} ${user.user.tag} zaten **${prefix}${foundCommandName}** komutunu kullanma iznine sahip!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // İzni ekle ve kaydet
        permissions[serverId][foundCommandName].push(userId);
        savePermissions(permissions);

        const successEmbed = new EmbedBuilder()
            .setColor(0x57F287)
            .setDescription(`${EMOJIS.SUCCESS} ${user.user.tag} kullanıcısına **${prefix}${foundCommandName}** komutunu kullanma izni verildi!`);

        return message.reply({ embeds: [successEmbed] });
    }
};
