const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'komut-sil',
    description: 'Daha önceden oluşturulmuş özel bir komutu siler.',
    usage: `.komut-sil <komutadı>`,
    category: 'moderasyon',
    aliases: ['komutsil', 'delcmd', 'deletecommand'],
    permissions: ['Administrator'],

    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: `${EMOJIS.ERROR} Bu komutu kullanmak için **Yönetici** iznine sahip olmalısınız.` });
        }

        const commandName = args[0]?.toLowerCase();

        if (!commandName) {
            return message.reply({ content: `${EMOJIS.ERROR} Lütfen silmek istediğiniz komutun adını girin. Örnek: \`.komut-sil rules\`` });
        }

        try {
            const customCommands = db.getCustomCommands();
            const guildCommands = customCommands[message.guild.id] || {};

            if (!guildCommands[commandName]) {
                return message.reply({ content: `${EMOJIS.ERROR} Sunucuda **${commandName}** adında özel bir komut bulunamadı.` });
            }

            // Komutu objeden sil ve veritabanına kaydet
            delete guildCommands[commandName];
            customCommands[message.guild.id] = guildCommands;
            
            db.setCustomCommands(customCommands);

            // Eğer özel komut izinleri de varsa onları da temizle
            const commandPermissions = db.getCommandPermissions();
            if (commandPermissions[message.guild.id] && commandPermissions[message.guild.id][commandName]) {
                delete commandPermissions[message.guild.id][commandName];
                db.setCommandPermissions(commandPermissions);
            }

            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('🗑️ Komut Silindi')
                .setDescription(`${EMOJIS.SUCCESS} **${commandName}** adlı özel komut başarıyla silindi ve kullanıma kapatıldı.`)
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Komut silme hatası:', error);
            message.reply({ content: `${EMOJIS.ERROR} Komut silinirken beklenmedik bir hata oluştu.` });
        }
    }
};
