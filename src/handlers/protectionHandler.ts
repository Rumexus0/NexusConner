/**
 * ProtectionHandler — Sunucu Koruma Sistemi
 * 
 * İzinsiz yapılan tüm tehlikeli işlemleri algılar,
 * geri alır ve log kanalına bildirir.
 * 
 * Korunan işlemler:
 * - Kanal oluşturma/silme/düzenleme/isim değiştirme/izin değiştirme
 * - Rol oluşturma/silme/düzenleme/isim değiştirme/izin değiştirme
 * - Sunucu ayarlarını değiştirme
 * - Ban, Kick, Timeout
 * - Birisine rol alıp verme
 */

import { Events, EmbedBuilder, AuditLogEvent, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../utils/emojis');
import db = require('./databaseHandler');

class ProtectionHandler {
    client!: any;
    constructor(client: any) {
        this.client = client;
        this._registerEvents();
        console.log('🛡️ Koruma sistemi başlatıldı!');
    }

    // ——————————————————————————————————————————————
    //  YARDIMCI FONKSİYONLAR
    // ——————————————————————————————————————————————

    /**
     * İşlemi yapan kişiyi audit log'dan bulur
     */
    async _getExecutor(guild: any, auditType: any, targetId: any, withinMs = 5000) {
        try {
            if (!guild.members.me.permissions.has(PermissionsBitField.Flags.ViewAuditLog)) return null;
            
            const fetchedLogs = await guild.fetchAuditLogs({ limit: 1, type: auditType });
            const entry = fetchedLogs.entries.first();
            
            if (!entry) return null;
            
            // İşlem son 5 saniye içinde mi?
            const timeDiff = Date.now() - entry.createdTimestamp;
            if (timeDiff > withinMs) return null;
            
            // Target ID eşleşiyor mu?
            if (targetId && entry.target?.id !== targetId) return null;
            
            return entry.executor;
        } catch (error) {
            return null;
        }
    }

    /**
     * Bir kullanıcının izinli olup olmadığını kontrol eder
     * Sunucu sahibi, bot sahibi ve izin listesindekiler izinlidir
     */
    _isAllowed(guild: any, userId: any, member: any = null) {
        // Sunucu sahibi her zaman izinli
        if (guild.ownerId === userId) return true;
        
        // Bot sahibi her zaman izinli
        const botOwners = this.client.config?.bot?.owners || [];
        if (botOwners.includes(userId)) return true;

        // Bot kendisi izinli
        if (userId === this.client.user.id) return true;

        // Kullanıcı ID olarak izinli mi?
        if (db.isKorumaIzinli(guild.id, userId)) return true;

        // Kullanıcının rollerinden biri izinli mi?
        if (member) {
            const roleIds = Array.from(member.roles.cache.keys());
            if (db.isKorumaIzinliByRoles(guild.id, roleIds)) return true;
        }

        return false;
    }

    /**
     * Koruma aktif mi kontrol eder
     */
    _isProtectionEnabled(guildId: any) {
        const settings = db.getKorumaSettings(guildId);
        return settings && settings.enabled;
    }

    /**
     * Log kanalına embed gönderir
     */
    async _sendLog(guild: any, color: any, title: any, description: any, executor: any = null) {
        try {
            const settings = db.getKorumaSettings(guild.id);
            if (!settings || !settings.log_channel_id) return;

            const logChannel = guild.channels.cache.get(settings.log_channel_id);
            if (!logChannel) return;

            const embed = new EmbedBuilder()
                .setColor(color)
                .setTitle(`🛡️ ${title}`)
                .setDescription(description)
                .setTimestamp()
                .setFooter({ text: `${guild.name} • Koruma Sistemi`, iconURL: guild.iconURL() });

            if (executor) {
                embed.addFields({ name: `${EMOJIS.WARN} İşlemi Yapan`, value: `${executor} (\`${executor.tag}\` / \`${executor.id}\`)`, inline: false });
            }

            await logChannel.send({ embeds: [embed] }).catch(() => {});
        } catch (error) {
            // Log gönderilemedi, yoksay
        }
    }

    // ——————————————————————————————————————————————
    //  EVENT KAYITLARI
    // ——————————————————————————————————————————————

    _registerEvents() {
        // === BOT EKLEME KORUMASI ===
        this.client.on(Events.GuildMemberAdd, async (member: any) => {
            if (!member.guild) return;
            if (!member.user.bot) return; // Sadece sunucuya eklenen botları kontrol et
            if (!this._isProtectionEnabled(member.guild.id)) return;

            const executor = await this._getExecutor(member.guild, AuditLogEvent.BotAdd, member.id);
            if (!executor) return; // Ekleyen bulunamazsa es geç

            const executorMember = member.guild.members.cache.get(executor.id);
            if (this._isAllowed(member.guild, executor.id, executorMember)) return;

            // İşlemi geri al — botu sunucudan at
            try {
                await member.kick('Koruma sistemi: İzinsiz bot ekleme');
            } catch (e) {}

            await this._sendLog(member.guild, 0xFF0000, 'İzinsiz Bot Ekleme Engellendi',
                `**Eklenen Bot:** ${member.user} (\`${member.user.tag}\`)\n**İşlem:** İzinsiz eklenen bot sunucudan atıldı.`, executor);
        });
        // === KANAL İŞLEMLERİ ===

        // Kanal oluşturma
        this.client.on(Events.ChannelCreate, async (channel: any) => {
            if (!channel.guild) return;
            if (!this._isProtectionEnabled(channel.guild.id)) return;

            const executor = await this._getExecutor(channel.guild, AuditLogEvent.ChannelCreate, channel.id);
            if (!executor) return;

            const member = channel.guild.members.cache.get(executor.id);
            if (this._isAllowed(channel.guild, executor.id, member)) return;

            // İşlemi geri al — kanalı sil
            try {
                await channel.delete('Koruma sistemi: İzinsiz kanal oluşturma');
            } catch (e) {}

            await this._sendLog(channel.guild, 0xFF0000, 'İzinsiz Kanal Oluşturma Engellendi',
                `**Kanal:** \`#${channel.name}\`\n**Tür:** Kanal oluşturma\n**İşlem:** Kanal silindi (Geri alındı)`, executor);
        });

        // Kanal silme
        this.client.on(Events.ChannelDelete, async (channel: any) => {
            if (!channel.guild) return;
            if (!this._isProtectionEnabled(channel.guild.id)) return;

            const executor = await this._getExecutor(channel.guild, AuditLogEvent.ChannelDelete, channel.id);
            if (!executor) return;

            const member = channel.guild.members.cache.get(executor.id);
            if (this._isAllowed(channel.guild, executor.id, member)) return;

            // Kanalı yeniden oluşturmaya çalış
            try {
                await channel.guild.channels.create({
                    name: channel.name,
                    type: channel.type,
                    parent: channel.parentId || null,
                    permissionOverwrites: channel.permissionOverwrites?.cache?.map((po: any) => ({
                        id: po.id,
                        allow: po.allow,
                        deny: po.deny,
                        type: po.type
                    })) || [],
                    topic: channel.topic || undefined,
                    nsfw: channel.nsfw || false,
                    rateLimitPerUser: channel.rateLimitPerUser || 0,
                    position: channel.rawPosition || 0,
                    reason: 'Koruma sistemi: İzinsiz kanal silme geri alındı'
                });
            } catch (e) {}

            await this._sendLog(channel.guild, 0xFF0000, 'İzinsiz Kanal Silme Engellendi',
                `**Kanal:** \`#${channel.name}\`\n**Tür:** Kanal silme\n**İşlem:** Kanal yeniden oluşturuldu`, executor);
        });

        // Kanal düzenleme (isim, izin, vs.)
        this.client.on(Events.ChannelUpdate, async (oldChannel: any, newChannel: any) => {
            if (!newChannel.guild) return;
            if (!this._isProtectionEnabled(newChannel.guild.id)) return;

            const executor = await this._getExecutor(newChannel.guild, AuditLogEvent.ChannelUpdate, newChannel.id);
            if (!executor) return;

            const member = newChannel.guild.members.cache.get(executor.id);
            if (this._isAllowed(newChannel.guild, executor.id, member)) return;

            // Değişiklikleri geri al
            const changes = [];
            try {
                const revertData: any = {};

                if (oldChannel.name !== newChannel.name) {
                    revertData.name = oldChannel.name;
                    changes.push(`İsim: \`${newChannel.name}\` → \`${oldChannel.name}\``);
                }
                if (oldChannel.topic !== newChannel.topic) {
                    revertData.topic = oldChannel.topic || '';
                    changes.push('Konu değiştirildi');
                }
                if (oldChannel.nsfw !== newChannel.nsfw) {
                    revertData.nsfw = oldChannel.nsfw;
                    changes.push('NSFW ayarı değiştirildi');
                }
                if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) {
                    revertData.rateLimitPerUser = oldChannel.rateLimitPerUser;
                    changes.push('Yavaş mod değiştirildi');
                }

                if (Object.keys(revertData).length > 0) {
                    revertData.reason = 'Koruma sistemi: İzinsiz kanal düzenleme geri alındı';
                    await newChannel.edit(revertData);
                }

                // İzin değişikliklerini geri al
                const oldPerms = oldChannel.permissionOverwrites?.cache;
                const newPerms = newChannel.permissionOverwrites?.cache;

                if (oldPerms && newPerms) {
                    // Yeni eklenen izinleri sil
                    for (const [id, perm] of newPerms) {
                        if (!oldPerms.has(id)) {
                            await newChannel.permissionOverwrites.delete(id, 'Koruma sistemi');
                            changes.push(`Eklenen izin silindi: <@&${id}>`);
                        }
                    }
                    // Değiştirilen izinleri geri al
                    for (const [id, oldPerm] of oldPerms) {
                        const newPerm = newPerms.get(id);
                        if (newPerm && (oldPerm.allow.bitfield !== newPerm.allow.bitfield || oldPerm.deny.bitfield !== newPerm.deny.bitfield)) {
                            await newChannel.permissionOverwrites.edit(id, {}, {
                                allow: oldPerm.allow,
                                deny: oldPerm.deny,
                                reason: 'Koruma sistemi'
                            });
                            changes.push(`İzin geri alındı: <@&${id}>`);
                        }
                    }
                }
            } catch (e) {}

            if (changes.length > 0) {
                await this._sendLog(newChannel.guild, 0xFF8C00, 'İzinsiz Kanal Düzenleme Engellendi',
                    `**Kanal:** ${newChannel}\n**Değişiklikler:**\n${changes.map(c => `• ${c}`).join('\n')}\n**İşlem:** Geri alındı`, executor);
            }
        });

        // === ROL İŞLEMLERİ ===

        // Rol oluşturma
        this.client.on(Events.GuildRoleCreate, async (role: any) => {
            if (!this._isProtectionEnabled(role.guild.id)) return;

            const executor = await this._getExecutor(role.guild, AuditLogEvent.RoleCreate, role.id);
            if (!executor) return;

            const member = role.guild.members.cache.get(executor.id);
            if (this._isAllowed(role.guild, executor.id, member)) return;

            try {
                await role.delete('Koruma sistemi: İzinsiz rol oluşturma');
            } catch (e) {}

            await this._sendLog(role.guild, 0xFF0000, 'İzinsiz Rol Oluşturma Engellendi',
                `**Rol:** \`${role.name}\`\n**İşlem:** Rol silindi (Geri alındı)`, executor);
        });

        // Rol silme
        this.client.on(Events.GuildRoleDelete, async (role: any) => {
            if (!this._isProtectionEnabled(role.guild.id)) return;

            const executor = await this._getExecutor(role.guild, AuditLogEvent.RoleDelete, role.id);
            if (!executor) return;

            const member = role.guild.members.cache.get(executor.id);
            if (this._isAllowed(role.guild, executor.id, member)) return;

            try {
                await role.guild.roles.create({
                    name: role.name,
                    color: role.color,
                    hoist: role.hoist,
                    permissions: role.permissions,
                    mentionable: role.mentionable,
                    position: role.rawPosition,
                    reason: 'Koruma sistemi: İzinsiz rol silme geri alındı'
                });
            } catch (e) {}

            await this._sendLog(role.guild, 0xFF0000, 'İzinsiz Rol Silme Engellendi',
                `**Rol:** \`${role.name}\`\n**İşlem:** Rol yeniden oluşturuldu`, executor);
        });

        // Rol düzenleme
        this.client.on(Events.GuildRoleUpdate, async (oldRole: any, newRole: any) => {
            if (!this._isProtectionEnabled(newRole.guild.id)) return;

            const executor = await this._getExecutor(newRole.guild, AuditLogEvent.RoleUpdate, newRole.id);
            if (!executor) return;

            const member = newRole.guild.members.cache.get(executor.id);
            if (this._isAllowed(newRole.guild, executor.id, member)) return;

            const changes = [];
            try {
                const revertData: any = {};

                if (oldRole.name !== newRole.name) {
                    revertData.name = oldRole.name;
                    changes.push(`İsim: \`${newRole.name}\` → \`${oldRole.name}\``);
                }
                if (oldRole.color !== newRole.color) {
                    revertData.color = oldRole.color;
                    changes.push('Renk değiştirildi');
                }
                if (oldRole.hoist !== newRole.hoist) {
                    revertData.hoist = oldRole.hoist;
                    changes.push('Ayrı gösterilme ayarı değiştirildi');
                }
                if (oldRole.mentionable !== newRole.mentionable) {
                    revertData.mentionable = oldRole.mentionable;
                    changes.push('Etiketlenebilirlik değiştirildi');
                }
                if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
                    revertData.permissions = oldRole.permissions;
                    changes.push('İzinler değiştirildi');
                }

                if (Object.keys(revertData).length > 0) {
                    revertData.reason = 'Koruma sistemi: İzinsiz rol düzenleme geri alındı';
                    await newRole.edit(revertData);
                }
            } catch (e) {}

            if (changes.length > 0) {
                await this._sendLog(newRole.guild, 0xFF8C00, 'İzinsiz Rol Düzenleme Engellendi',
                    `**Rol:** ${newRole}\n**Değişiklikler:**\n${changes.map(c => `• ${c}`).join('\n')}\n**İşlem:** Geri alındı`, executor);
            }
        });

        // === SUNUCU AYARLARI ===

        this.client.on(Events.GuildUpdate, async (oldGuild: any, newGuild: any) => {
            if (!this._isProtectionEnabled(newGuild.id)) return;

            const executor = await this._getExecutor(newGuild, AuditLogEvent.GuildUpdate, newGuild.id);
            if (!executor) return;

            const member = newGuild.members.cache.get(executor.id);
            if (this._isAllowed(newGuild, executor.id, member)) return;

            const changes = [];
            try {
                const revertData: any = {};

                if (oldGuild.name !== newGuild.name) {
                    revertData.name = oldGuild.name;
                    changes.push(`Sunucu adı: \`${newGuild.name}\` → \`${oldGuild.name}\``);
                }
                if (oldGuild.iconURL() !== newGuild.iconURL()) {
                    revertData.icon = oldGuild.iconURL();
                    changes.push('Sunucu ikonu değiştirildi');
                }
                if (oldGuild.bannerURL() !== newGuild.bannerURL()) {
                    changes.push('Sunucu banner değiştirildi');
                }
                if (oldGuild.verificationLevel !== newGuild.verificationLevel) {
                    revertData.verificationLevel = oldGuild.verificationLevel;
                    changes.push('Doğrulama seviyesi değiştirildi');
                }
                if (oldGuild.defaultMessageNotifications !== newGuild.defaultMessageNotifications) {
                    revertData.defaultMessageNotifications = oldGuild.defaultMessageNotifications;
                    changes.push('Varsayılan bildirim ayarı değiştirildi');
                }

                if (Object.keys(revertData).length > 0) {
                    revertData.reason = 'Koruma sistemi: İzinsiz sunucu ayarı değiştirme geri alındı';
                    await newGuild.edit(revertData);
                }
            } catch (e) {}

            if (changes.length > 0) {
                await this._sendLog(newGuild, 0xFF0000, 'İzinsiz Sunucu Ayarı Değişikliği Engellendi',
                    `**Değişiklikler:**\n${changes.map(c => `• ${c}`).join('\n')}\n**İşlem:** Geri alındı`, executor);
            }
        });

        // === BAN İŞLEMLERİ ===

        this.client.on(Events.GuildBanAdd, async (ban: any) => {
            if (!this._isProtectionEnabled(ban.guild.id)) return;

            const executor = await this._getExecutor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
            if (!executor) return;

            const member = ban.guild.members.cache.get(executor.id);
            if (this._isAllowed(ban.guild, executor.id, member)) return;

            // Banı geri al
            try {
                await ban.guild.members.unban(ban.user.id, 'Koruma sistemi: İzinsiz ban geri alındı');
            } catch (e) {}

            await this._sendLog(ban.guild, 0xFF0000, 'İzinsiz Ban Engellendi',
                `**Banlanan:** ${ban.user} (\`${ban.user.tag}\`)\n**İşlem:** Ban kaldırıldı (Geri alındı)`, executor);
        });

        // === KICK İŞLEMLERİ ===

        this.client.on(Events.GuildMemberRemove, async (member: any) => {
            if (!this._isProtectionEnabled(member.guild.id)) return;

            // Kick mi yoksa ayrılma mı kontrol et
            const executor = await this._getExecutor(member.guild, AuditLogEvent.MemberKick, member.id);
            if (!executor) return; // Doğal ayrılma

            const executorMember = member.guild.members.cache.get(executor.id);
            if (this._isAllowed(member.guild, executor.id, executorMember)) return;

            await this._sendLog(member.guild, 0xFF0000, 'İzinsiz Kick Algılandı',
                `**Atılan:** ${member.user} (\`${member.user.tag}\`)\n**Not:** Kick geri alınamaz, kullanıcı tekrar davet edilmelidir.`, executor);
        });

        // === TIMEOUT İŞLEMLERİ ===

        this.client.on(Events.GuildMemberUpdate, async (oldMember: any, newMember: any) => {
            if (!this._isProtectionEnabled(newMember.guild.id)) return;

            // Timeout kontrolü
            const wasTimedOut = oldMember.communicationDisabledUntilTimestamp;
            const isTimedOut = newMember.communicationDisabledUntilTimestamp;

            if (!wasTimedOut && isTimedOut) {
                // Yeni timeout verildi
                const executor = await this._getExecutor(newMember.guild, AuditLogEvent.MemberUpdate, newMember.id);
                if (!executor) return;

                const executorMember = newMember.guild.members.cache.get(executor.id);
                if (this._isAllowed(newMember.guild, executor.id, executorMember)) return;

                // Timeout'u kaldır
                try {
                    await newMember.timeout(null, 'Koruma sistemi: İzinsiz timeout geri alındı');
                } catch (e) {}

                await this._sendLog(newMember.guild, 0xFF8C00, 'İzinsiz Timeout Engellendi',
                    `**Üye:** ${newMember.user} (\`${newMember.user.tag}\`)\n**İşlem:** Timeout kaldırıldı (Geri alındı)`, executor);
                return; // Rol değişikliği kontrolüne geçme
            }

            // === ROL ALMA / VERME ===
            const oldRoles = oldMember.roles.cache;
            const newRoles = newMember.roles.cache;

            const addedRoles = newRoles.filter((r: any) => !oldRoles.has(r.id));
            const removedRoles = oldRoles.filter((r: any) => !newRoles.has(r.id));

            if (addedRoles.size === 0 && removedRoles.size === 0) return;

            const executor = await this._getExecutor(newMember.guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
            if (!executor) return;

            const executorMember = newMember.guild.members.cache.get(executor.id);
            if (this._isAllowed(newMember.guild, executor.id, executorMember)) return;

            // Rol değişikliklerini geri al
            try {
                if (addedRoles.size > 0) {
                    await newMember.roles.remove(addedRoles, 'Koruma sistemi: İzinsiz rol verme geri alındı');
                }
                if (removedRoles.size > 0) {
                    await newMember.roles.add(removedRoles, 'Koruma sistemi: İzinsiz rol alma geri alındı');
                }
            } catch (e) {}

            const changes = [];
            if (addedRoles.size > 0) changes.push(`**Verilen roller:** ${addedRoles.map((r: any) => r.toString()).join(', ')}`);
            if (removedRoles.size > 0) changes.push(`**Alınan roller:** ${removedRoles.map((r: any) => r.toString()).join(', ')}`);

            await this._sendLog(newMember.guild, 0xFF8C00, 'İzinsiz Rol Değişikliği Engellendi',
                `**Üye:** ${newMember.user} (\`${newMember.user.tag}\`)\n${changes.join('\n')}\n**İşlem:** Geri alındı`, executor);
        });
    }
}

export = ProtectionHandler;
