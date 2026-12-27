import { SlashCommandBuilder } from 'discord.js';
import { CATEGORIES, isMemberStaff, generateEmbed, generateComponents } from '../../../utils/helpMenuBuilder';
import db = require('../../../handlers/databaseHandler');

export = {
    data: new SlashCommandBuilder()
        .setIntegrationTypes([0, 1])
        .setContexts([0, 1, 2])
        .setName('yardim')
        .setDescription('Botun tüm sistemlerini ve komutlarını kategorilere göre gösterir.')
        .addStringOption(option =>
            option.setName('kategori')
                .setDescription('Doğrudan açılacak komut kategorisi')
                .setRequired(false)
                .addChoices(
                    { name: '🛡️ Moderasyon & Güvenlik', value: 'moderasyon' },
                    { name: '📊 İstatistik & Sıralama', value: 'istatistik' },
                    { name: '📈 Seviye (Level) Sistemi', value: 'level' },
                    { name: '🎁 Çekiliş & Oyunlar', value: 'cekilisOyun' },
                    { name: '🎫 Ticket & Destek', value: 'ticket' },
                    { name: '📋 Kayıt & Oto Rol', value: 'kayit' },
                    { name: '💰 Ekonomi & Mağaza', value: 'ekonomi' },
                    { name: '🌐 Genel & Bilgi', value: 'genel' }
                )
        ),

    async execute(interaction: any) {
        let currentKey = interaction.options.getString('kategori') || 'main';
        let prefix = interaction.client.config?.bot?.prefix || 'n+';

        try {
            if (interaction.guild) {
                const guildSettings = db.getGuildSettings(interaction.guild.id);
                if (guildSettings && guildSettings.prefix_enabled && guildSettings.prefix_value) {
                    prefix = guildSettings.prefix_value;
                }
            }
        } catch (e: any) {}

        const isStaff = isMemberStaff(interaction.member);

        const embed = generateEmbed(currentKey, prefix, isStaff);
        const components = generateComponents(currentKey, isStaff);

        const replyMsg = await interaction.reply({
            embeds: [embed],
            components: components,
            fetchReply: true
        });

        const collector = replyMsg.createMessageComponentCollector({
            filter: (i: any) => i.user.id === interaction.user.id,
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
                console.error('Slash yardım menüsü etkileşim hatası:', err.message);
            }
        });

        collector.on('end', () => {
            interaction.editReply({ components: [] }).catch(() => {});
        });
    }
};
