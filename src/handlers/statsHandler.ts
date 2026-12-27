import db = require('./databaseHandler');
import EMOJIS = require('../utils/emojis');

class StatsHandler {
    client!: any;
    interval!: any;
    constructor(client: any) {
        this.client = client;
        this.interval = null;
    }

    start() {
        if (this.interval) clearInterval(this.interval);
        
        // İlk güncellemeyi 10 saniye sonra yap (bot tamamen açılınca)
        setTimeout(() => this.updateAll(), 10000);

        // 5 dakikada bir güncelle
        this.interval = setInterval(() => this.updateAll(), 5 * 60 * 1000);
        console.log('✅ Sunucu İstatistik sistemi başlatıldı (5 dk periyot).');
    }

    async updateAll() {
        const statsData = db.getAllServerStats();
        if (!statsData || statsData.length === 0) return;

        for (const data of statsData) {
            await this.updateGuildStats(data.guild_id);
        }
    }

    async updateGuildStats(guildId: any) {
        try {
            const guild = await this.client.guilds.fetch(guildId).catch(() => null);
            if (!guild) return;

            const data = db.getServerStats(guildId);
            if (!data) return;

            // Sunucudaki tüm üyeleri çek (Opcode 8 Rate limit yememek için catch ekliyoruz, hata verirse cache'den sayar)
            await guild.members.fetch().catch(() => {});
            
            let onlineCount = 0;
            let idleCount = 0;
            let dndCount = 0;

            guild.members.cache.forEach((member: any) => {
                if (!member.user.bot) {
                    const status = member.presence?.status || 'offline';
                    if (status === 'online') onlineCount++;
                    else if (status === 'idle') idleCount++;
                    else if (status === 'dnd') dndCount++;
                }
            });

            const activeCount = onlineCount + idleCount + dndCount;
            const totalCount = guild.memberCount;

            const categoryChannel = guild.channels.cache.get(data.category_id);
            if (categoryChannel && categoryChannel.name !== `${EMOJIS.getEmoji('CHART')} Sunucu İstatistikleri`) {
                await categoryChannel.setName(`${EMOJIS.getEmoji('CHART')} Sunucu İstatistikleri`).catch(() => {});
            }

            const memberChannel = guild.channels.cache.get(data.member_channel_id);
            if (memberChannel) {
                await memberChannel.setName(`Aktif Üye • ${activeCount.toLocaleString('tr-TR')} / ${totalCount.toLocaleString('tr-TR')}`).catch(() => {});
            }

            const statusChannel = guild.channels.cache.get(data.status_channel_id);
            if (statusChannel) {
                await statusChannel.setName(`${EMOJIS.getEmoji('DOT_GREEN')} ${onlineCount} ${EMOJIS.getEmoji('BLOCK')} ${dndCount} 🌙 ${idleCount}`).catch(() => {});
            }

        } catch (error: any) {
            console.error(`Sunucu istatistik güncelleme hatası (${guildId}):`, error.message);
        }
    }
}

export = StatsHandler;
