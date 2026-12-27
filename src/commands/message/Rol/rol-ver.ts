import { PermissionsBitField, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ComponentType } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'rol-ver',
    description: 'Bir kullanıcıya birden fazla rol verir.',
    category: 'Moderasyon',
    aliases: ['rolekle', 'rolet', 'addroles', 'give-roles', 'rolleriver'],
    usage: `.rol-ver @kullanıcı @rol1, @rol2, @rol3`,
    cooldown: 5,

    async execute(message: any, args: any) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Yetki Hatası')
                    .setDescription('Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
            }

            if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Bot Yetkisi Eksik')
                    .setDescription('Botun **Rolleri Yönet** izni yok! Lütfen botun yetkilerini kontrol edin.')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
            }

            // Kullanıcıyı bul
            const target = message.mentions.members.first() || 
                          message.guild.members.cache.get(args[0]);

            if (!target) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Kullanıcı Bulunamadı')
                    .setDescription('Lütfen rol verilecek bir kullanıcı etiketleyin veya ID girin!')
                    .addFields(
                        { name: 'Örnek Kullanım', value: `\`${message.prefix || '.'}rol-ver @kullanıcı @rol1, @rol2\`` },
                        { name: 'Veya', value: `\`${message.prefix || '.'}rol-ver @kullanıcı rol-ismi\`` }
                    )
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
            }

            if (target.id === message.author.id) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Geçersiz İşlem')
                    .setDescription('Kendine rol veremezsin!')
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
            }

            // Rolleri bul (birden fazla rol için)
            let roles = [];
            let notFoundNames = []; // Tam eşleşme bulunamayan rol isimleri
            
            // 1. Etiketlenen rolleri al
            const mentionedRoles = message.mentions.roles;
            
            if (mentionedRoles.size > 0) {
                // Birden fazla rol varsa, etiketlenen tüm rolleri al
                roles = Array.from(mentionedRoles.values());
            }
            // 2. Virgülle ayrılmış rol isimleri
            else if (args.length > 1) {
                // İlk argüman kullanıcı, kalanları birleştir
                const rolesText = args.slice(1).join(' ');
                
                // Virgülle ayrılmış rolleri bul
                const roleNames = rolesText.split(',').map((name: any) => name.trim()).filter((name: any) => name.length > 0);
                
                for (const roleName of roleNames) {
                    // Rol etiketi mi kontrol et
                    if (roleName.startsWith('<@&') && roleName.endsWith('>')) {
                        const roleId = roleName.replace(/[<@&>]/g, '');
                        const role = message.guild.roles.cache.get(roleId);
                        if (role) roles.push(role);
                    }
                    // Rol ismi ile bul (sadece tam eşleşme)
                    else {
                        const role = message.guild.roles.cache.find((r: any) => 
                            r.name.toLowerCase() === roleName.toLowerCase()
                        );
                        
                        if (role) {
                            roles.push(role);
                        } else {
                            // Tam eşleşme yoksa listeye ekle
                            notFoundNames.push(roleName);
                        }
                    }
                }
            }
            // 3. Tek rol (eski format)
            else if (args.length === 2) {
                const roleName = args[1];
                
                // Rol ID'si ile bul
                if (message.guild.roles.cache.get(roleName)) {
                    roles.push(message.guild.roles.cache.get(roleName));
                }
                // Rol ismi ile bul (sadece tam eşleşme)
                else {
                    const role = message.guild.roles.cache.find((r: any) => 
                        r.name.toLowerCase() === roleName.toLowerCase()
                    );
                    
                    if (role) {
                        roles.push(role);
                    } else {
                        notFoundNames.push(roleName);
                    }
                }
            }

            // Tam eşleşme bulunamayan isimler varsa benzer rolleri menü olarak göster
            if (notFoundNames.length > 0) {
                for (const searchName of notFoundNames) {
                    const similarRoles = findSimilarRoles(message.guild, searchName, 25);

                    if (similarRoles.length === 0) {
                        const errorEmbed = new EmbedBuilder()
                            .setColor(0xFF0000)
                            .setTitle('❌ Rol Bulunamadı')
                            .setDescription(`**"${searchName}"** adında bir rol bulunamadı!`)
                            .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                            .setTimestamp();

                        await message.reply({ 
                            embeds: [errorEmbed],
                            allowedMentions: { repliedUser: false }
                        });
                        continue;
                    }

                    // Benzer rolleri StringSelectMenu ile göster
                    const selectMenu = new StringSelectMenuBuilder()
                        .setCustomId(`rolver_similar_${message.author.id}_${target.id}_${Date.now()}`)
                        .setPlaceholder('🔍 Benzer rollerden birini seç...')
                        .setMinValues(1)
                        .setMaxValues(Math.min(similarRoles.length, 10))
                        .addOptions(
                            similarRoles.map(role => ({
                                label: role.name.substring(0, 100),
                                description: `${role.members.size} üye • Pozisyon: ${role.position}`,
                                value: role.id,
                                emoji: `${EMOJIS.MASK}`
                            }))
                        );

                    const row = new ActionRowBuilder().addComponents(selectMenu);

                    const embed = new EmbedBuilder()
                        .setColor(0xFFA500)
                        .setTitle('🔍 Benzer Roller Bulundu')
                        .setDescription(
                            `**"${searchName}"** adında tam eşleşen bir rol bulunamadı.\n\n` +
                            `Aşağıdaki menüden vermek istediğin rolü seçebilirsin.\n` +
                            `Birden fazla rol seçebilirsin.`
                        )
                        .addFields({
                            name: `${EMOJIS.USER} Hedef Kullanıcı`,
                            value: `${target} (\`${target.user.tag}\`)`,
                            inline: true
                        })
                        .setFooter({ text: `${similarRoles.length} benzer rol bulundu • 30 saniye içinde seç`, iconURL: message.guild.iconURL() })
                        .setTimestamp();

                    const menuMessage = await message.reply({ 
                        embeds: [embed],
                        components: [row],
                        allowedMentions: { repliedUser: false }
                    });

                    // Menü etkileşimini bekle
                    try {
                        const interaction = await menuMessage.awaitMessageComponent({
                            componentType: ComponentType.StringSelect,
                            filter: (i: any) => i.user.id === message.author.id,
                            time: 30_000
                        });

                        // Seçilen rolleri al
                        const selectedRoleIds = interaction.values;
                        const selectedRoles = selectedRoleIds
                            .map((id: any) => message.guild.roles.cache.get(id))
                            .filter((r: any) => r);

                        // Seçilen rolleri ana listeye ekle
                        roles.push(...selectedRoles);

                        // Menüyü kaldır ve onay göster
                        const confirmEmbed = new EmbedBuilder()
                            .setColor(0x00FF00)
                            .setTitle('✅ Roller Seçildi')
                            .setDescription(
                                `Seçilen roller: ${selectedRoles.map((r: any) => r.toString()).join(', ')}`
                            )
                            .setTimestamp();

                        await interaction.update({
                            embeds: [confirmEmbed],
                            components: []
                        });

                    } catch (err: any) {
                        // Süre doldu
                        const timeoutEmbed = new EmbedBuilder()
                            .setColor(0xFF0000)
                            .setTitle('⏰ Süre Doldu')
                            .setDescription('30 saniye içinde bir seçim yapılmadı. İşlem iptal edildi.')
                            .setTimestamp();

                        await menuMessage.edit({
                            embeds: [timeoutEmbed],
                            components: []
                        }).catch(() => {});
                        
                        // Eğer hiç rol seçilmediyse ve önceden de yoksa çık
                        if (roles.length === 0) return;
                    }
                }
            }

            // Geçerli rol yoksa
            if (roles.length === 0) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Rol Bulunamadı')
                    .setDescription('Lütfen geçerli bir rol ismi yazın veya rolü etiketleyin!')
                    .addFields(
                        { name: 'Örnekler', value: '`' + (message.prefix || '.') + 'rol-ver @kullanıcı @rol1, @rol2`\n`' + (message.prefix || '.') + 'rol-ver @kullanıcı Üye, VIP`\n`' + (message.prefix || '.') + 'rol-ver @kullanıcı @rol1 @rol2`' },
                        { name: 'Not', value: 'Rolleri virgülle ayırabilir veya arka arkaya etiketleyebilirsiniz.' }
                    )
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
            }

            // Benzersiz roller (tekrarları kaldır)
            roles = [...new Set(roles.map(role => role.id))].map(id => message.guild.roles.cache.get(id));

            // Bot yetkilerini kontrol et
            const botMember = await message.guild.members.fetch(message.client.user.id);
            const botHighestRole = botMember.roles.highest.position;

            // Kontroller
            const errors = [];
            const validRoles = [];
            const alreadyHasRoles = [];

            for (const role of roles) {
                if (!role) continue;

                // Bot rol kontrolü
                if (role.position >= botHighestRole) {
                    errors.push(`${role.name} rolü botun rolünden daha yüksek veya eşit!`);
                    continue;
                }

                if (role.managed) {
                    errors.push(`${role.name} rolü bir bot rolü veya entegrasyon rolü!`);
                    continue;
                }

                // Kullanıcı zaten bu role sahip mi
                if (target.roles.cache.has(role.id)) {
                    alreadyHasRoles.push(role);
                    continue;
                }

                validRoles.push(role);
            }

            // Eğer hiç geçerli rol yoksa
            if (validRoles.length === 0) {
                let errorMessage = '<:nc_error:1586389445400076321> **Geçerli rol bulunamadı:**\n';
                
                if (errors.length > 0) {
                    errorMessage += errors.map(e => `• ${e}`).join('\n');
                }
                
                if (alreadyHasRoles.length > 0) {
                    errorMessage += `\n\n<:nc_warn:1586389557107101698> **Kullanıcı zaten şu rollere sahip:**\n${alreadyHasRoles.map(r => `• ${r.name}`).join('\n')}`;
                }

                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Rol Verilemedi')
                    .setDescription(errorMessage)
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
            }

            // Rolleri ver
            const addedRoles = [];
            const failedRoles = [];

            for (const role of validRoles) {
                try {
                    await target.roles.add(role.id, `Mod: ${message.author.tag}`);
                    addedRoles.push(role);
                } catch (error: any) {
                    console.error(`Rol ekleme hatası (${role.name}):`, error);
                    failedRoles.push(`${role.name} (${error.message.substring(0, 50)}...)`);
                }
            }

            // Başarı mesajı
            if (addedRoles.length > 0) {
                const embed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Roller Verildi')
                    .setDescription(`**${target.user.tag}** kullanıcısına roller başarıyla verildi.`)
                    .setThumbnail(target.user.displayAvatarURL({ dynamic: true, size: 256 }))
                    .setFooter({ 
                        text: `${message.guild.name} • Moderatör: ${message.author.tag}`,
                        iconURL: message.guild.iconURL() 
                    })
                    .setTimestamp();

                // Eklenen roller
                embed.addFields({
                    name: `${EMOJIS.SUCCESS} Verilen Roller (${addedRoles.length})`,
                    value: addedRoles.map(role => `${role} (\`${role.name}\`)`).join('\n') || 'Yok',
                    inline: false
                });

                // Zaten sahip olduğu roller
                if (alreadyHasRoles.length > 0) {
                    embed.addFields({
                        name: `${EMOJIS.WARN} Zaten Sahip Olduğu Roller (${alreadyHasRoles.length})`,
                        value: alreadyHasRoles.map(role => `${role} (\`${role.name}\`)`).join('\n') || 'Yok',
                        inline: false
                    });
                }

                // Verilemeyen roller
                if (failedRoles.length > 0) {
                    embed.addFields({
                        name: `${EMOJIS.ERROR} Verilemeyen Roller (${failedRoles.length})`,
                        value: failedRoles.map(r => `• ${r}`).join('\n') || 'Yok',
                        inline: false
                    });
                }

                // Bot yetkisi olmayan roller
                if (errors.length > 0) {
                    embed.addFields({
                        name: `${EMOJIS.BAN} Yetki Eksikliği (${errors.length})`,
                        value: errors.map(e => `• ${e}`).join('\n') || 'Yok',
                        inline: false
                    });
                }

                // İstatistikler
                embed.addFields(
                    { 
                        name: `${EMOJIS.USER} Kullanıcı`, 
                        value: `${target} (\`${target.user.tag}\`)`, 
                        inline: false 
                    }
                );

                return await message.reply({ 
                    embeds: [embed],
                    allowedMentions: { repliedUser: false }
                });

            } else {
                const errorEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('❌ Hiç Rol Verilemedi')
                    .setDescription('Tüm roller eklenirken hata oluştu.')
                    .addFields(
                        { name: 'Hatalar', value: failedRoles.map(r => `• ${r}`).join('\n') || 'Bilinmeyen hata' }
                    )
                    .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                    .setTimestamp();

                return await message.reply({ 
                    embeds: [errorEmbed],
                    allowedMentions: { repliedUser: false }
                });
            }

        } catch (error: any) {
            console.error('Rol-ver hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('❌ Hata Oluştu')
                .setDescription('Roller verilirken bir hata oluştu.')
                .addFields({
                    name: 'Hata Detayı',
                    value: `\`\`\`${error.message.substring(0, 500)}\`\`\``
                })
                .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL() })
                .setTimestamp();

            return await message.reply({ 
                embeds: [errorEmbed],
                allowedMentions: { repliedUser: false }
            }).catch(() => {});
        }
    }
};

