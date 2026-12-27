import { EmbedBuilder, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('./databaseHandler');
import ms = require('ms');

async function handleInteraction(interaction: any) {
    const customId = interaction.customId;
    const { guild, member, client } = interaction;

    if (!member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: `${EMOJIS.ERROR} Bu butonları kullanmak için moderatör yetkisine sahip olmalısınız.`, flags: 64 });
    }

    // 1. HAPİSTEN ÇIKAR (Unjail)
    if (customId.startsWith('unjail_')) {
        const parts = customId.split('_');
        const targetId = parts[1];
        
        await interaction.deferReply({ flags: 64 });
        
        try {
            const stmt = db.db.prepare('SELECT * FROM jail WHERE guild_id = ? AND user_id = ? AND active = true');
            const jailData = stmt.get(guild.id, targetId);
            
            if (!jailData) {
                return interaction.editReply(`${EMOJIS.WARN} Kullanıcı zaten hapiste değil veya kaydı bulunamadı.`);
            }
            
            const targetMember = await guild.members.fetch(targetId).catch(() => null);
            
            if (targetMember) {
                const jailRoleData = db.getJailRole(guild.id);
                if (jailRoleData) {
                    const jailRole = guild.roles.cache.get(jailRoleData.role_id);
                    if (jailRole && targetMember.roles.cache.has(jailRole.id)) {
                        await targetMember.roles.remove(jailRole);
                    }
                    
                    if (jailData.old_roles) {
                        try {
                            const oldRoles = JSON.parse(jailData.old_roles);
                            const validRoles = oldRoles.filter((roleId: any) => {
                                const role = guild.roles.cache.get(roleId);
                                return role && role.id !== guild.id && role.id !== jailRole.id;
                            });
                            if (validRoles.length > 0) {
                                await targetMember.roles.add(validRoles);
                            }
                        } catch (e) {
                            console.error('Rol geri yükleme hatası:', e);
                        }
                    }
                }
            }
            
            db.db.prepare('UPDATE jail SET active = false WHERE id = ?').run(jailData.id);
            return interaction.editReply(`${EMOJIS.SUCCESS} <@${targetId}> adlı kullanıcı başarıyla hapisten çıkarıldı.`);
        } catch (error) {
            console.error('Unjail butonu hatası:', error);
            return interaction.editReply(`${EMOJIS.ERROR} İşlem sırasında bir hata oluştu.`);
        }
    }
    
    // 2. ÖNCEKİ CEZALAR (History)
    if (customId.startsWith('jail_history_')) {
        const targetId = customId.split('_')[2];
        
        const history = db.db.prepare('SELECT * FROM jail_logs WHERE user_id = ? AND guild_id = ? ORDER BY id DESC LIMIT 10').all(targetId, guild.id);
        
        if (!history || history.length === 0) {
            return interaction.reply({ content: 'Kullanıcının geçmiş hapis kaydı bulunmuyor.', flags: 64 });
        }
        
        const histEmbed = new EmbedBuilder()
            .setColor(0x2B2D31)
            .setTitle(`📜 Hapis Geçmişi (Son ${history.length})`)
            .setDescription(history.map((h: any, index: any) => {
                const date = `<t:${Math.floor(new Date(h.created_at).getTime() / 1000)}:d>`;
                return `**${index + 1}.** Yetkili: <@${h.moderator_id}> | Süre: \`${h.duration}\` | Tarih: ${date}\n└ Sebep: *${h.reason}*`;
            }).join('\n\n'));
            
        return interaction.reply({ embeds: [histEmbed], flags: 64 });
    }
    
    // 3. SÜREYİ DEĞİŞTİR (Change Duration)
    if (customId.startsWith('jail_duration_')) {
        const parts = customId.split('_');
        const targetId = parts[2];
        
        const stmt = db.db.prepare('SELECT * FROM jail WHERE guild_id = ? AND user_id = ? AND active = true');
        const jailData = stmt.get(guild.id, targetId);
        
        if (!jailData) {
            return interaction.reply({ content: `${EMOJIS.WARN} Kullanıcının aktif bir hapis kaydı yok. Süre değiştirilemez.`, flags: 64 });
        }
        
        const modal = new ModalBuilder()
            .setCustomId(`modal_jail_duration_${targetId}_${jailData.id}`)
            .setTitle('Süreyi Değiştir');
            
        const durationInput = new TextInputBuilder()
            .setCustomId('new_duration')
            .setLabel("Yeni Süre (Örn: 1h, 30m, 2d)")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Mevcut süre üzerine yazılır.')
            .setRequired(true);
            
        modal.addComponents(new ActionRowBuilder<any>().addComponents(durationInput));
        
        await interaction.showModal(modal);
    }
    
    // 4. MODAL GÖNDERİMİ
    if (interaction.isModalSubmit() && customId.startsWith('modal_jail_duration_')) {
        const parts = customId.split('_');
        const targetId = parts[3];
        const recordId = parts[4];
        
        const newDurationStr = interaction.fields.getTextInputValue('new_duration');
        const durationMs = ms(newDurationStr as any) as unknown as number;
        
        if (!durationMs || durationMs < 60000) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Geçersiz süre girdiniz. En az 1 dakika (\`1m\`) olmalıdır.`, flags: 64 });
        }
        
        const stmt = db.db.prepare('SELECT * FROM jail WHERE id = ? AND active = true');
        const jailData = stmt.get(recordId);
        
        if (!jailData) {
            return interaction.reply({ content: `${EMOJIS.WARN} Bu kayıt artık aktif değil veya geçersiz.`, flags: 64 });
        }
        
        try {
            const newEndTime = Date.now() + durationMs;
            db.db.prepare('UPDATE jail SET end_time = ?, duration = ? WHERE id = ?').run(newEndTime, durationMs, recordId);
            
            return interaction.reply({ content: `${EMOJIS.SUCCESS} Süre başarıyla güncellendi! Yeni bitiş: <t:${Math.floor(newEndTime / 1000)}:R>`, flags: 64 });
        } catch (error) {
            console.error('Jail süre değiştirme hatası:', error);
            return interaction.reply({ content: `${EMOJIS.ERROR} İşlem sırasında bir hata oluştu.`, flags: 64 });
        }
    }
}

export = { handleInteraction };
