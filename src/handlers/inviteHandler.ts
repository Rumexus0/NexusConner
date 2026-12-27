import db = require('./databaseHandler');

class InviteHandler {
    invitesCache!: any;
    vanityCache!: any;
    constructor() {
        this.invitesCache = new Map(); // Map<guildId, Map<code, { uses, inviterId }>>
        this.vanityCache = new Map();  // Map<guildId, { code, uses }>
    }

    /**
     * Bot başlatıldığında tüm sunucuların davetlerini önbelleğe alır
     */
    async initCache(client: any) {
        console.log('📩 [INVITE] Davet önbelleği oluşturuluyor...');
        let totalInvitesCached = 0;

        for (const [guildId, guild] of client.guilds.cache) {
            await this.fetchGuildInvites(guild);
            if (this.invitesCache.has(guildId)) {
                totalInvitesCached += this.invitesCache.get(guildId).size;
            }
        }

        console.log(`✅ [INVITE] Davet önbelleği tamamlandı! (${totalInvitesCached} davet izleniyor)`);
    }

    /**
     * Bir sunucunun davetlerini çekip önbelleğe kaydeder
     */
    async fetchGuildInvites(guild: any) {
        try {
            const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
            if (!me || !me.permissions.has('ManageGuild')) return;

            const invites = await guild.invites.fetch().catch(() => null);
            if (!invites) return;

            const guildInvites = new Map();
            for (const [code, invite] of invites) {
                guildInvites.set(code, {
                    code: invite.code,
                    uses: invite.uses || 0,
                    inviterId: invite.inviter?.id || null,
                    inviterTag: invite.inviter ? `${invite.inviter.username}` : 'Bilinmiyor'
                });
            }

            this.invitesCache.set(guild.id, guildInvites);

            // Vanity URL kontrolü (Sunucu özel bağlantısı)
            if (guild.features.includes('VANITY_URL')) {
                const vanity = await guild.fetchVanityData().catch(() => null);
                if (vanity && vanity.code) {
                    this.vanityCache.set(guild.id, {
                        code: vanity.code,
                        uses: vanity.uses || 0
                    });
                }
            }
        } catch (error) {
            // İzin yoksa veya hata oluşursa sessizce geç
        }
    }

    /**
     * Yeni üye katıldığında çalışan fonksiyon
     */
    async handleMemberAdd(member: any) {
        const guild = member.guild;

        // Önbellek yoksa sunucu davetlerini çek
        if (!this.invitesCache.has(guild.id)) {
            await this.fetchGuildInvites(guild);
        }

        const cachedInvites = this.invitesCache.get(guild.id) || new Map();
        const cachedVanity = this.vanityCache.get(guild.id);

        let usedInvite = null;
        let isVanity = false;

        try {
            const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
            // Güncel davetleri çek
            if (me && me.permissions.has('ManageGuild')) {
                const currentInvites = await guild.invites.fetch().catch(() => null);

                if (currentInvites) {
                    // Kullanımı 1 artan daveti bul
                    for (const [code, invite] of currentInvites) {
                        const cached = cachedInvites.get(code);
                        if (cached && invite.uses > cached.uses) {
                            usedInvite = {
                                code: invite.code,
                                uses: invite.uses,
                                inviterId: invite.inviter?.id || null,
                                inviterUser: invite.inviter || null
                            };
                            break;
                        }
                    }

                    // Önbellekte olmayan ve kullanımı > 0 olan yeni davet
                    if (!usedInvite) {
                        for (const [code, invite] of currentInvites) {
                            if (!cachedInvites.has(code) && invite.uses > 0) {
                                usedInvite = {
                                    code: invite.code,
                                    uses: invite.uses,
                                    inviterId: invite.inviter?.id || null,
                                    inviterUser: invite.inviter || null
                                };
                                break;
                            }
                        }
                    }

                    // Cache'i güncelle
                    const updatedCache = new Map();
                    for (const [code, invite] of currentInvites) {
                        updatedCache.set(code, {
                            code: invite.code,
                            uses: invite.uses || 0,
                            inviterId: invite.inviter?.id || null,
                            inviterTag: invite.inviter ? invite.inviter.username : 'Bilinmiyor'
                        });
                    }
                    this.invitesCache.set(guild.id, updatedCache);
                }

                // Eşleşen komut daveti bulunamadıysa Vanity URL kontrol et
                if (!usedInvite && guild.features.includes('VANITY_URL')) {
                    const currentVanity = await guild.fetchVanityData().catch(() => null);
                    if (currentVanity && cachedVanity && currentVanity.uses > cachedVanity.uses) {
                        usedInvite = {
                            code: currentVanity.code,
                            isVanity: true
                        };
                        isVanity = true;
                        this.vanityCache.set(guild.id, {
                            code: currentVanity.code,
                            uses: currentVanity.uses
                        });
                    }
                }
            }
        } catch (error) {
            console.error('Invite match error:', error);
        }

        // Sahte hesap kontrolü (7 günden yeni oluşturulmuş hesaplar)
        const accountAgeDays = (Date.now() - member.user.createdTimestamp) / (1000 * 60 * 60 * 24);
        const isFake = accountAgeDays < 7;

        // Veritabanına kaydet
        const inviterId = usedInvite ? usedInvite.inviterId : null;
        const code = usedInvite ? usedInvite.code : null;
        db.recordInviteJoin(guild.id, member.id, inviterId, code, isVanity, isFake);

        // Log kanalını çek
        const settings = db.getInviteSettings(guild.id);
        if (!settings || !settings.log_channel_id) return;

        const logChannel = guild.channels.cache.get(settings.log_channel_id) || await guild.channels.fetch(settings.log_channel_id).catch(() => null);
        if (!logChannel) return;

        // Mesaj Formatı (Türkçe, hareketli emojili ve detaylı davet takibi)
        let logText = '';
        const username = member.user.username;
        const girisEmoji = '<a:nexusgiris:1536827717612470392>';

        // Kullanıcı başka birisi tarafından mı davet edildi? (Kendi oluşturduğu linki kullandıysa sayma)
        if (usedInvite && usedInvite.inviterId && usedInvite.inviterId !== member.id) {
            // Başka birisi tarafından davet edildi
            const inviterUser = usedInvite.inviterUser || await member.client.users.fetch(usedInvite.inviterId).catch(() => null);
            const inviterName = inviterUser ? inviterUser.username : 'Bilinmiyor';
            const inviterStats = db.getUserInvites(guild.id, usedInvite.inviterId);

            logText = `${girisEmoji} **${username}**, **${inviterName}** davetiyle katıldı! (**${inviterStats.total}** davet).`;
        } else {
            // Kendi linkiyle geldiyse, davet eden yoksa veya Özel Davet / Vanity URL kullandıysa
            logText = `${girisEmoji} **${username} Özel Davet Kullanarak Katıldı.**`;
        }

        // Düz metin olarak log kanalına gönder
        await logChannel.send({ content: logText }).catch((err: any) => console.error('[INVITE LOG SEND ERROR]', err));
    }

