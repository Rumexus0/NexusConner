import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');
import config = require('../../../../config.json');
import { SYSTEMS } from '../../../utils/systemDefinitions';

export = {
    name: 'bakım',
    description: 'Botu, dashboardı veya belirli sistemleri bakım moduna alır ya da çıkartır (Sadece Geliştiriciler).',
    category: 'Geliştirici',
    usage: '.bakım aç [sebep] | .bakım kapat | .bakım sistem <sistem_key> aç/kapat [sebep] | .bakım liste',
    aliases: ['bakim', 'maintenance'],

    async execute(message: any, args: any) {
        // Sadece sahipler kullanabilir
        if (!config.bot.owners.includes(message.author.id)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu sadece bot geliştiricileri kullanabilir.`);
        }

        const option = args[0]?.toLowerCase();

        // ═══ GLOBAL BAKIM AÇ ═══
        if (option === 'aç') {
            const reason = args.slice(1).join(' ') || 'Sistemlerde bakım çalışması yapılmaktadır.';
            
            db.db.prepare(`
                INSERT OR REPLACE INTO maintenance_mode (id, enabled, reason, allowed_users)
                VALUES (1, 1, ?, ?)
            `).run(reason, JSON.stringify(config.bot.owners));

            const embed = new EmbedBuilder()
                .setTitle('🛠️ Global Bakım Modu Aktif')
                .setDescription('Bot ve Dashboard başarıyla global bakım moduna alındı.')
                .addFields({ name: 'Sebep', value: reason })
                .setColor('#FF0000')
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        } 
        // ═══ GLOBAL BAKIM KAPAT ═══
        else if (option === 'kapat') {
            db.db.prepare(`
                UPDATE maintenance_mode SET enabled = 0 WHERE id = 1
            `).run();

            const embed = new EmbedBuilder()
                .setTitle('✅ Global Bakım Modu Devre Dışı')
                .setDescription('Bot ve Dashboard bakım modundan çıkarıldı. Tüm sistemler normale döndü.')
                .setColor('#00FF00')
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }
        // ═══ SİSTEM BAZLI BAKIM ═══
        else if (option === 'sistem') {
            const sysKey = args[1]?.toLowerCase();
            const action = args[2]?.toLowerCase();

            if (!sysKey || !SYSTEMS[sysKey]) {
                const availableList = Object.entries(SYSTEMS)
                    .map(([k, s]) => `\`${k}\` (${s.name})`)
                    .join('\n');

                const embed = new EmbedBuilder()
                    .setTitle('❌ Geçersiz Sistem Key')
                    .setDescription(`Lütfen geçerli bir sistem girin:\n\n${availableList}`)
                    .setColor('#FF0000');
                return message.reply({ embeds: [embed] });
            }

            const sysInfo = SYSTEMS[sysKey];

            if (action === 'aç') {
                const reason = args.slice(3).join(' ') || 'Bu sistemde bakım çalışması yapılmaktadır.';
                db.setSystemMaintenance(sysKey, true, reason);

                const embed = new EmbedBuilder()
                    .setTitle(`🛠️ ${sysInfo.icon} ${sysInfo.name} Bakıma Alındı`)
                    .setDescription(`**${sysInfo.name}** başarıyla bakım moduna alındı. Kullanıcılar bu sistemi kullanamayacak.`)
                    .addFields({ name: 'Sebep', value: reason })
                    .setColor('#FF9900')
                    .setTimestamp();

                return message.reply({ embeds: [embed] });
            } 
            else if (action === 'kapat') {
                db.setSystemMaintenance(sysKey, false);

                const embed = new EmbedBuilder()
                    .setTitle(`✅ ${sysInfo.icon} ${sysInfo.name} Bakımdan Çıkarıldı`)
                    .setDescription(`**${sysInfo.name}** tekrar aktif edildi.`)
                    .setColor('#00FF00')
                    .setTimestamp();

                return message.reply({ embeds: [embed] });
            } 
            else {
                return message.reply(`${EMOJIS.ERROR} Kullanım: \`.bakım sistem ${sysKey} aç [sebep]\` veya \`.bakım sistem ${sysKey} kapat\``);
            }
        }
        // ═══ LİSTELE ═══
        else if (option === 'liste' || option === 'list') {
            const globalMaint = db.db.prepare('SELECT * FROM maintenance_mode WHERE id = 1 AND enabled = 1').get();
            const systemMaints = db.getAllSystemMaintenances().filter((s: any) => s.enabled);

            const embed = new EmbedBuilder()
                .setTitle('🛠️ Bakım Modu Durumu')
                .setColor(globalMaint ? '#FF0000' : (systemMaints.length > 0 ? '#FF9900' : '#00FF00'))
                .setTimestamp();

            if (globalMaint) {
                embed.addFields({
                    name: '🚨 Global Bakım',
                    value: `**Durum:** AKTİF\n**Sebep:** ${globalMaint.reason}`
                });
            } else {
                embed.addFields({ name: `${EMOJIS.GLOBE} Global Bakım`, value: 'KAPALI (Sistemler Açık)' });
            }

            if (systemMaints.length > 0) {
                const sysListText = systemMaints.map((s: any) => {
                    const info = SYSTEMS[s.system_key];
                    const name = info ? `${info.icon} ${info.name}` : s.system_key;
                    return `• **${name}** (\`${s.system_key}\`): ${s.reason}`;
                }).join('\n');

                embed.addFields({ name: `${EMOJIS.SETTINGS} Bakımdaki Sistemler`, value: sysListText });
            } else {
                embed.addFields({ name: `${EMOJIS.SETTINGS} Sistem Bazlı Bakım`, value: 'Hiçbir sistem bakımda değil.' });
            }

            return message.reply({ embeds: [embed] });
        }
        else {
            const availableList = Object.keys(SYSTEMS).map(k => `\`${k}\``).join(', ');
            return message.reply([
                `${EMOJIS.ERROR} **Hatalı Kullanım!** Geçerli komutlar:`,
                '• `.bakım aç [sebep]` — Global bakımı açar',
                '• `.bakım kapat` — Global bakımı kapatır',
                '• `.bakım sistem <sistem_key> aç [sebep]` — Belirli bir sistemi bakıma alır',
                '• `.bakım sistem <sistem_key> kapat` — Belirli bir sistemin bakımını kapatır',
                '• `.bakım liste` — Bakım durumunu görüntüler',
                `\n**Mevcut Sistem Key'leri:** ${availableList}`
            ].join('\n'));
        }
    }
};
