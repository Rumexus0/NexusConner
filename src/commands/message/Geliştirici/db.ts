import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ComponentType, PermissionFlagsBits } from 'discord.js';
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
    usage: '.db [bot.db / tickets.db / giveaways.db / hungergames.db]',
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

        const dataDir = path.join(__dirname, '../../../data');

        // Desteklenen Veritabanı Haritası
        const DB_MAP: Record<string, any> = {
            'bot.db': { key: 'bot.db', file: 'bot.db', name: 'bot.db (Ana Bot DB)' },
            'tickets.db': { key: 'tickets.db', file: 'tickets.db', name: 'tickets.db (Ticket DB)' },
            'giveaways.db': { key: 'giveaways.db', file: 'giveaways.db', name: 'giveaways.db (Çekiliş DB)' },
            'hungergames.db': { key: 'hungergames.db', file: 'hungerGames.db', name: 'hungerGames.db (Açlık Oyunları DB)' }
        };

        // Parametreden DB seçimi veya varsayılan bot.db
        let selectedDbKey = 'bot.db';
        if (args[0]) {
            const argLower = args[0].toLowerCase().replace('hungergames', 'hungergames.db');
            if (DB_MAP[argLower]) {
                selectedDbKey = argLower;
            } else if (DB_MAP[argLower + '.db']) {
                selectedDbKey = argLower + '.db';
            }
        }

        // DB Bağlantısı Getirme
        const getDbConnection = (key: any) => {
            const dbInfo = DB_MAP[key] || DB_MAP['bot.db'];
            const filePath = path.join(dataDir, dbInfo.file);

            if (dbInfo.key === 'bot.db') {
                return { conn: dbHandler.db, info: dbInfo, filePath, isMain: true };
            }

            try {
                if (fs.existsSync(filePath)) {
                    const conn = new Database(filePath, { readonly: false });
                    return { conn, info: dbInfo, filePath, isMain: false };
                }
            } catch (e) {
                console.error(`DB bağlantı hatası (${dbInfo.file}):`, e);
            }
            return { conn: null, info: dbInfo, filePath, isMain: false };
        };

        // Dosya boyutu formatlama
        const formatBytes = (bytes: any) => {
            if (!bytes || bytes === 0) return '0 B';
            const k = 1024;
            const sizes = ['B', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
        };

        const getFileSize = (filePath: any) => {
            try {
                if (fs.existsSync(filePath)) {
                    return formatBytes(fs.statSync(filePath).size);
                }
            } catch (e) {}
            return 'Mevcut Değil';
        };

        // Tablo Kayıt Sayısı
        const getTableCount = (conn: any, tableName: any) => {
            if (!conn) return 0;
            try {
                const row = conn.prepare(`SELECT COUNT(*) as count FROM "${tableName}"`).get();
                return row ? row.count : 0;
            } catch (e) {
                return 0;
            }
        };

        // Seçili DB'nin Tüm Tablolarını Alma
        const getTablesList = (conn: any) => {
            if (!conn) return [];
            try {
                const rows = conn.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC`).all();
                return rows.map((r: any) => r.name);
            } catch (e) {
                return [];
            }
        };

        let currentView = 'overview'; // 'overview' | 'tables' | 'vacuum'
        let currentPage = 1;
        const itemsPerPage = 20;

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 1: GENEL BAKIŞ EMBED'İ
        // ═════════════════════════════════════════════════════
        const buildOverviewEmbed = (key: any) => {
            const { conn, info, filePath, isMain } = getDbConnection(key);
            const sizeStr = getFileSize(filePath);
            const tables = getTablesList(conn);
            const totalTables = tables.length;

            let totalRows = 0;
            if (conn) {
                tables.forEach((t: any) => { totalRows += getTableCount(conn, t); });
            }

            let journalMode = 'WAL';
            if (conn) {
                try {
                    const modeRow = conn.prepare('PRAGMA journal_mode').get();
                    if (modeRow) journalMode = modeRow.journal_mode.toUpperCase();
                } catch (e) {}
            }

            // Kapanış işlemi (eğer ana DB değilse geçici bağlantıyı kapat)
            if (conn && !isMain) { try { conn.close(); } catch(e){} }

            // Tüm DB Boyutları Özet Listesi
            const allDbSizes = Object.values(DB_MAP).map(item => {
                const isSelected = item.key === key ? '👉 ' : '• ';
                const size = getFileSize(path.join(dataDir, item.file));
                return `${isSelected}**${item.file}:** \`${size}\``;
            }).join('\n');

            return new EmbedBuilder()
                .setColor(0x2B2D31)
                .setTitle(`🗄️ SQLite Veritabanı: ${info.name}`)
                .setDescription(`Seçili veritabanının dosya boyutu, tablo sayısı ve genel konfigürasyon detayları.`)
                .addFields(
                    {
                        name: '<:nc_box:1586817887836831806> Tüm Database Dosya Boyutları',
                        value: allDbSizes,
                        inline: false
                    },
                    {
                        name: `${EMOJIS.CHART} Seçili DB Metrikleri`,
                        value: [
                            `• **Veritabanı:** \`${info.file}\``,
                            `• **Dosya Boyutu:** \`${sizeStr}\``,
                            `• **Toplam Tablo Sayısı:** \`${totalTables}\``,
                            `• **Toplam Kayıt (Satır):** \`${totalRows.toLocaleString('tr-TR')}\``
                        ].join('\n'),
                        inline: true
                    },
                    {
                        name: `${EMOJIS.SETTINGS} DB Ayarları`,
                        value: [
                            `• **Motor:** \`better-sqlite3\``,
                            `• **Journal Mode:** \`${journalMode}\``,
                            `• **Senkronizasyon:** \`NORMAL\``,
                            `• **Foreign Keys:** \`AÇIK\``
                        ].join('\n'),
                        inline: true
                    }
                )
                .setFooter({ text: `${message.guild.name} • Aktif DB: ${info.file}` })
                .setTimestamp();
        };

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 2: SAYFALAMALI TABLO İSTATİSTİKLERİ
        // ═════════════════════════════════════════════════════
        const buildTablesEmbed = (key: any, page: any) => {
            const { conn, info, isMain } = getDbConnection(key);
            const tables = getTablesList(conn);
            const totalPages = Math.ceil(tables.length / itemsPerPage) || 1;
            const validPage = Math.min(Math.max(1, page), totalPages);

            const start = (validPage - 1) * itemsPerPage;
            const pageTables = tables.slice(start, start + itemsPerPage);

            const tableStats = pageTables.map((name: any) => {
                const count = getTableCount(conn, name);
                return `• \`${name.padEnd(24, ' ')}\` ➔ **${count.toLocaleString('tr-TR')}** satır`;
            });

            if (conn && !isMain) { try { conn.close(); } catch(e){} }

            return new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle(`📋 ${info.file} Tablo İstatistikleri [${validPage}/${totalPages}]`)
                .setDescription(`\`${info.file}\` veritabanında toplam **${tables.length}** tablo bulunmaktadır:\n\n\`\`\`text\n${tableStats.join('\n') || 'Tablo bulunamadı'}\n\`\`\``)
                .setFooter({ text: `Sayfa ${validPage}/${totalPages} • Toplam ${tables.length} Tablo (${info.file})` })
                .setTimestamp();
        };

        // ═════════════════════════════════════════════════════
        // GÖRÜNÜM 3: VACUUM OPTİMİZASYONU
        // ═════════════════════════════════════════════════════
        const runVacuum = (key: any) => {
            const { conn, info, filePath, isMain } = getDbConnection(key);
            const beforeSize = getFileSize(filePath);

            if (conn) {
                try {
                    conn.prepare('VACUUM').run();
                    conn.prepare('ANALYZE').run();
                } catch (e) {
                    console.error(`Vacuum Error (${info.file}):`, e);
                }
                if (!isMain) { try { conn.close(); } catch(e){} }
            }

            const afterSize = getFileSize(filePath);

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
        };

        // ═════════════════════════════════════════════════════
        // AKSIYON BİLEŞENLERİ (DROPDOWN + BUTONLAR)
        // ═════════════════════════════════════════════════════
        const getComponents = (key: any, page: any, view: any) => {
            // DB Seçim Dropdown
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('db_change_selected')
                .setPlaceholder('🗄️ Veritabanı Seçin...')
                .addOptions(
                    Object.values(DB_MAP).map(item => ({
                        label: item.name,
                        value: item.key,
                        description: `${item.file} veritabanına geçiş yap`,
                        default: item.key === key,
                        emoji: item.key === 'bot.db' ? `${EMOJIS.BOT}` : (item.key === 'tickets.db' ? `${EMOJIS.TICKET}` : (item.key === 'giveaways.db' ? `${EMOJIS.PARTY}` : '🏹'))
                    }))
                );

            const rowSelect = new ActionRowBuilder<any>().addComponents(selectMenu);

            const rowAction = new ActionRowBuilder<any>().addComponents(
                new ButtonBuilder()
                    .setCustomId('db_show_tables')
                    .setLabel('📋 Tablolar')
                    .setStyle(ButtonStyle.Primary),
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
                const { conn } = getDbConnection(key);
                const tables = getTablesList(conn);
                const totalPages = Math.ceil(tables.length / itemsPerPage) || 1;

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
            components: getComponents(selectedDbKey, currentPage, currentView)
        });

        // Etkileşim Collector
        const collector = replyMsg.createMessageComponentCollector({
            time: 300_000 // 5 dakika
        });

        collector.on('collect', async (i: any) => {
            if (i.user.id !== message.author.id) {
                return i.reply({ content: `${EMOJIS.ERROR} Bu menüyü sadece komutu çalıştıran bot sahibi kullanabilir.`, flags: 64 });
            }

            if (i.isStringSelectMenu()) {
                if (i.customId === 'db_change_selected') {
                    selectedDbKey = i.values[0];
                    currentPage = 1;
                    currentView = 'overview';
                    await i.update({
                        embeds: [buildOverviewEmbed(selectedDbKey)],
                        components: getComponents(selectedDbKey, currentPage, currentView)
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
                            components: getComponents(selectedDbKey, currentPage, currentView)
                        });
                        break;

                    case 'db_show_overview':
                        currentView = 'overview';
                        await i.update({
                            embeds: [buildOverviewEmbed(selectedDbKey)],
                            components: getComponents(selectedDbKey, currentPage, currentView)
                        });
                        break;

                    case 'db_run_vacuum':
                        currentView = 'vacuum';
                        await i.update({
                            embeds: [runVacuum(selectedDbKey)],
                            components: getComponents(selectedDbKey, currentPage, currentView)
                        });
                        break;

                    case 'db_prev_page':
                        if (currentPage > 1) currentPage--;
                        await i.update({
                            embeds: [buildTablesEmbed(selectedDbKey, currentPage)],
                            components: getComponents(selectedDbKey, currentPage, currentView)
                        });
                        break;

                    case 'db_next_page':
                        const { conn } = getDbConnection(selectedDbKey);
                        const tables = getTablesList(conn);
                        const maxPages = Math.ceil(tables.length / itemsPerPage) || 1;
                        if (currentPage < maxPages) currentPage++;
                        await i.update({
                            embeds: [buildTablesEmbed(selectedDbKey, currentPage)],
                            components: getComponents(selectedDbKey, currentPage, currentView)
                        });
                        break;
                }
            }
        });

        collector.on('end', () => {
            replyMsg.edit({ components: [] }).catch(() => {});
        });
    }
};
