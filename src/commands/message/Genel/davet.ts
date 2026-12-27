import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'davet',
    description: 'Davet istatistiklerinizi görüntüler veya davet sistemini yönetir.',
    category: 'Genel',
    usage: '.davet [kullanıcı] | .davet-top | .davet-kanal #kanal | .davet-sıfırla [kullanıcı/hepsi]',
    aliases: ['invites', 'davetim', 'davet-top', 'davet-kanal', 'davet-sıfırla', 'davetsıfırla'],

    async execute(message: any, args: any) {
        const guild = message.guild;
        const commandName = message.content.slice(message.prefix?.length || 1).trim().split(/ +/)[0].toLowerCase();

        // ═══ ALIAS HIZLI ERİŞİM: .davet-top ═══
        if (commandName === 'davet-top') {
            return await this.showLeaderboard(message);
        }

        // ═══ ALIAS HIZLI ERİŞİM: .davet-kanal ═══
        if (commandName === 'davet-kanal') {
            return await this.setChannel(message, args);
        }

        // ═══ ALIAS HIZLI ERİŞİM: .davet-sıfırla ═══
        if (commandName === 'davet-sıfırla' || commandName === 'davetsıfırla') {
            return await this.resetInvites(message, args);
        }

        const subOption = args[0]?.toLowerCase();

        if (subOption === 'top' || subOption === 'liderlik' || subOption === 'sıralama') {
            return await this.showLeaderboard(message);
        }

        if (subOption === 'kanal' || subOption === 'log') {
            return await this.setChannel(message, args.slice(1));
        }

        if (subOption === 'sıfırla' || subOption === 'reset') {
            return await this.resetInvites(message, args.slice(1));
        }

        // ═══ VARSAYILAN: KULLANICI DAVET BİLGİSİ ═══
        let targetUser = message.author;

        if (message.mentions.users.first()) {
            targetUser = message.mentions.users.first();
        } else if (args[0] && !['top', 'liderlik', 'kanal', 'sıfırla'].includes(subOption)) {
            const fetched = await message.client.users.fetch(args[0]).catch(() => null);
            if (fetched) targetUser = fetched;
        }

        const stats = db.getUserInvites(guild.id, targetUser.id);

        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle(`📩 ${targetUser.username} — Davet Bilgileri`)
            .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
            .addFields(
                { name: `${EMOJIS.SPARKLE} Toplam Davet`, value: `\`${stats.total}\``, inline: true },
                { name: `${EMOJIS.SUCCESS} Gerçek Davet`, value: `\`${stats.regular}\``, inline: true },
                { name: `${EMOJIS.WARN} Sahte (Fake)`, value: `\`${stats.fake}\``, inline: true },
                { name: '📤 Ayrılan (Leave)', value: `\`${stats.leave}\``, inline: true }
            )
            .setFooter({ text: `${guild.name} • Davet Takip Sistemi`, iconURL: guild.iconURL() })
            .setTimestamp();

        return message.reply({ embeds: [embed] });
    },

    // Liderlik Sıralaması
    async showLeaderboard(message: any) {
        const leaderboard = db.getInviteLeaderboard(message.guild.id, 10);

        if (leaderboard.length === 0) {
            return message.reply(`${EMOJIS.INFO} Henüz bu sunucuda davet verisi bulunmuyor.`);
        }

        const lines = [];
        for (let i = 0; i < leaderboard.length; i++) {
            const row = leaderboard[i];
            const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `**#${i + 1}**`;
            const user = await message.client.users.fetch(row.user_id).catch(() => null);
            const name = user ? `**${user.username}**` : `\`${row.user_id}\``;

            lines.push(`${medal} ${name} — **${row.total}** davet (\`${row.regular}\` gerçek, \`${row.leave}\` ayrılan, \`${row.fake}\` sahte)`);
        }

        const embed = new EmbedBuilder()
            .setColor(0xF1C40F)
            .setTitle(`🏆 ${message.guild.name} — Davet Liderlik Sıralaması`)
            .setDescription(lines.join('\n'))
            .setFooter({ text: `${message.guild.name} • Top 10 Davetçi`, iconURL: message.guild.iconURL() })
            .setTimestamp();

        return message.reply({ embeds: [embed] });
    },

    // Kanal Ayarlama
    async setChannel(message: any, args: any) {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`);
        }

        const channel = message.mentions.channels.first() || message.guild.channels.cache.get(args[0]);

        if (!channel) {
            return message.reply(`${EMOJIS.ERROR} Lütfen bir log kanalı etiketleyin! Örnek: \`.davet-kanal #davet-log\``);
        }

        db.setInviteChannel(message.guild.id, channel.id);

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('✅ Davet Log Kanalı Ayarlandı')
            .setDescription(`Davet giriş/çıkış bildirimleri artık ${channel} kanalına gönderilecek.`)
            .setTimestamp();

        return message.reply({ embeds: [embed] });
    },

    // İstatistik Sıfırlama
    async resetInvites(message: any, args: any) {
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu sadece **Yöneticiler** kullanabilir.`);
        }

        const target = message.mentions.users.first() || (args[0] ? await message.client.users.fetch(args[0]).catch(() => null) : null);

        if (target) {
            db.resetInvites(message.guild.id, target.id);
            return message.reply(`${EMOJIS.SUCCESS} **${target.username}** kullanıcısının tüm davet verileri sıfırlandı.`);
        } else if (args[0]?.toLowerCase() === 'hepsi' || args[0]?.toLowerCase() === 'all') {
            db.resetInvites(message.guild.id);
            return message.reply(`${EMOJIS.SUCCESS} Sunucudaki **tüm** davet verileri başarıyla sıfırlandı.`);
        } else {
            return message.reply(`${EMOJIS.ERROR} Kullanım: \`.davet-sıfırla @kullanıcı\` veya \`.davet-sıfırla hepsi\``);
        }
    }
};
