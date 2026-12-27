import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
import db = require('../../../handlers/databaseHandler');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])
        .setName('tepki-rol')
        .setDescription('Tepki rol sistemini yönetir')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('mesaj')
                .setDescription('Bir mesajı tepki rol mesajı olarak ayarlar')
                .addStringOption(option =>
                    option.setName('mesaj-id')
                        .setDescription('Tepki rol olarak ayarlanacak mesajın ID\'si')
                        .setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('ekle')
                .setDescription('Bir emojiye rol eşleşmesi ekler')
                .addStringOption(option =>
                    option.setName('emoji')
                        .setDescription('Tepki olarak kullanılacak emoji')
                        .setRequired(true))
                .addRoleOption(option =>
                    option.setName('rol')
                        .setDescription('Verilecek rol')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('mesaj-id')
                        .setDescription('Hangi mesaj için (boş bırakılırsa son ayarlanan mesaj kullanılır)')
                        .setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('kaldir')
                .setDescription('Bir emoji-rol eşleşmesini kaldırır')
                .addStringOption(option =>
                    option.setName('emoji')
                        .setDescription('Kaldırılacak emoji')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('mesaj-id')
                        .setDescription('Hangi mesaj için (boş bırakılırsa son ayarlanan mesaj kullanılır)')
                        .setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('liste')
                .setDescription('Tüm tepki rol ayarlarını listeler')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('sil')
                .setDescription('Bir mesajın tepki rol ayarını tamamen siler')
                .addStringOption(option =>
                    option.setName('mesaj-id')
                        .setDescription('Silinecek tepki rol mesajının ID\'si')
                        .setRequired(true))
        ),

    async execute(interaction: any) {
        const subcommand = interaction.options.getSubcommand();

        // Tüm subcommandlar için önce deferReply yap (3 saniye sınırını aşmamak için)
        await interaction.deferReply({ flags: 64 });

        // ═══ MESAJ AYARLAMA ═══
        if (subcommand === 'mesaj') {
            const messageId = interaction.options.getString('mesaj-id');

            try {
                // Mesajı bul
                let targetMessage = null;
                let targetChannel = null;

                // Tüm metin kanallarında mesajı ara
                const textChannels = interaction.guild.channels.cache.filter(
                    (ch: any) => ch.isTextBased() && !ch.isThread()
                );

                for (const [, channel] of textChannels) {
                    try {
                        targetMessage = await channel.messages.fetch(messageId);
                        targetChannel = channel;
                        break;
                    } catch {
                        continue;
                    }
                }

                if (!targetMessage) {
                    return interaction.editReply({
                        content: `${EMOJIS.ERROR} Bu ID'ye sahip bir mesaj bulunamadı. Mesajın bu sunucudaki bir kanalda olduğundan emin olun.`
                    });
                }

                // Zaten kayıtlı mı kontrol et
                const existing = db.getTepkiRolMesaj(interaction.guild.id, messageId);
                if (existing) {
                    return interaction.editReply({
                        content: `${EMOJIS.WARN} Bu mesaj zaten tepki rol mesajı olarak ayarlanmış.`
                    });
                }

                // Veritabanına kaydet
                db.setTepkiRolMesaj(interaction.guild.id, targetChannel.id, messageId);

                const embed = new EmbedBuilder()
                    .setColor(0x43B581)
                    .setTitle('✅ Tepki Rol Mesajı Ayarlandı')
                    .setDescription([
                        `• **Mesaj ID:** \`${messageId}\``,
                        `• **Kanal:** ${targetChannel}`,
                        `• **Mesaj İçeriği:** ${targetMessage.content ? targetMessage.content.substring(0, 100) + (targetMessage.content.length > 100 ? '...' : '') : '*(embed/medya)*'}`,
                        '',
                        '> Şimdi `/tepki-rol ekle` komutuyla emoji-rol eşleşmeleri ekleyebilirsiniz.'
                    ].join('\n'))
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error: any) {
                console.error('Tepki rol mesaj ayarlama hatası:', error);
                await interaction.editReply({
                    content: `${EMOJIS.ERROR} Mesaj ayarlanırken bir hata oluştu.`
                });
            }
        }

        // ═══ EMOJİ-ROL EŞLEŞMESİ EKLEME ═══
        else if (subcommand === 'ekle') {
            const emojiInput = interaction.options.getString('emoji');
            const role = interaction.options.getRole('rol');
            let messageId = interaction.options.getString('mesaj-id');

            try {
                // Mesaj ID belirtilmemişse son ayarlanan mesajı kullan
                if (!messageId) {
                    const mesajlar = db.getAllTepkiRolMesajlar(interaction.guild.id);
                    if (!mesajlar || mesajlar.length === 0) {
                        return interaction.editReply({
                            content: `${EMOJIS.ERROR} Henüz bir tepki rol mesajı ayarlanmamış. Önce \`/tepki-rol mesaj\` komutuyla bir mesaj ayarlayın.`
                        });
                    }
                    messageId = mesajlar[0].message_id;
                }

                // Mesaj kayıtlı mı kontrol et
                const mesajKayit = db.getTepkiRolMesaj(interaction.guild.id, messageId);
                if (!mesajKayit) {
                    return interaction.editReply({
                        content: `${EMOJIS.ERROR} Bu mesaj ID'si tepki rol mesajı olarak ayarlanmamış. Önce \`/tepki-rol mesaj\` ile ayarlayın.`
                    });
                }

                // Bot rolünden yüksek olan rolleri kontrol et
                const botMember = interaction.guild.members.me;
                if (botMember.roles.highest.position <= role.position) {
                    return interaction.editReply({
                        content: `${EMOJIS.ERROR} **${role.name}** rolü botun rolünden yüksekte. Botun rolünü yukarı taşıyın.`
                    });
                }

                // Emojiyi normalize et
                let emojiKey = emojiInput.trim();

                // Custom emoji kontrolü: <:name:id> veya <a:name:id>
                const customEmojiMatch = emojiKey.match(/^<a?:(\w+):(\d+)>$/);
                if (customEmojiMatch) {
                    emojiKey = customEmojiMatch[2]; // Sadece ID'yi sakla
                }

                // Veritabanına kaydet
                db.addTepkiRol(interaction.guild.id, messageId, emojiKey, role.id);

                // Mesaja emojiyi otomatik ekle
                try {
                    const channel = interaction.guild.channels.cache.get(mesajKayit.channel_id);
                    if (channel) {
                        const message = await channel.messages.fetch(messageId);
                        if (message) {
                            if (customEmojiMatch) {
                                // Custom emoji
                                await message.react(emojiInput);
                            } else {
                                await message.react(emojiKey);
                            }
                        }
                    }
                } catch (reactError: any) {
                    console.warn('Tepki ekleme uyarısı:', reactError.message);
                }

                const embed = new EmbedBuilder()
                    .setColor(0x43B581)
                    .setTitle('✅ Tepki Rol Eşleşmesi Eklendi')
                    .setDescription([
                        `• **Emoji:** ${emojiInput}`,
                        `• **Rol:** ${role}`,
                        `• **Mesaj ID:** \`${messageId}\``,
                        '',
                        '> Kullanıcılar bu emojiye tıkladığında rol alacak, tekrar tıkladığında rol kaldırılacak.'
                    ].join('\n'))
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error: any) {
                console.error('Tepki rol ekleme hatası:', error);
                await interaction.editReply({
                    content: `${EMOJIS.ERROR} Tepki rol eşleşmesi eklenirken bir hata oluştu.`
                });
            }
        }

        // ═══ EMOJİ-ROL EŞLEŞMESİ KALDIRMA ═══
        else if (subcommand === 'kaldir') {
            const emojiInput = interaction.options.getString('emoji');
            let messageId = interaction.options.getString('mesaj-id');

            try {
                if (!messageId) {
                    const mesajlar = db.getAllTepkiRolMesajlar(interaction.guild.id);
                    if (!mesajlar || mesajlar.length === 0) {
                        return interaction.editReply({
                            content: `${EMOJIS.ERROR} Henüz bir tepki rol mesajı ayarlanmamış.`
                        });
                    }
                    messageId = mesajlar[0].message_id;
                }

                // Emojiyi normalize et
                let emojiKey = emojiInput.trim();
                const customEmojiMatch = emojiKey.match(/^<a?:(\w+):(\d+)>$/);
                if (customEmojiMatch) {
                    emojiKey = customEmojiMatch[2];
                }

                const removed = db.removeTepkiRol(interaction.guild.id, messageId, emojiKey);

                if (!removed) {
                    return interaction.editReply({
                        content: `${EMOJIS.ERROR} Bu emoji için bir eşleşme bulunamadı.`
                    });
                }

                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle('🗑️ Tepki Rol Eşleşmesi Kaldırıldı')
                    .setDescription([
                        `• **Emoji:** ${emojiInput}`,
                        `• **Mesaj ID:** \`${messageId}\``,
                    ].join('\n'))
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error: any) {
                console.error('Tepki rol kaldırma hatası:', error);
                await interaction.editReply({
                    content: `${EMOJIS.ERROR} Tepki rol eşleşmesi kaldırılırken bir hata oluştu.`
                });
            }
        }

        // ═══ LİSTELEME ═══
        else if (subcommand === 'liste') {
            try {
                const mesajlar = db.getAllTepkiRolMesajlar(interaction.guild.id);

                if (!mesajlar || mesajlar.length === 0) {
                    return interaction.editReply({
                        content: `${EMOJIS.ERROR} Henüz tepki rol mesajı ayarlanmamış.`
                    });
                }

                const fields = [];

                for (const mesaj of mesajlar) {
                    const roller = db.getTepkiRoller(mesaj.message_id);
                    const channel = interaction.guild.channels.cache.get(mesaj.channel_id);
                    const channelText = channel ? `${channel}` : `\`#silinmiş-kanal\``;

                    let rolText = '';
                    if (roller && roller.length > 0) {
                        rolText = roller.map((r: any) => {
                            // Custom emoji mi unicode emoji mi kontrol et
                            const guild = interaction.guild;
                            const customEmoji = guild.emojis.cache.get(r.emoji);
                            const emojiDisplay = customEmoji ? `<:${customEmoji.name}:${customEmoji.id}>` : r.emoji;
                            return `${emojiDisplay} → <@&${r.role_id}>`;
                        }).join('\n');
                    } else {
                        rolText = '*Henüz emoji-rol eşleşmesi yok*';
                    }

                    fields.push({
                        name: `<:nc_inbox:1586817924109180988> Mesaj: \`${mesaj.message_id}\` — ${channelText}`,
                        value: rolText,
                        inline: false
                    });
                }

                const embed = new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle('🎭 Tepki Rol Ayarları')
                    .setDescription(`Toplam **${mesajlar.length}** tepki rol mesajı bulundu.`)
                    .addFields(fields)
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error: any) {
                console.error('Tepki rol listeleme hatası:', error);
                await interaction.editReply({
                    content: `${EMOJIS.ERROR} Tepki roller listelenirken bir hata oluştu.`
                });
            }
        }

        // ═══ SİLME ═══
        else if (subcommand === 'sil') {
            const messageId = interaction.options.getString('mesaj-id');

            try {
                const existing = db.getTepkiRolMesaj(interaction.guild.id, messageId);
                if (!existing) {
                    return interaction.editReply({
                        content: `${EMOJIS.ERROR} Bu mesaj ID'si tepki rol mesajı olarak kayıtlı değil.`
                    });
                }

                db.deleteTepkiRolMesaj(interaction.guild.id, messageId);

                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle('🗑️ Tepki Rol Mesajı Silindi')
                    .setDescription([
                        `• **Mesaj ID:** \`${messageId}\``,
                        '',
                        '> Bu mesaja ait tüm emoji-rol eşleşmeleri de silindi.'
                    ].join('\n'))
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });

            } catch (error: any) {
                console.error('Tepki rol silme hatası:', error);
                await interaction.editReply({
                    content: `${EMOJIS.ERROR} Tepki rol mesajı silinirken bir hata oluştu.`
                });
            }
        }
    }
};
