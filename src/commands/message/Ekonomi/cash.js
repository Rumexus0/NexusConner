const { EmbedBuilder } = require('discord.js');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'cash',
    description: 'Bakiye durumunuzu gösterir.',
    aliases: ['c', 'bakiye', 'para'],
    category: 'Ekonomi',
    
    async execute(message, args) {
        const getEmoji = (name, fallback) => {
            const emoji = message.client.emojis.cache.find(e => e.name === name);
            if (emoji) return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
            return fallback;
        };

        const nexuscoin = '<:nexuscoin:1523468238217019432>';
        
        let targetUser = message.author;
        
        // Sadece bot sahibi başka kullanıcıların bakiyesine bakabilir
        const isOwner = message.client.config?.bot?.owners?.includes(message.author.id);
        
        if (isOwner && (message.mentions.users.size > 0 || args[0])) {
            if (message.mentions.users.size > 0) {
                targetUser = message.mentions.users.first();
            } else {
                try {
                    const user = await message.client.users.fetch(args[0].replace(/[<@!>]/g, ''));
                    if (user) targetUser = user;
                } catch (e) {
                    // Ignore if invalid user id
                }
            }
        }

        const balance = db.getBalance(targetUser.id);
        
        message.channel.send(`${nexuscoin} | **${targetUser.username}**, şu anda **__${balance.toLocaleString()}__** NexusCoin'in var!`);
    }
};
