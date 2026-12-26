const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'english-word-game',
    description: 'Sets or disables the English word derivation game channel.',
    usage: '<#channel/close>',
    aliases: ['ewg', 'englishword'],
    category: 'Ayarlar',
    async execute(message, args) {
        // Only administrators can use this
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} You must have **Administrator** permission to use this command.`);
        }

        const param = args[0]?.toLowerCase();

        if (param === 'kapat' || param === 'close' || param === 'disable') {
            db.deleteEnglishWordGame(message.guild.id);
            return message.reply(`${EMOJIS.SUCCESS} English word game has been successfully disabled and its data cleared.`);
        }

        const channel = message.mentions.channels.first();

        if (!channel) {
            return message.reply(`${EMOJIS.ERROR} Usage: \`${message.prefix || '.'}english-word-game #channel\` or \`${message.prefix || '.'}english-word-game close\``);
        }

        if (!channel.isTextBased()) {
            return message.reply(`${EMOJIS.ERROR} Please mention a valid text channel.`);
        }

        db.setEnglishWordGameKanal(message.guild.id, channel.id);
        db.resetEnglishWordGameVeri(message.guild.id); // Reset previous game data when a new channel is set

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('🎮 English Word Game Setup')
            .setDescription(`English word game channel has been successfully set to ${channel}!\n\n**Rules:**\n1. The word must start with the last letter of the previous word.\n2. Previously written words cannot be used again.\n3. The same person cannot write consecutive words.\n4. Words must be single words (no spaces).\n\nYou can start the game by writing a random word in the channel!`)
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }
};
