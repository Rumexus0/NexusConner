import { CATEGORIES, isMemberStaff, generateEmbed, generateComponents } from '../../../utils/helpMenuBuilder';
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'yardım',
    description: 'Botun tüm sistemlerini ve komutlarını kategorilere göre detaylıca listeler.',
    category: 'Bilgi',
    aliases: ['yardim', 'help', 'h', 'komutlar'],
    usage: 'n+yardım [kategori]',
    cooldown: 3,

    async execute(message: any, args: any) {
        const client = message.client;
        let prefix = client.config?.bot?.prefix || 'n+';

        try {
            if (message.guild) {
                const guildSettings = db.getGuildSettings(message.guild.id);
                if (guildSettings && guildSettings.prefix_enabled && guildSettings.prefix_value) {
                    prefix = guildSettings.prefix_value;
                }
            }
        } catch (e: any) {}

        const isStaff = isMemberStaff(message.member);

        // Eğer kullanıcı doğrudan bir kategori girdiyse (örn: n+yardım müzik)
        let currentKey = 'main';
        if (args.length > 0) {
            const searchArg = args[0].toLowerCase().trim();
            const matchedCat = CATEGORIES.find(c => 
                c.key.toLowerCase() === searchArg || 
                c.label.toLowerCase().includes(searchArg)
            );
            if (matchedCat) {
                currentKey = matchedCat.key;
            }
        }

        const embed = generateEmbed(currentKey, prefix, isStaff);
        const components = generateComponents(currentKey, isStaff);

        const helpMsg = await message.reply({
            embeds: [embed],
            components: components
        });

        const collector = helpMsg.createMessageComponentCollector({
            filter: (i: any) => i.user.id === message.author.id,
            time: 300000 // 5 dakika
        });

        collector.on('collect', async (i: any) => {
            try {
                if (i.customId === 'help_menu_select') {
                    const selectedValue = i.values[0];
                    currentKey = selectedValue.replace('help_cat_', '');
                    await i.update({
                        embeds: [generateEmbed(currentKey, prefix, isStaff)],
                        components: generateComponents(currentKey, isStaff)
                    });
                }
            } catch (err: any) {
                console.error('Yardım menüsü etkileşim hatası:', err.message);
            }
        });

        collector.on('end', () => {
            helpMsg.edit({ components: [] }).catch(() => {});
        });
    }
};
