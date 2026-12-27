import { Events } from 'discord.js';
import dbHandler = require('../handlers/databaseHandler');

export = {
    name: Events.MessageCreate,
    async execute(message: any) {
        if (message.author.bot) return;

        // 1. Sunucu veritabanı ayarlarından veya config'den varsayılan prefix'leri al
        let dbPrefix = null;
        if (message.guild) {
            try {
                const guildSettings = dbHandler.getGuildSettings(message.guild.id);
                if (guildSettings && guildSettings.prefix_value && guildSettings.prefix_value !== 'PREFIX') {
                    dbPrefix = guildSettings.prefix_value;
                }
            } catch (e) {}
        }

        const configPrefix = message.client.config?.bot?.prefix && message.client.config.bot.prefix !== 'PREFIX' 
            ? message.client.config.bot.prefix 
            : 'n+';

        // 2. Desteklenen tüm prefix alternatifleri (n+, n!, n., dbPrefix, configPrefix, !, .)
        const mentionRegex = new RegExp(`^<@!?${message.client.user.id}>\\s*`);
        const possiblePrefixes = Array.from(new Set([
            'n+',
            'n!',
            'n.',
            dbPrefix,
            configPrefix,
            '!',
            '.'
        ])).filter(Boolean);

        let matchedPrefix = null;

        if (mentionRegex.test(message.content)) {
            matchedPrefix = message.content.match(mentionRegex)[0];
        } else {
            for (const p of possiblePrefixes) {
                if (message.content.toLowerCase().startsWith(p.toLowerCase())) {
                    matchedPrefix = message.content.substring(0, p.length);
                    break;
                }
            }
        }

        if (!matchedPrefix) return;

        const contentWithoutPrefix = message.content.slice(matchedPrefix.length).trim();
        if (!contentWithoutPrefix) return;

        const args = contentWithoutPrefix.split(/ +/);
        const commandName = args.shift().toLowerCase();

        // 3. Komutu isim veya alias ile ara
        let command = message.client.messageCommands.get(commandName);

        if (!command) {
            command = message.client.messageCommands.find((cmd: any) => {
                if (cmd.name.toLowerCase() === commandName) return true;
                if (cmd.aliases && Array.isArray(cmd.aliases)) {
                    return cmd.aliases.some((alias: any) => alias.toLowerCase() === commandName);
                }
                return false;
            });
        }

        if (!command) return;

        try {
            await command.execute(message, args);
        } catch (error) {
            console.error(`❌ ${commandName} komutu çalıştırılırken hata:`, error);
            await message.reply('Komut çalıştırılırken bir hata oluştu!');
        }
    },
};
