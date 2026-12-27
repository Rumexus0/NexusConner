import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'level-ayar',
    description: 'Level sistemi ayarlarını yapılandırır',
    category: 'Yetkili',

    async execute(message: any, args: any): Promise<any> {
        // Yetki kontrolü - Sadece sunucu yöneticileri kullanabilir
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Yönetici** yetkisine sahip olmalısın.`);
        }

        const subCommand = args[0]?.toLowerCase();

        // Yardım mesajı
        if (!subCommand) {
            const settings = db.getLevelSettings(message.guild.id);
            const levelRoles = db.getLevelRoles(message.guild.id);

            const roleList = Object.entries(levelRoles)
                .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
                .map(([level, roleId]) => `Level **${level}** → <@&${roleId}>`)
                .join('\n') || '*Henüz rol ayarlanmamış*';

            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle('⚙️ Level Sistemi Ayarları')
                .setDescription([
                    `**Durum:** ${settings?.enabled ? `${EMOJIS.SUCCESS} Aktif` : `${EMOJIS.ERROR} Pasif`}`,
                    `**Duyuru Kanalı:** ${settings?.announce_channel_id ? `<#${settings.announce_channel_id}>` : '*Ayarlanmamış*'}`,
                    '',
                    '**Level Rolleri:**',
                    roleList,
                    '',
                    '**Kullanım:**',
                    `\`${message.prefix || '.'}level-ayar kanal #kanal\` — Duyuru kanalını ayarla`,
                    `\`${message.prefix || '.'}level-ayar rol <level> @rol\` — Level rolü ayarla`,
                    `\`${message.prefix || '.'}level-ayar rol-sil <level>\` — Level rolünü kaldır`,
                    `\`${message.prefix || '.'}level-ayar liste\` — Mevcut ayarları göster`
                ].join('\n'))
                .setFooter({ text: 'Level Sistemi Yapılandırması' })
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }

        // --- KANAL AYARI ---
        if (subCommand === 'kanal') {
            const channel = message.mentions.channels.first();
            if (!channel) {
                return message.reply(`${EMOJIS.ERROR} Lütfen bir kanal etiketle. Kullanım: \`.level-ayar kanal #kanal\``);
            }

            db.setLevelSettings(message.guild.id, channel.id);

            const embed = new EmbedBuilder()
                .setColor(0x43B581)
                .setTitle('✅ Level Duyuru Kanalı Ayarlandı')
                .setDescription(`Level atlama duyuruları artık <#${channel.id}> kanalına gönderilecek.`)
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }

        // --- ROL AYARI ---
        if (subCommand === 'rol') {
            const level = parseInt(args[1]);
            const role = message.mentions.roles.first();

            const validLevels = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

            if (!level || !validLevels.includes(level)) {
                return message.reply(`${EMOJIS.ERROR} Geçerli bir milestone level'ı gir: \`${validLevels.join(', ')}\``);
            }

            if (!role) {
                return message.reply(`${EMOJIS.ERROR} Lütfen bir rol etiketle. Kullanım: \`.level-ayar rol 10 @rol\``);
            }

            const levelRoles = db.getLevelRoles(message.guild.id);
            levelRoles[level.toString()] = role.id;
            db.setLevelRoles(message.guild.id, levelRoles);

            // Ayarlar oluşturulmamışsa oluştur
            if (!db.getLevelSettings(message.guild.id)) {
                db.setLevelSettings(message.guild.id, null);
            }

            const embed = new EmbedBuilder()
                .setColor(0x43B581)
                .setTitle('✅ Level Rolü Ayarlandı')
                .setDescription(`**Level ${level}**'e ulaşanlar artık <@&${role.id}> rolünü alacak.`)
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }

        // --- ROL SİLME ---
        if (subCommand === 'rol-sil') {
            const level = parseInt(args[1]);
            const validLevels = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

            if (!level || !validLevels.includes(level)) {
                return message.reply(`${EMOJIS.ERROR} Geçerli bir milestone level'ı gir: \`${validLevels.join(', ')}\``);
            }

            const levelRoles = db.getLevelRoles(message.guild.id);
            delete levelRoles[level.toString()];
            db.setLevelRoles(message.guild.id, levelRoles);

            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('🗑️ Level Rolü Kaldırıldı')
                .setDescription(`**Level ${level}** için atanan rol kaldırıldı.`)
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }

        // --- LİSTE ---
        if (subCommand === 'liste') {
            // İlk subCommand'a yönlendir (yardım göster)
            args.shift();
            return this.execute(message, []);
        }

        return message.reply(`${EMOJIS.ERROR} Geçersiz alt komut. \`.level-ayar\` yazarak kullanımı görebilirsin.`);
    }
};
