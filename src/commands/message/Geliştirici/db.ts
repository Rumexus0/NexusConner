import {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
} from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import dbHandler = require('../../../handlers/databaseHandler');
import config = require('../../../../config.json');
import path = require('path');
import fs = require('fs');
import Database = require('better-sqlite3');

export = {
    name: 'db',
    description: 'Tüm SQLite veritabanları arasında geçiş yapma, tablo ve optimizasyon yönetimi (Sadece Bot Sahibi)',
    category: 'Geliştirici',
    usage: '.db [bot.db / tickets.db / giveaways.db / hungergames.db / music.db]',
    aliases: ['veritabanı', 'database', 'dbsize'],

    async execute(message: any, args: any) {
        // Yetki Kontrolü: SADECE Bot Sahipleri
        const isOwner = config.bot?.owners?.includes(message.author.id);

        if (!isOwner) {
            const errEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`${EMOJIS.ERROR} **|** Bu komutu sadece **Bot Sahibi** kullanabilir!`);
            return message.reply({ embeds: [errEmbed] });
        }

        const fallbackDataDir = path.join(__dirname, '../../../data');
        const mainDbPath =
            dbHandler.db?.name ||
            (process.env.BOT_DB_PATH && process.env.BOT_DB_PATH.trim()
                ? path.resolve(process.env.BOT_DB_PATH.trim())
                : path.join(fallbackDataDir, 'bot.db'));
        const dataDir = path.dirname(mainDbPath);

        const resolveDbPath = (fileName: string, envOverride?: string) => {
            if (envOverride && envOverride.trim()) {
                return path.resolve(envOverride.trim());
            }
            const primary = path.join(dataDir, fileName);
            if (fs.existsSync(primary)) return primary;
            const fallback = path.join(fallbackDataDir, fileName);
            if (fs.existsSync(fallback)) return fallback;
            return primary;
        };

        // Desteklenen Veritabanı Haritası
        const DB_MAP: Record<string, { key: string; file: string; name: string; filePath: string }> = {
            'bot.db': {
                key: 'bot.db',
                file: path.basename(mainDbPath),
                name: 'bot.db (Ana Bot DB)',
                filePath: mainDbPath,
            },
            'tickets.db': {
                key: 'tickets.db',
                file: 'tickets.db',
                name: 'tickets.db (Ticket DB)',
                filePath: resolveDbPath('tickets.db'),
            },
            'giveaways.db': {
                key: 'giveaways.db',
                file: 'giveaways.db',
                name: 'giveaways.db (Çekiliş DB)',
                filePath: resolveDbPath('giveaways.db'),
            },
            'hungergames.db': {
                key: 'hungergames.db',
                file: 'hungerGames.db',
                name: 'hungerGames.db (Açlık Oyunları DB)',
                filePath: resolveDbPath('hungerGames.db'),
            },
        };

        const musicDbPath = resolveDbPath(
            'bot.db',
            process.env.MUSIC_DB_PATH || path.join(process.cwd(), 'NexusMusic', 'src', 'data', 'bot.db')
        );
        if (musicDbPath !== mainDbPath && fs.existsSync(musicDbPath)) {
            DB_MAP['music.db'] = {
                key: 'music.db',
                file: 'music/bot.db',
                name: 'NexusMusic DB',
                filePath: musicDbPath,
            };
        }

        // Parametreden DB seçimi veya varsayılan bot.db
        let selectedDbKey = 'bot.db';
        if (args[0]) {
            const argLower = args[0].toLowerCase().replace('hungergames', 'hungergames.db');
            if (DB_MAP[argLower]) {
                selectedDbKey = argLower;
            } else if (DB_MAP[`${argLower}.db`]) {
                selectedDbKey = `${argLower}.db`;
            }
        }

        // DB Bağlantısı Getirme
        const withDbConnection = <T>(
            key: string,
            fn: (ctx: { conn: any; info: any; filePath: string; isMain: boolean }) => T
        ): T => {
            const info = DB_MAP[key] || DB_MAP['bot.db'];
            const filePath = info.filePath;

            if (info.key === 'bot.db') {
                return fn({ conn: dbHandler.db, info, filePath, isMain: true });
            }

            let conn: any = null;
            try {
                if (fs.existsSync(filePath)) {
                    conn = new Database(filePath, { readonly: false });
                }
            } catch (e) {
                console.error(`DB bağlantı hatası (${info.file}):`, e);
            }

            try {
                return fn({ conn, info, filePath, isMain: false });
            } finally {
                if (conn) {
                    try {
                        conn.close();
                    } catch {}
                }
            }
        };

        // Dosya boyutu formatlama
        const formatBytes = (bytes: number) => {
            if (!bytes || bytes === 0) return '0 B';
            const k = 1024;
            const sizes = ['B', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
        };

        const getFileSizeInfo = (filePath: string) => {
            try {
                if (!fs.existsSync(filePath)) return { text: 'Mevcut Değil', dbBytes: 0, walBytes: 0 };
                const dbBytes = fs.statSync(filePath).size;
                const walPath = `${filePath}-wal`;
                const walBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;
                const text =
                    walBytes > 0
                        ? `${formatBytes(dbBytes)} (+${formatBytes(walBytes)} WAL)`
                        : formatBytes(dbBytes);
                return { text, dbBytes, walBytes };
            } catch {
                return { text: 'Okunamadı', dbBytes: 0, walBytes: 0 };
            }
        };

        // Tablo Kayıt Sayısı
        const getTableCount = (conn: any, tableName: string) => {
            if (!conn) return 0;
            try {
                const row = conn.prepare(`SELECT COUNT(*) as count FROM "${tableName}"`).get();
                return row ? Number(row.count) : 0;
            } catch {
                return 0;
            }
        };

        // Seçili DB'nin Tüm Tablolarını Alma
        const getTablesList = (conn: any): string[] => {
            if (!conn) return [];
            try {
                const rows = conn
                    .prepare(
                        `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC`
                    )
                    .all();
                return rows.map((r: any) => r.name);
            } catch {
                return [];
            }
        };

        const syncMap: Record<number, string> = { 0: 'OFF', 1: 'NORMAL', 2: 'FULL', 3: 'EXTRA' };

        let currentView: 'overview' | 'tables' | 'vacuum' = 'overview';
        let currentPage = 1;
        const itemsPerPage = 20;

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 1: GENEL BAKIŞ EMBED'İ
        // ═════════════════════════════════════════════════════
        const buildOverviewEmbed = (key: string) => {
            return withDbConnection(key, ({ conn, info, filePath, isMain }) => {
                if (conn && isMain) {
                    try {
                        conn.pragma('wal_checkpoint(PASSIVE)');
                    } catch {}
                }

                const sizeInfo = getFileSizeInfo(filePath);
                const tables = getTablesList(conn);
                const totalTables = tables.length;

                let totalRows = 0;
                if (conn) {
                    for (const t of tables) {
                        totalRows += getTableCount(conn, t);
                    }
                }

                let journalMode = 'Bilinmiyor';
                let syncMode = 'Bilinmiyor';
                let foreignKeys = 'Bilinmiyor';
                if (conn) {
                    try {
                        const modeRow = conn.prepare('PRAGMA journal_mode').get();
                        if (modeRow?.journal_mode) journalMode = String(modeRow.journal_mode).toUpperCase();
                    } catch {}
                    try {
                        const syncRow = conn.prepare('PRAGMA synchronous').get();
                        if (syncRow?.synchronous !== undefined) {
                            syncMode = syncMap[Number(syncRow.synchronous)] ?? String(syncRow.synchronous);
                        }
                    } catch {}
                    try {
                        const fkRow = conn.prepare('PRAGMA foreign_keys').get();
                        if (fkRow?.foreign_keys !== undefined) {
                            foreignKeys = Number(fkRow.foreign_keys) === 1 ? 'AÇIK' : 'KAPALI';
                        }
                    } catch {}
                }

                const allDbSizes = Object.values(DB_MAP)
                    .map((item) => {
                        const isSelected = item.key === key ? '👉 ' : '• ';
                        const sz = getFileSizeInfo(item.filePath).text;
                        return `${isSelected}**${item.file}:** \`${sz}\``;
                    })
                    .join('\n');

                return new EmbedBuilder()
                    .setColor(0x2B2D31)
                    .setTitle(`🗄️ SQLite Veritabanı: ${info.name}`)
                    .setDescription(
                        `Seçili veritabanının **canlı** dosya boyutu, tablo sayısı ve yapılandırma detayları.\n` +
                            `• **Aktif Yol:** \`${filePath}\``
                    )
                    .addFields(
                        {
                            name: `${EMOJIS.getEmoji('BOX')} Tüm Database Dosya Boyutları`,
                            value: allDbSizes,
                            inline: false,
                        },
                        {
                            name: `${EMOJIS.CHART} Seçili DB Metrikleri`,
                            value: [
                                `• **Veritabanı:** \`${info.file}\``,
                                `• **Dosya Boyutu:** \`${sizeInfo.text}\``,
                                `• **Toplam Tablo Sayısı:** \`${totalTables}\``,
                                `• **Toplam Kayıt (Satır):** \`${totalRows.toLocaleString('tr-TR')}\``,
                            ].join('\n'),
                            inline: true,
                        },
                        {
                            name: `${EMOJIS.SETTINGS} DB Ayarları`,
                            value: [
                                `• **Motor:** \`better-sqlite3\``,
                                `• **Journal Mode:** \`${journalMode}\``,
                                `• **Senkronizasyon:** \`${syncMode}\``,
                                `• **Foreign Keys:** \`${foreignKeys}\``,
                            ].join('\n'),
                            inline: true,
                        }
                    )
                    .setFooter({ text: `${message.guild.name} • Aktif DB: ${info.file}` })
                    .setTimestamp();
            });
        };

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 2: SAYFALAMALI TABLO İSTATİSTİKLERİ
        // ═════════════════════════════════════════════════════
        const buildTablesEmbed = (key: string, page: number) => {
            return withDbConnection(key, ({ conn, info }) => {
                const tables = getTablesList(conn);
                const totalPages = Math.ceil(tables.length / itemsPerPage) || 1;
                const validPage = Math.min(Math.max(1, page), totalPages);

                const start = (validPage - 1) * itemsPerPage;
                const pageTables = tables.slice(start, start + itemsPerPage);

                const maxLen = Math.max(...pageTables.map((n) => n.length), 16);
                const tableStats = pageTables.map((name) => {
                    const count = getTableCount(conn, name);
                    return `• ${name.padEnd(maxLen, ' ')} -> ${count.toLocaleString('tr-TR')} satır`;
                });

                return new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle(`📋 ${info.file} Tablo İstatistikleri [${validPage}/${totalPages}]`)
                    .setDescription(
                        `\`${info.file}\` veritabanında toplam **${tables.length}** tablo bulunmaktadır:\n\n\`\`\`text\n${
                            tableStats.join('\n') || 'Tablo bulunamadı'
                        }\n\`\`\``
                    )
                    .setFooter({ text: `Sayfa ${validPage}/${totalPages} • Toplam ${tables.length} Tablo (${info.file})` })
                    .setTimestamp();
            });
        };

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 3: VACUUM OPTİMİZASYONU
        // ═════════════════════════════════════════════════════
        const runVacuum = (key: string) => {
            return withDbConnection(key, ({ conn, info, filePath }) => {
                const beforeSize = getFileSizeInfo(filePath).text;

                if (conn) {
                    try {
                        conn.pragma('wal_checkpoint(TRUNCATE)');
                        conn.prepare('VACUUM').run();
                        conn.prepare('ANALYZE').run();
                    } catch (e) {
                        console.error(`Vacuum Error (${info.file}):`, e);
                    }
                }

                const afterSize = getFileSizeInfo(filePath).text;

                return new EmbedBuilder()
                    .setColor(0x57F287)
                    .setTitle(`🧹 ${info.file} Optimizasyonu Tamamlandı (VACUUM)`)
                    .setDescription(`\`${info.file}\` veritabanı optimize edildi ve boş disk alanları geri kazandırıldı.`)
                    .addFields(
                        { name: 'Önceki Boyut', value: `\`${beforeSize}\``, inline: true },
                        { name: 'Yeni Boyut', value: `\`${afterSize}\``, inline: true },
                        { name: 'Durum', value: `${EMOJIS.SUCCESS} Başarılı`, inline: true }
                    )
                    .setTimestamp();
            });
        };

        // ═════════════════════════════════════════════════════
        // AKSİYON BİLEŞENLERİ (DROPDOWN + BUTONLAR)
        // ═════════════════════════════════════════════════════
        const getComponents = (key: string, page: number, view: string) => {
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('db_change_selected')
                .setPlaceholder('🗄️ Veritabanı Seçin...')
                .addOptions(
                    Object.values(DB_MAP).map((item) => ({
                        label: item.name,
                        value: item.key,
                        description: `${item.file} veritabanına geçiş yap`,
                        default: item.key === key,
                        emoji:
                            item.key === 'bot.db'
                                ? `${EMOJIS.BOT}`
                                : item.key === 'tickets.db'
                                    ? `${EMOJIS.TICKET}`
                                    : item.key === 'giveaways.db'
                                        ? `${EMOJIS.PARTY}`
                                        : item.key === 'music.db'
                                            ? '🎵'
                                            : '🏹',
                    }))
                );

            const rowSelect = new ActionRowBuilder<any>().addComponents(selectMenu);

            const rowAction = new ActionRowBuilder<any>().addComponents(
                new ButtonBuilder()
                    .setCustomId('db_show_tables')
                    .setLabel('📋 Tablolar')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('db_refresh')
                    .setLabel('🔄 Yenile')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('db_run_vacuum')
                    .setLabel('🧹 DB Vakum')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('db_show_overview')
                    .setLabel('🏠 Özet')
                    .setStyle(ButtonStyle.Secondary)
            );

            if (view === 'tables') {
                const totalPages = withDbConnection(key, ({ conn }) => {
                    const tables = getTablesList(conn);
                    return Math.ceil(tables.length / itemsPerPage) || 1;
                });

                const rowNav = new ActionRowBuilder<any>().addComponents(
                    new ButtonBuilder()
                        .setCustomId('db_prev_page')
                        .setLabel('Önceki')
                        .setEmoji('⬅️')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(page <= 1),
                    new ButtonBuilder()
                        .setCustomId('db_next_page')
                        .setLabel('Sonraki')
                        .setEmoji('➡️')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(page >= totalPages)
                );
                return [rowSelect, rowAction, rowNav];
            }

            return [rowSelect, rowAction];
        };

        // Mesaj Gönderimi
        const replyMsg = await message.reply({
            embeds: [buildOverviewEmbed(selectedDbKey)],
            components: getComponents(selectedDbKey, currentPage, currentView),
        });

        // Etkileşim Collector
        const collector = replyMsg.createMessageComponentCollector({
            time: 300_000, // 5 dakika
        });

        collector.on('collect', async (i: any) => {
            if (i.user.id !== message.author.id) {
                return i.reply({
                    content: `${EMOJIS.ERROR} Bu menüyü sadece komutu çalıştıran bot sahibi kullanabilir.`,
                    flags: 64,
                });
            }

            if (i.isStringSelectMenu()) {
                if (i.customId === 'db_change_selected') {
                    selectedDbKey = i.values[0];
                    currentPage = 1;
                    currentView = 'overview';
                    await i.update({
                        embeds: [buildOverviewEmbed(selectedDbKey)],
                        components: getComponents(selectedDbKey, currentPage, currentView),
                    });
                }
                return;
            }

            if (i.isButton()) {
                switch (i.customId) {
                    case 'db_show_tables':
                        currentView = 'tables';
                        currentPage = 1;
                        await i.update({
                            embeds: [buildTablesEmbed(selectedDbKey, currentPage)],
                            components: getComponents(selectedDbKey, currentPage, currentView),
                        });
                        break;

                    case 'db_refresh':
                        if (currentView === 'tables') {
                            await i.update({
                                embeds: [buildTablesEmbed(selectedDbKey, currentPage)],
                                components: getComponents(selectedDbKey, currentPage, currentView),
                            });
                        } else {
                            currentView = 'overview';
                            await i.update({
                                embeds: [buildOverviewEmbed(selectedDbKey)],
                                components: getComponents(selectedDbKey, currentPage, currentView),
                            });
                        }
                        break;

                    case 'db_show_overview':
                        currentView = 'overview';
                        await i.update({
                            embeds: [buildOverviewEmbed(selectedDbKey)],
                            components: getComponents(selectedDbKey, currentPage, currentView),
                        });
                        break;

                    case 'db_run_vacuum':
                        currentView = 'vacuum';
                        await i.update({
                            embeds: [runVacuum(selectedDbKey)],
                            components: getComponents(selectedDbKey, currentPage, currentView),
                        });
                        break;

                    case 'db_prev_page':
                        if (currentPage > 1) currentPage--;
                        await i.update({
                            embeds: [buildTablesEmbed(selectedDbKey, currentPage)],
                            components: getComponents(selectedDbKey, currentPage, currentView),
                        });
                        break;

                    case 'db_next_page': {
                        const maxPages = withDbConnection(selectedDbKey, ({ conn }) => {
                            const tables = getTablesList(conn);
                            return Math.ceil(tables.length / itemsPerPage) || 1;
                        });
                        if (currentPage < maxPages) currentPage++;
                        await i.update({
                            embeds: [buildTablesEmbed(selectedDbKey, currentPage)],
                            components: getComponents(selectedDbKey, currentPage, currentView),
                        });
                        break;
                    }
                }
            }
        });

        collector.on('end', () => {
            replyMsg.edit({ components: [] }).catch(() => {});
        });
    },
};
