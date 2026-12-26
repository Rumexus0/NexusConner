const { Events } = require('discord.js');
const db = require('../handlers/databaseHandler');

module.exports = {
    name: Events.MessageReactionRemove,
    async execute(reaction, user) {
        try {
            // Botları yoksay
            if (user.bot) return;

            // Partial tepkileri fetch et
            if (reaction.partial) {
                try {
                    await reaction.fetch();
                } catch (error) {
                    console.error('Tepki fetch hatası:', error);
                    return;
                }
            }

            // Partial mesajları fetch et
            if (reaction.message.partial) {
                try {
                    await reaction.message.fetch();
                } catch (error) {
                    console.error('Mesaj fetch hatası:', error);
                    return;
                }
            }

            const messageId = reaction.message.id;

            // Bu mesaj tepki rol mesajı mı kontrol et
            if (!db.isTepkiRolMesaji(messageId)) return;

            // Emoji key'ini belirle
            let emojiKey;
            if (reaction.emoji.id) {
                // Custom emoji — ID ile eşleştir
                emojiKey = reaction.emoji.id;
            } else {
                // Unicode emoji
                emojiKey = reaction.emoji.name;
            }

            // Bu emoji için rol eşleşmesi var mı kontrol et
            const tepkiRol = db.getTepkiRolByEmoji(messageId, emojiKey);
            if (!tepkiRol) return;

            // Guild ve member bilgilerini al
            const guild = reaction.message.guild;
            if (!guild) return;

            const member = await guild.members.fetch(user.id).catch(() => null);
            if (!member) return;

            const role = guild.roles.cache.get(tepkiRol.role_id);
            if (!role) return;

            // Bot yetkisi kontrolü
            const botMember = guild.members.me;
            if (!botMember.permissions.has('ManageRoles')) return;
            if (botMember.roles.highest.position <= role.position) return;

            // Rolü kaldır
            if (member.roles.cache.has(role.id)) {
                await member.roles.remove(role, 'Tepki Rol Sistemi');
            }

        } catch (error) {
            console.error('❌ Tepki rol kaldırma hatası:', error);
        }
    }
};
