import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

// Komutları yükle
function loadCommands() {
    return db.getCustomCommands();
}

// Komutları kaydet
function saveCommands(commands: any) {
    db.setCustomCommands(commands);
    return true;
}

// Rol ID çıkar
function getRoleId(mention: any) {
    if (!mention) return null;
    const match = mention.match(/<@&(\d+)>/);
    return match ? match[1] : null;
}

export = {
    name: 'komut-ekle',
    description: 'Yeni özel toggle komut oluşturur',
    category: 'Moderasyon',
    aliases: ['komutekle', 'add-command'],
    usage: `.komut-ekle <isim> <@rol>`,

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
                .setDescription(`Kullanım: \`${prefix}komut-ekle <isim> <@rol>\``);
            return message.reply({ embeds: [helpEmbed] });
        }

        const cmdName = args[0].toLowerCase().replace(/[()]/g, '');
        const roleId = getRoleId(args[1]);

        // Rol ID kontrolü
        if (!roleId) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Geçerli bir rol etiketlemelisin!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Rol varlık kontrolü
        const role = message.guild.roles.cache.get(roleId);
        if (!role) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} Belirtilen rol sunucuda bulunamadı!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Bot rol pozisyon kontrolü
        const botMember = message.guild.members.me;
        if (role.position >= botMember.roles.highest.position) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **${role.name}** rolü botun rolünden yüksek!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Mevcut komut kontrolü
        let commands = loadCommands();
        if (!commands[serverId]) {
            commands[serverId] = {};
        }

        if (commands[serverId][cmdName]) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFEE75C)
                .setDescription(`${EMOJIS.WARN} **${cmdName}** komutu zaten mevcut!`);
            return message.reply({ embeds: [errorEmbed] });
        }

        // Komutu kaydet
        commands[serverId][cmdName] = {
            roleId: roleId,
            roleName: role.name,
            createdBy: message.author.id,
            usageCount: 0,
            createdAt: new Date().toISOString(),
            lastAction: null,
            lastUsed: null
        };

        saveCommands(commands);

        // Başarı embed
        const successEmbed = new EmbedBuilder()
            .setColor(0x57F287)
            .setDescription(`${EMOJIS.SUCCESS} **${prefix}${cmdName}** komutu oluşturuldu.\nKullanım: \`${prefix}${cmdName} @kullanıcı\``);

        return message.reply({ embeds: [successEmbed] });
    }
};
