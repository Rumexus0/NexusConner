import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

// Yardımcı fonksiyonlar
function parseDuration(duration: any) {
    const regex = /^(\d+)([smhdw])$/i;
    const match = duration.match(regex);
    
    if (!match) return null;
    
    const value = parseInt(match[1]);
    const unit = match[2].toLowerCase();
    
    switch (unit) {
        case 's': return value * 1000;
        case 'm': return value * 60 * 1000;
        case 'h': return value * 60 * 60 * 1000;
        case 'd': return value * 24 * 60 * 60 * 1000;
        case 'w': return value * 7 * 24 * 60 * 60 * 1000;
        default: return null;
    }
}

function formatTime(ms: any) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}g ${hours % 24}s`;
    if (hours > 0) return `${hours}s ${minutes % 60}d`;
    if (minutes > 0) return `${minutes}d ${seconds % 60}sn`;
    return `${seconds}sn`;
}

export = {
    name: 'jaillist',
    aliases: ['hapistekiler', 'cezalılar', 'jailed'],
    description: 'Hapiste olan kullanıcıları listeler',
    category: 'moderasyon',
    usage: `.jaillist`,
    examples: [`.jaillist`],
    permissions: ['ManageMessages'],
    
    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ Yetki Hatası')
                    .setDescription('Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısınız!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [errorEmbed] });
            }
            
            // Yükleniyor mesajı
            const loadingMsg = await message.channel.send(`${EMOJIS.LIST} Hapiste olan kullanıcılar listeleniyor...`);
            
            // Jail rolünü bul
            const jailRole = message.guild.roles.cache.find((role: any) => 
                role.name.toLowerCase().includes('jail') || 
                role.name.toLowerCase().includes('jailed') ||
                role.name.toLowerCase().includes('hapishane')
            );
            
            if (!jailRole) {
                await loadingMsg.delete().catch(() => {});
                
                const noJailEmbed = new EmbedBuilder()
                    .setColor('#2C2F33')
                    .setTitle('📋 HAPİSTE OLAN KULLANICILAR')
                    .setDescription(`${EMOJIS.ERROR} Bu sunucuda jail rolü bulunamadı. Hapiste olan kullanıcı yok.`)
                    .setThumbnail('https://cdn.discordapp.com/emojis/994406383447916584.gif')
                    .setFooter({ text: 'Jail Sistemi • Modern Moderation' })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [noJailEmbed] });
            }
            
            // Hapiste olan kullanıcıları bul (2 yöntem)
            const jailedByRole = message.guild.members.cache.filter((member: any) => 
                member.roles.cache.has(jailRole.id)
            );
            
            const jailedByData = (global as any).jailedUsers || {};
            const jailedInGuild = Object.entries(jailedByData).filter(([userId]) => {
                return message.guild.members.cache.has(userId);
            });
            
            // Tüm hapistekileri birleştir
            const allJailed = new Set();
            
            // Jail rolü olanları ekle
            jailedByRole.forEach((member: any) => allJailed.add(member.id));
            
            // Jail verisinde olanları ekle
            jailedInGuild.forEach(([userId]) => allJailed.add(userId));
            
            const jailedMembers = Array.from(allJailed);
            
            if (jailedMembers.length === 0) {
                await loadingMsg.delete().catch(() => {});
                
                const noJailEmbed = new EmbedBuilder()
                    .setColor('#2C2F33')
                    .setTitle('📋 HAPİSTE OLAN KULLANICILAR')
                    .setDescription(`${EMOJIS.SUCCESS} Şu anda hapiste olan kullanıcı bulunmuyor.`)
                    .setThumbnail('https://cdn.discordapp.com/emojis/994406383447916584.gif')
                    .setFooter({ text: 'Jail Sistemi • Modern Moderation' })
                    .setTimestamp();
                
                return message.channel.send({ embeds: [noJailEmbed] });
            }
            
            // Embed oluştur
            const listEmbed = new EmbedBuilder()
                .setColor('#FFA500')
                .setTitle('📋 HAPİSTE OLAN KULLANICILAR')
                .setDescription(`**${jailedMembers.length}** kullanıcı hapiste:`)
                .setThumbnail('https://cdn.discordapp.com/emojis/994406383447916584.gif');
            
            let fieldCount = 0;
            const maxFields = 10;
            
            for (const userId of jailedMembers.slice(0, maxFields)) {
                try {
                    const member = await message.guild.members.fetch(userId).catch(() => null);
                    if (!member) continue;
                    
                    const jailData = jailedByData[String(userId)];
                    let info = `<:nc_user:1586389548668293280> **Kullanıcı:** ${member.user}\n`;
                    
                    if (jailData) {
                        try {
                            const jailedBy = await message.guild.members.fetch(jailData.jailedBy).catch(() => ({ user: { tag: 'Bilinmiyor' } }));
                            info += `👮‍♂️ **Yetkili:** ${jailedBy.user.tag}\n`;
                            info += `<:nc_edit:1586389441751031899> **Sebep:** ${jailData.reason.substring(0, 80)}${jailData.reason.length > 80 ? '...' : ''}\n`;
                            
                            if (jailData.duration) {
                                const durationMs = parseDuration(jailData.duration);
                                if (durationMs) {
                                    const timeLeft = durationMs - (Date.now() - jailData.jailedAt);
                                    if (timeLeft > 0) {
                                        info += `<:nc_clock:1586389429524631724> **Kalan Süre:** ${formatTime(timeLeft)}\n`;
                                    } else {
                                        info += `<:nc_clock:1586389429524631724> **Süre:** Süre doldu\n`;
                                    }
                                } else {
                                    info += `<:nc_clock:1586389429524631724> **Süre:** ${jailData.duration}\n`;
                                }
                            } else {
                                info += `<:nc_clock:1586389429524631724> **Süre:** Süresiz\n`;
                            }
                            
                            info += `<:nc_calendar:1586389420800745574> **Atılma:** <t:${Math.floor(jailData.jailedAt / 1000)}:R>`;
                        } catch (err: any) {
                            info += `<:nc_edit:1586389441751031899> **Durum:** Jail verisi var\n`;
                        }
                    } else {
                        info += `<:nc_edit:1586389441751031899> **Durum:** Jail rolü var (veri yok)\n`;
                        info += `<:nc_tools:1586817907621494954> **Not:** Eski sistemle atılmış olabilir`;
                    }
                    
                    listEmbed.addFields({
                        name: `${member.user.tag}`,
                        value: info,
                        inline: false
                    });
                    
                    fieldCount++;
                    
                } catch (err: any) {
                    console.log(`Kullanıcı ${userId} bilgileri alınamadı:`, err.message);
                }
            }
            
            if (jailedMembers.length > maxFields) {
                listEmbed.addFields({
                    name: `${EMOJIS.CHART} Devamı...`,
                    value: `Toplam **${jailedMembers.length}** kullanıcı hapiste. İlk ${maxFields} gösteriliyor.`,
                    inline: false
                });
            }
            
            listEmbed.setFooter({ 
                text: `Toplam ${jailedMembers.length} kullanıcı • ${message.guild.name}`, 
                iconURL: message.guild.iconURL() 
            });
            
            await loadingMsg.delete().catch(() => {});
            await message.channel.send({ embeds: [listEmbed] });
            
        } catch (error: any) {
            console.error('Jaillist komutunda hata:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor('#FF0000')
                .setTitle('❌ HATA')
                .setDescription('Hapiste olan kullanıcılar listelenirken bir hata oluştu!')
                .setFooter({ text: 'Jail Sistemi • Hata' })
                .setTimestamp();
            
            await message.channel.send({ embeds: [errorEmbed] });
        }
    }
};