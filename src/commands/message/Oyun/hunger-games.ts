import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import hgDb = require('../../../handlers/hungerGamesHandler');

export = [
    {
        name: 'hunger-games',
        aliases: ['hg', 'açlık-oyunları'],
        description: 'Açlık Oyunları başlatır (Yönetici)',
        category: 'Oyun',
        async execute(message: any, args: any) {
            // Sadece .hg yazılmasını sağla
            if (args && args.length > 0) return;

            // Yetki kontrolü: Sadece yöneticiler
            if (!message.member.permissions.has('Administrator') && !message.client.config?.bot?.owners?.includes(message.author.id)) {
                return message.reply(`${EMOJIS.ERROR} Bu komutu sadece **yöneticiler** kullanabilir!`);
            }
            if (!message.client.hungerGamesManager) {
                return message.reply(`${EMOJIS.ERROR} Hunger Games sistemi henüz hazır değil.`);
            }
            const result = await message.client.hungerGamesManager.startJoinPhase(message.channel, message.author.id);
            if (result.error) return message.reply(`${EMOJIS.ERROR} ${result.error}`);
        }
    },
    {
        name: 'hg-stats',
        aliases: ['hg-istatistik', 'açlık-istatistik'],
        description: 'Açlık Oyunları istatistiklerini gösterir',
        category: 'Oyun',
        async execute(message: any, args: any) {
            let targetUser = message.author;
            if (message.mentions.users.size > 0) targetUser = message.mentions.users.first();
            else if (args[0]) { try { targetUser = await message.client.users.fetch(args[0].replace(/[<@!>]/g, '')); } catch (e) {} }

            const stats = hgDb.getStats(targetUser.id, message.guild.id);
            const getEmoji = (name: any, fb: any) => { const e = message.client.emojis.cache.find((x: any) => x.name === name); return e ? `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>` : fb; };
            const coin = '<:nexuscoin:1523468238217019432>';

            if (!stats || stats.games_played === 0) return message.reply(`${EMOJIS.getEmoji('CHART')} **${targetUser.username}** henüz Açlık Oyunlarına katılmamış.`);

            const wr = ((stats.wins / stats.games_played) * 100).toFixed(1);
            const kd = stats.deaths > 0 ? (stats.kills / stats.deaths).toFixed(2) : stats.kills.toString();

            message.channel.send({ embeds: [new EmbedBuilder()
                .setColor('#FF4500').setTitle(`🏹 ${targetUser.username} — HG İstatistikleri`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: `${EMOJIS.GAME} Oyun`, value: `${stats.games_played}`, inline: true },
                    { name: `${EMOJIS.TROPHY} Galibiyet`, value: `${stats.wins}`, inline: true },
                    { name: `${EMOJIS.TREND} Win Rate`, value: `%${wr}`, inline: true },
                    { name: `${EMOJIS.getEmoji('SWORDS')} Kill`, value: `${stats.kills}`, inline: true },
                    { name: `${EMOJIS.getEmoji('SKULL')} Ölüm`, value: `${stats.deaths}`, inline: true },
                    { name: `${EMOJIS.CHART} K/D`, value: `${kd}`, inline: true },
                    { name: `${EMOJIS.COIN} Kazanç`, value: `${stats.total_earnings.toLocaleString()} ${coin}`, inline: true },
                    { name: `${EMOJIS.FIRE} Seri`, value: `${stats.current_win_streak} (Maks: ${stats.max_win_streak})`, inline: true },
                    { name: `${EMOJIS.TROPHY} En İyi`, value: `#${stats.best_placement || '-'}`, inline: true }
                ).setTimestamp()] });
        }
    },
    {
        name: 'hg-top',
        aliases: ['hg-sıralama', 'hg-leaderboard'],
        description: 'Açlık Oyunları sıralamasını gösterir',
        category: 'Oyun',
        async execute(message: any, args: any) {
            const sortMap: Record<string, string> = { win: 'wins', wins: 'wins', kazanma: 'wins', kill: 'kills', kills: 'kills', oyun: 'games_played', games: 'games_played', kazanç: 'total_earnings', earnings: 'total_earnings' };
            const sort = sortMap[args[0]?.toLowerCase()] || 'wins';
            const titles: Record<string, string> = { wins: `${EMOJIS.getEmoji('TROPHY')} Kazanma`, kills: `${EMOJIS.getEmoji('SWORDS')} Kill`, games_played: `${EMOJIS.getEmoji('GAME')} Oyun`, total_earnings: `${EMOJIS.getEmoji('COIN')} Kazanç` };
            const leaders = hgDb.getLeaderboard(message.guild.id, sort, 10);
            if (!leaders.length) return message.reply(`${EMOJIS.CHART} Henüz istatistik yok.`);

            const medals = [`${EMOJIS.getEmoji('MEDAL_GOLD')}`, `${EMOJIS.getEmoji('MEDAL_SILVER')}`, `${EMOJIS.getEmoji('MEDAL_BRONZE')}`];
            const list = leaders.map((l: any, i: any) => `${medals[i] || `**${i + 1}.**`} <@${l.user_id}> — **${l[sort]}**`).join('\n');
            message.channel.send({ embeds: [new EmbedBuilder().setColor('#FF4500').setTitle(`🏹 HG Sıralaması — ${titles[sort]}`).setDescription(list).setTimestamp()] });
        }
    },
    {
        name: 'hg-iptal',
        aliases: ['hg-cancel'],
        description: 'Aktif Açlık Oyununu iptal eder',
        category: 'Oyun',
        async execute(message: any) {
            if (!message.member.permissions.has('Administrator') && !message.client.config?.bot?.owners?.includes(message.author.id)) {
                return message.reply(`${EMOJIS.ERROR} Sadece yöneticiler iptal edebilir.`);
            }
            const game = hgDb.getActiveGame(message.channel.id);
            if (!game) return message.reply(`${EMOJIS.ERROR} Aktif oyun yok.`);
            if (message.client.hungerGamesManager) await message.client.hungerGamesManager.cancelActiveGame(game.id);
            message.channel.send({ embeds: [new EmbedBuilder().setColor('#FF0000').setTitle('🏹 AÇLIK OYUNLARI — İPTAL').setDescription(`**${message.author.username}** tarafından iptal edildi.`)] });
        }
    }
];
