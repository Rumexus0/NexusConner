const { PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');
const db = require('../../../handlers/databaseHandler');

module.exports = {
    name: 'mute-rol',
    description: 'Mute rolünü ayarlar',
    usage: `.mute-rol @rol`,
    category: 'moderasyon',
    permissions: ['ManageRoles'],
    
    async execute(message, args) {
        const { guild, member } = message;
        
        if (!member.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!`);
        }
        
        if (args.length === 0) {
            const currentRole = db.getMuteSettings(guild.id);
            if (currentRole) {
                const role = guild.roles.cache.get(currentRole.mute_role_id);
                const embed = new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle('🔇 Mevcut Mute Rolü')
                    .setDescription(role ? `**${role.name}** (${role.id})` : 'Rol bulunamadı!')
                    .addFields(
                        { name: `${EMOJIS.INFO} Bilgi`, value: `Mute rolü ayarlamak için: \`${message.prefix || '.'}mute-rol @rol\`` }
                    );
                return message.reply({ embeds: [embed] });
            }
            return message.reply(`${EMOJIS.INFO} Mute rolü ayarlı değil. Ayarlamak için: \`${message.prefix || '.'}mute-rol @rol\``);
        }
        
        const roleMention = args[0].match(/<@&(\d+)>/);
        const roleId = roleMention ? roleMention[1] : args[0];
        
        const role = guild.roles.cache.get(roleId);
        if (!role) {
            return message.reply(`${EMOJIS.ERROR} Geçerli bir rol belirtin! (etiketleyin veya ID girin)`);
        }
        
        try {
            // Botun rolü verebilir mi kontrol et
            if (role.position >= guild.members.me.roles.highest.position) {
                return message.reply(`${EMOJIS.ERROR} Bu rol benim en yüksek rolümden daha yüksek!`);
            }
            
            db.setMuteSettings(guild.id, role.id, null, 0);
            
            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle('✅ Mute Rolü Ayarlandı')
                .addFields(
                    { name: `${EMOJIS.USER} Rol`, value: `${role} (${role.id})`, inline: true },
                    { name: `${EMOJIS.CALENDAR} Tarih`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
                )
                .setFooter({ text: `Ayarlayan: ${member.user.tag}` });
            
            message.reply({ embeds: [embed] });
            
        } catch (error) {
            console.error('Mute rolü ayarlama hatası:', error);
            message.reply(`${EMOJIS.ERROR} Mute rolü ayarlanırken bir hata oluştu!`);
        }
    }
};
