const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('set-level')
        .setDescription('Belirtilen kullanıcının seviyesini ayarlar (Sadece Bot Owner).')
        .addUserOption(option => 
            option.setName('kullanici')
                .setDescription('Seviyesi ayarlanacak kullanıcı')
                .setRequired(true))
        .addIntegerOption(option => 
            option.setName('seviye')
                .setDescription('Verilecek seviye numarası')
                .setRequired(true)
                .setMinValue(0)
                .setMaxValue(100)),
    
    async execute(interaction) {
        // Bot owner kontrolü
        const owners = interaction.client.config?.bot?.owners || [];
        if (!owners.includes(interaction.user.id)) {
            return interaction.reply({ 
                content: `${EMOJIS.ERROR} Bu komutu sadece **Bot Sahib(ler)i** kullanabilir!`, 
                flags: 64 
            });
        }

        const targetUser = interaction.options.getUser('kullanici');
        const newLevel = interaction.options.getInteger('seviye');
        const guildId = interaction.guild.id;

        // Level'a denk gelen taban XP hesaplaması
        const xpForLevel = (level) => level * level * 50 + level * 100;
        const newXp = xpForLevel(newLevel);

        // Veritabanına kaydet (Hem XP hem Level güncellenir)
        const success = db.setXpAndLevel(targetUser.id, guildId, newXp, newLevel);

        if (success) {
            // Level sistemi üzerinden duyuru yap ve rol ver (Sanki mesajla atlamış gibi simüle ediyoruz)
            if (interaction.client.levelHandler) {
                const targetMember = interaction.guild.members.cache.get(targetUser.id);
                if (targetMember) {
                    const fakeMessage = {
                        guild: interaction.guild,
                        member: targetMember,
                        author: targetUser
                    };
                    
                    // Eski level'i 0 kabul edip yeni level'a göre duyuru ve rol atama işlemini tetikliyoruz
                    await interaction.client.levelHandler.sendLevelUpAnnouncement(fakeMessage, 0, newLevel);
                    await interaction.client.levelHandler.checkAndAssignRoles(fakeMessage, newLevel);
                }
            }

            const embed = new EmbedBuilder()
                .setColor(0x43B581)
                .setTitle('✅ Seviye Ayarlandı')
                .setDescription(`<@${targetUser.id}> adlı kullanıcının seviyesi başarıyla **${newLevel}** olarak ayarlandı.\n*(Toplam XP'si ${newXp.toLocaleString()} olarak güncellendi ve duyuru yapıldı)*`)
                .setTimestamp();
            
            await interaction.reply({ embeds: [embed] });
        } else {
            await interaction.reply({ 
                content: `${EMOJIS.ERROR} Seviye ayarlanırken veritabanında bir hata oluştu.`, 
                flags: 64 
            });
        }
    }
};
