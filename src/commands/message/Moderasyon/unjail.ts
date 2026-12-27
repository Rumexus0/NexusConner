import { EmbedBuilder, PermissionsBitField, ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, ThumbnailBuilder, MessageFlags } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    name: 'unjail',
    aliases: ['serbest', 'cezakaldır'],
    description: 'Kullanıcıyı hapisten çıkarır',
    category: 'moderasyon',
    usage: `.unjail @kullanıcı [sebep]`,
    examples: [
        `.unjail @Kullanıcı`,
        `.unjail @Kullanıcı Cezası bitti`,
        `.unjail 123456789012345678`
    ],
    permissions: ['ManageMessages'],
    
    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Bu komutu kullanmak için **Mesajları Yönet** yetkisine sahip olmalısın!`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            if (args.length < 1) {
                const helpEmbed = new EmbedBuilder()
                    .setColor(0x2B2D31)
                    .setDescription(`
<:jail:1521975973325574214> **Hapisten Çıkarma:**
• .unjail @Kullanıcı [sebep]
• .unjail ID [sebep]

<:info:1521969761037062355> **Örnekler:**
• \`.unjail @Kullanıcı\`
• \`.unjail @Kullanıcı Cezası bitti\`
• \`.unjail 123456789012345678\`
                    `);
                return message.reply({ embeds: [helpEmbed] });
            }
            
            // Kullanıcıyı parse et
            let target = message.mentions.members.first();
            if (!target && args[0]) {
                target = await message.guild.members.fetch(args[0].replace(/[<@!>]/g, '')).catch(() => null);
            }
            
            if (!target) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Geçerli bir kullanıcı ID'si veya etiketi girin!`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Sebep belirle
            const reason = args.slice(1).join(' ') || 'Manuel olarak serbest bırakıldı';
            
            // Yükleniyor mesajı
            const loadingMsg = await message.channel.send(`${EMOJIS.UNLOCK} Kullanıcı hapisten çıkarılıyor...`);
            
            // Kullanıcının aktif jail kaydını bul
            const stmt = db.db.prepare(`
                SELECT * FROM jail 
                WHERE guild_id = ? AND user_id = ? AND active = true
            `);
            const jailData = stmt.get(message.guild.id, target.id);
            
            if (!jailData) {
                await loadingMsg.delete().catch(() => {});
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** ${target} kullanıcısı hapiste değil.`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Jail rolünü kontrol et
            const jailRoleData = db.getJailRole(message.guild.id);
            if (!jailRoleData) {
                await loadingMsg.delete().catch(() => {});
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.ERROR} **|** Jail rolü bulunamadı. Lütfen jail rolünü kontrol edin.`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            const jailRole = message.guild.roles.cache.get(jailRoleData.role_id);
            if (!jailRole || !target.roles.cache.has(jailRole.id)) {
                // Jail rolü yok ama kayıt var, kaydı güncelle
                db.db.prepare(`
                    UPDATE jail SET active = false 
                    WHERE id = ?
                `).run(jailData.id);
                
                await loadingMsg.delete().catch(() => {});
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setDescription(`${EMOJIS.WARN} **|** ${target} kullanıcısı zaten hapiste değil. Jail kaydı güncellendi.`);
                return message.reply({ embeds: [errorEmbed] });
            }
            
            // Jail rolünü kaldır
            await target.roles.remove(jailRole);
            
            // ESKİ ROLLERİ GERİ EKLE
            let restoredRoles = 0;
            if (jailData.old_roles) {
                try {
                    const oldRoles = JSON.parse(jailData.old_roles);
                    const validRoles = oldRoles.filter((roleId: any) => {
                        const role = message.guild.roles.cache.get(roleId);
                        return role && role.id !== message.guild.id && role.id !== jailRole.id;
                    });
                    
                    if (validRoles.length > 0) {
                        await target.roles.add(validRoles);
                        restoredRoles = validRoles.length;
                        console.log(`${target.user.tag} kullanıcısına ${restoredRoles} rol geri verildi.`);
                    }
                } catch (error: any) {
                    console.error('Rol geri yükleme hatası:', error);
                }
            }
            
            // Kaydı pasif yap
            db.db.prepare(`
                UPDATE jail SET active = false 
                WHERE id = ?
            `).run(jailData.id);

            // Hapis süresini hesapla
            const jailDuration = jailData.duration ? formatDuration(jailData.duration) : 'Bilinmiyor';
            const jailStartTime = jailData.start_time ? `<t:${Math.floor(jailData.start_time / 1000)}:R>` : 'Bilinmiyor';

            await loadingMsg.delete().catch(() => {});

            const buildUnjailContainer = (includeBtn = false) => {
                const container = new ContainerBuilder()
                    .setAccentColor(0x22C55E)
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `### ${EMOJIS.UNLOCK} Hapisten Çıkarıldı\n` +
                                    `${EMOJIS.USER} ${target.user} (\`${target.user.username}\`)  •  ${EMOJIS.SHIELD} ${message.author}\n` +
                                    `${EMOJIS.EDIT} **Sebep:** ${reason}\n` +
                                    `${EMOJIS.CLOCK} **Süre:** \`${jailDuration}\`  •  ${EMOJIS.TAG} **Roller:** \`${restoredRoles}\` geri verildi`
                                )
                            )
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.user.displayAvatarURL({ extension: 'png', size: 256 })))
                    )
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`-# ${EMOJIS.ID} ${target.id}  •  Başlangıç: ${jailStartTime}`)
                    );
                if (includeBtn) {
                    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
                    container.addActionRowComponents(
                        new ActionRowBuilder<any>().addComponents(
                            new ButtonBuilder().setCustomId(`copy_id_${target.id}`).setLabel('ID Kopyala').setEmoji(EMOJIS.ID).setStyle(ButtonStyle.Secondary)
                        )
                    );
                }
                return container;
            };

            await message.reply({ components: [buildUnjailContainer(true)], flags: MessageFlags.IsComponentsV2 });

            // Log kanalına gönder
            const logData = db.getJailLogChannel(message.guild.id);
            if (logData) {
                const logChannel = message.guild.channels.cache.get(logData.log_channel_id);
                if (logChannel) {
                    await logChannel.send({ components: [buildUnjailContainer(false)], flags: MessageFlags.IsComponentsV2 });
                }
            }

            // Kullanıcıya DM gönder
            try {
                const dmContainer = new ContainerBuilder()
                    .setAccentColor(0x22C55E)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `### ${EMOJIS.UNLOCK} ${message.guild.name} — Hapisten Çıkarıldınız\n` +
                            `${EMOJIS.SHIELD} **Yetkili:** ${message.author.tag}  •  ${EMOJIS.EDIT} **Sebep:** ${reason}\n` +
                            `-# ${restoredRoles} adet rolünüz geri verildi.`
                        )
                    );
                await target.user.send({ components: [dmContainer], flags: MessageFlags.IsComponentsV2 });
            } catch (err: any) {}
            
        } catch (error: any) {
            console.error('Unjail komutunda hata:', error);
            
            const errorGif = 'https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExZWRqem81MnZ3Nnk3NWk5aHExeHFzYm43cWR4Y2cwb3JheDRsZzdraCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o7TKJY7emYrBpUTkQ/giphy.gif';
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ **Hapisten Çıkarma Başarısız**')
                .setDescription('Kullanıcı hapisten çıkarılamadı')
                .addFields(
                    { name: `${EMOJIS.SETTINGS} Hata`, value: `\`${error.message.substring(0, 100)}\``, inline: false }
                )
                .setImage(errorGif)
                .setTimestamp();
            await message.reply({ embeds: [errorEmbed] });
        }
    }
};

// Süreyi formatlayan yardımcı fonksiyon
function formatDuration(ms: any) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days} gün`;
    if (hours > 0) return `${hours} saat`;
    if (minutes > 0) return `${minutes} dakika`;
    return `${seconds} saniye`;
}
