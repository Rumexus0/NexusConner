import { Events } from 'discord.js';
import db = require('../handlers/databaseHandler');
import EMOJIS = require('../utils/emojis');

export = {
    name: Events.MessageReactionAdd,
    async execute(reaction: any, user: any) {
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

            // ═══ TEPKİ LOG SİSTEMİ ═══
            try {
                if (reaction.message.guild) {
                    const logData = db.getTepkiLogChannel(reaction.message.guild.id);
                    if (logData) {
                        const logChannel = reaction.message.guild.channels.cache.get(logData.log_channel_id);
                        if (logChannel) {
                            let channelName = reaction.message.channel.name;
                            if (reaction.message.channel.parent) {
                                channelName = `${reaction.message.channel.parent.name} › ${EMOJIS.getEmoji('CHAT')} ${channelName}`;
                            } else {
                                channelName = `${EMOJIS.getEmoji('CHAT')} ${channelName}`;
                            }
                            
                            let emojiDisplay = reaction.emoji.id ? `<${reaction.emoji.animated ? 'a' : ''}:${reaction.emoji.name}:${reaction.emoji.id}>` : reaction.emoji.name;
                            
                            const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
                            const logEmbed = new EmbedBuilder()
                                .setColor(0x2B2D31)
                                .setDescription(`\`${channelName}\` **${user.username}** ekledi ${emojiDisplay} Tepki sayısı: **${reaction.count}**`)
                                .setAuthor({ 
                                    name: user.username, 
                                    iconURL: user.displayAvatarURL({ dynamic: true }) 
                                });
                                
                            const row = new ActionRowBuilder().addComponents(
                                new ButtonBuilder()
                                    .setLabel('Mesaja Git')
                                    .setStyle(ButtonStyle.Link)
                                    .setURL(reaction.message.url)
                            );
                                
                            await logChannel.send({ embeds: [logEmbed], components: [row] }).catch(() => {});
                        }
                    }
                }
            } catch (logErr) {
                console.error('Tepki log hatası:', logErr);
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

            // Rolü ver
            if (!member.roles.cache.has(role.id)) {
                await member.roles.add(role, 'Tepki Rol Sistemi');
                
                // Eğer sunucuda otorol (örn. unregistered) ayarlıysa ve kullanıcıda varsa sil
                const otorolData = db.getOtoRol(guild.id);
                if (otorolData) {
                    const otorolId = otorolData.role_id;
                    if (member.roles.cache.has(otorolId)) {
                        const otorolRole = guild.roles.cache.get(otorolId);
                        if (otorolRole && botMember.roles.highest.position > otorolRole.position) {
                            await member.roles.remove(otorolRole, 'Tepki Rol Sistemi - Kayıt onaylandığı için otorol alındı').catch(() => {});
                        }
                    }
                }
            }

        } catch (error) {
            console.error('❌ Tepki rol ekleme hatası:', error);
        }
    }
};