/**
 * Sunucudaki benzer rolleri bulur.
 * Önce "includes" ile eşleşenleri, sonra Levenshtein mesafesi yakın olanları döndürür.
 * @everyone ve bot/entegrasyon rolleri hariç tutulur.
 */
function findSimilarRoles(guild: any, searchName: any, maxResults = 25) {
    const search = searchName.toLowerCase();
    const allRoles = guild.roles.cache.filter((r: any) => r.id !== guild.id && !r.managed);

    const scored = [];

    for (const [, role] of allRoles) {
        const name = role.name.toLowerCase();

        // Tam eşleşme zaten bulunmuş olurdu, atla
        if (name === search) continue;

        let score = 0;

        // İçeriyorsa yüksek puan
        if (name.includes(search)) {
            score = 100 - Math.abs(name.length - search.length);
        } else if (search.includes(name)) {
            score = 80 - Math.abs(name.length - search.length);
        } else {
            // Levenshtein mesafesi ile benzerlik
            const distance = levenshtein(search, name);
            const maxLen = Math.max(search.length, name.length);
            const similarity = 1 - (distance / maxLen);
            
            // %30'dan fazla benzerlik varsa ekle
            if (similarity >= 0.3) {
                score = Math.round(similarity * 60);
            }
        }

        if (score > 0) {
            scored.push({ role, score });
        }
    }

    // Skora göre sırala, en yüksek önce
    scored.sort((a, b) => b.score - a.score);

    return scored.slice(0, maxResults).map(s => s.role);
}

/**
 * İki string arasındaki Levenshtein mesafesini hesaplar.
 */
function levenshtein(a: any, b: any) {
    const matrix = [];

    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j] + 1
                );
            }
        }
    }

    return matrix[b.length][a.length];
}