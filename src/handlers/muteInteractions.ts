import { EmbedBuilder, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('./databaseHandler');
import ms = require('ms');

async function handleInteraction(interaction: any) {
    const customId = interaction.customId;
    const { guild, member, client } = interaction;

    // Yetki kontrolü
    if (!member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
        return interaction.reply({ content: `${EMOJIS.ERROR} Bu butonları kullanmak için moderatör yetkisine sahip olmalısınız.`, flags: 64 });
    }

    // 1. CEZAYI KALDIR (Unmute)
    if (customId.startsWith('unmute_')) {
        const parts = customId.split('_');
        const targetId = parts[1];
        
        await interaction.deferReply({ flags: 64 });
        
        try {
            const targetMember = await guild.members.fetch(targetId).catch(() => null);
            if (!targetMember) {
                return interaction.editReply(`${EMOJIS.ERROR} Kullanıcı sunucuda bulunamadı.`);
            }
            
            const settings = db.getMuteSettings(guild.id);
            if (!settings) return interaction.editReply(`${EMOJIS.ERROR} Mute ayarları bulunamadı.`);
            
            const muteRole = guild.roles.cache.get(settings.mute_role_id);
            if (!muteRole) return interaction.editReply(`${EMOJIS.ERROR} Mute rolü bulunamadı.`);
            
            const hasMuteRole = targetMember.roles.cache.has(muteRole.id);
            const activeMute = db.getActiveMute(guild.id, targetId);
            
            if (!hasMuteRole && !activeMute) {
                return interaction.editReply(`${EMOJIS.WARN} Kullanıcı zaten mute'lu değil.`);
            }
            
            if (hasMuteRole) await targetMember.roles.remove(muteRole);
            if (activeMute) {
                db.endMute(guild.id, targetId);
                if (client && client.muteManager) {
                    client.muteManager.stopUserTimer(guild.id, targetId);
                }
            }
            
            return interaction.editReply(`${EMOJIS.SUCCESS} ${targetMember} adlı kullanıcının mute'u başarıyla kaldırıldı.`);
        } catch (error) {
            console.error('Mute kaldırma butonu hatası:', error);
            return interaction.editReply(`${EMOJIS.ERROR} İşlem sırasında bir hata oluştu.`);
        }
    }
    
    // 2. ÖNCEKİ CEZALAR (History)
    if (customId.startsWith('mute_history_')) {
        const targetId = customId.split('_')[2];
        
        const history = db.db.prepare('SELECT * FROM mute_logs WHERE user_id = ? AND guild_id = ? ORDER BY id DESC LIMIT 10').all(targetId, guild.id);
        
        if (!history || history.length === 0) {
            return interaction.reply({ content: 'Kullanıcının geçmiş mute kaydı bulunmuyor.', flags: 64 });
        }
        
        const histEmbed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle(`${EMOJIS.LIST} Mute Geçmişi (Son ${history.length})`)
            .setDescription(history.map((h: any, index: any) => {
                const date = `<t:${Math.floor(new Date(h.created_at).getTime() / 1000)}:d>`;
                return `**${index + 1}.** ${EMOJIS.SHIELD} <@${h.moderator_id}> • ${EMOJIS.CLOCK} \`${h.duration}\` • ${EMOJIS.CALENDAR} ${date}\n-# ${EMOJIS.EDIT} *${h.reason}*`;
            }).join('\n'));
            
        return interaction.reply({ embeds: [histEmbed], flags: 64 });
    }
    
    // 3. SÜREYİ DEĞİŞTİR (Change Duration)
    if (customId.startsWith('mute_duration_')) {
        const parts = customId.split('_');
        const targetId = parts[2];
        const muteId = parts[3];
        
        const activeMute = db.getActiveMute(guild.id, targetId);
        if (!activeMute) {
            return interaction.reply({ content: `${EMOJIS.WARN} Kullanıcının aktif bir mute kaydı yok. Süre değiştirilemez.`, flags: 64 });
        }
        
        const modal = new ModalBuilder()
            .setCustomId(`modal_mute_duration_${targetId}_${activeMute.id}`)
            .setTitle('Süreyi Değiştir');
            
        const durationInput = new TextInputBuilder()
            .setCustomId('new_duration')
            .setLabel("Yeni Süre (Örn: 1h, 30m, 2d)")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Mevcut süre üzerine yazılır.')
            .setRequired(true);
            
        const reasonInput = new TextInputBuilder()
            .setCustomId('new_reason')
            .setLabel("Değişim Sebebi")
            .setStyle(TextInputStyle.Short)
            .setRequired(false);
            
        modal.addComponents(new ActionRowBuilder<any>().addComponents(durationInput), new ActionRowBuilder<any>().addComponents(reasonInput));
        
        await interaction.showModal(modal);
    }
    
    // 4. MODAL GÖNDERİMİ
    if (interaction.isModalSubmit() && customId.startsWith('modal_mute_duration_')) {
        const parts = customId.split('_');
        const targetId = parts[3];
        const muteId = parts[4];
        
        const newDurationStr = interaction.fields.getTextInputValue('new_duration');
        const duration = ms(newDurationStr as any) as unknown as number;
        
        if (!duration || duration < 60000) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Geçersiz süre girdiniz. En az 1 dakika (\`1m\`) olmalıdır.`, flags: 64 });
        }
        
        const activeMute = db.getActiveMute(guild.id, targetId);
        if (!activeMute || activeMute.id != muteId) {
            return interaction.reply({ content: `${EMOJIS.WARN} Bu mute artık aktif değil veya geçersiz.`, flags: 64 });
        }
        
        try {
            // Süreyi güncelle
            const newEndTime = Date.now() + duration;
            db.db.prepare('UPDATE mute_infractions SET end_time = ?, duration = ? WHERE id = ?').run(newEndTime, duration, muteId);
            
            // Timer'ı güncelle
            if (client && client.muteManager) {
                client.muteManager.stopUserTimer(guild.id, targetId);
                client.muteManager.startMuteTimer(guild.id, targetId, newEndTime, muteId);
            }
            
            return interaction.reply({ content: `${EMOJIS.SUCCESS} Süre başarıyla güncellendi! Yeni bitiş: <t:${Math.floor(newEndTime / 1000)}:R>`, flags: 64 });
        } catch (error) {
            console.error('Mute süre değiştirme hatası:', error);
            return interaction.reply({ content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu.`, flags: 64 });
        }
    }
}

export = { handleInteraction };