    /**
     * Üye ayrıldığında çalışan fonksiyon
     */
    async handleMemberRemove(member: any) {
        const guild = member.guild;

        // DB'den ayrılma kaydını işle
        const record = db.recordInviteLeave(guild.id, member.id);

        const settings = db.getInviteSettings(guild.id);
        if (!settings || !settings.log_channel_id) return;

        const logChannel = guild.channels.cache.get(settings.log_channel_id) || await guild.channels.fetch(settings.log_channel_id).catch(() => null);
        if (!logChannel) return;

        const username = member.user.username;
        const cikisEmoji = '<a:nexuscikis:1536827744464273590>';
        let leaveText = '';

        if (record && record.inviter_id && record.inviter_id !== member.id) {
            // Başka birisi tarafından davet edilmişti
            const inviterUser = await member.client.users.fetch(record.inviter_id).catch(() => null);
            const inviterName = inviterUser ? inviterUser.username : 'Bilinmiyor';
            const inviterStats = db.getUserInvites(guild.id, record.inviter_id);

            leaveText = [
                `${cikisEmoji} **${username} Sunucudan Çıkış Yaptı.**`,
                `${cikisEmoji} **Davet Eden: ${inviterName}**`,
                `${cikisEmoji} **Davet Sayısı: ${inviterStats.total}**`
            ].join('\n');
        } else {
            // Kendi linkiyle katılmıştı, davet eden yoksa veya Özel Davet kullandıysa
            leaveText = `${cikisEmoji} **${username} Sunucudan Ayrıldı Sunucuya Özel Davet Kullanarak Katılmış.**`;
        }

        await logChannel.send({ content: leaveText }).catch((err: any) => console.error('[INVITE LEAVE LOG ERROR]', err));
    }

    /**
     * Yeni davet oluşturulduğunda önbelleği günceller
     */
    handleInviteCreate(invite: any) {
        if (!invite.guild) return;
        const guildInvites = this.invitesCache.get(invite.guild.id) || new Map();
        guildInvites.set(invite.code, {
            code: invite.code,
            uses: invite.uses || 0,
            inviterId: invite.inviter?.id || null,
            inviterTag: invite.inviter ? invite.inviter.username : 'Bilinmiyor'
        });
        this.invitesCache.set(invite.guild.id, guildInvites);
    }

    /**
     * Davet silindiğinde önbellekten kaldırır
     */
    handleInviteDelete(invite: any) {
        if (!invite.guild) return;
        const guildInvites = this.invitesCache.get(invite.guild.id);
        if (guildInvites) {
            guildInvites.delete(invite.code);
        }
    }
}

export = new InviteHandler();
