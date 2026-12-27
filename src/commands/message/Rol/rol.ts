import { PermissionsBitField, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

export = {
    name: 'rol',
    description: 'Rol yönetimi ve bilgi komutu',
    category: 'Moderasyon',
    aliases: ['roller', 'roles'],
    usage: `.rol [bilgi/oluştur/sil/duyuru]`,
    cooldown: 5,

    async execute(message: any, args: any) {
        try {
            // Alt komut kontrolü
            const subcommand = args[0]?.toLowerCase();

            switch (subcommand) {
                case 'bilgi':
                case 'info':
                    await showRoleInfo(message, args.slice(1).join(' '));
                    break;
                
                case 'oluştur':
                case 'create':
                case 'yap':
                    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                        return message.reply(':x: Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!');
                    }
                    await createRole(message, args.slice(1));
                    break;
                
                case 'sil':
                case 'delete':
                    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                        return message.reply(':x: Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!');
                    }
                    await deleteRole(message, args.slice(1).join(' '));
                    break;
                
                case 'duyuru':
                case 'announce':
                    if (!message.member.permissions.has(PermissionsBitField.Flags.MentionEveryone)) {
                        return message.reply(':x: Bu komutu kullanmak için **@everyone/@here Etiketle** iznine sahip olmalısın!');
                    }
                    await roleAnnouncement(message, args.slice(1));
                    break;
                
                default:
                    await showRolePanel(message);
                    break;
            }

        } catch (error) {
            console.error('Rol komutu hatası:', error);
            await message.reply(':x: Komut çalıştırılırken bir hata oluştu!');
        }
    }
};

// Rol bilgisi göster
async function showRoleInfo(message: any, roleInput: any) {
    const role = message.mentions.roles.first() || 
                 message.guild.roles.cache.get(roleInput) ||
                 message.guild.roles.cache.find((r: any) => r.name.toLowerCase() === roleInput?.toLowerCase());

    if (!role) {
        return message.reply(':x: Lütfen bir rol etiketleyin, ID girin veya ismini yazın!');
    }

    const membersWithRole = role.members.map((m: any) => m.user.tag).join('\n') || 'Hiç kimse';
    const memberCount = role.members.size;

    const embed = new EmbedBuilder()
        .setColor(role.hexColor || 0x3498DB)
        .setTitle(':performing_arts: Rol Bilgisi: ' + role.name)
        .setDescription(role.toString())
        .addFields(
            { name: ':id: Rol ID', value: role.id, inline: true },
            { name: ':art: Renk', value: role.hexColor, inline: true },
            { name: ':busts_in_silhouette: Üye Sayısı', value: memberCount.toString(), inline: true },
            { name: ':calendar: Oluşturulma', value: `<t:${Math.floor(role.createdTimestamp / 1000)}:R>`, inline: true },
            { name: ':arrow_up: Pozisyon', value: role.position.toString(), inline: true },
            { name: ':label: Etiketlenebilir', value: role.mentionable ? ':white_check_mark:' : ':x:', inline: true },
            { name: ':eyes: Görünür', value: role.hoist ? ':white_check_mark:' : ':x:', inline: true },
            { name: `:busts_in_silhouette: Bu Role Sahip Üyeler (${memberCount})`, 
              value: memberCount > 10 ? 
                  `${membersWithRole.split('\n').slice(0, 10).join('\n')}\n...ve ${memberCount - 10} daha` : 
                  membersWithRole, inline: false }
        )
        .setFooter({ text: `Rol: ${role.name}` })
        .setTimestamp();

    await message.reply({ embeds: [embed] });
}

// Rol oluştur
async function createRole(message: any, args: any) {
    const name = args.join(' ');
    
    if (!name || name.length < 2) {
        return message.reply(':x: Lütfen en az 2 karakterlik bir rol ismi girin!');
    }

    if (name.length > 100) {
        return message.reply(':x: Rol ismi 100 karakterden uzun olamaz!');
    }

    try {
        const role = await message.guild.roles.create({
            name: name,
            color: 'Random',
            reason: `Oluşturan: ${message.author.tag}`
        });

        const embed = new EmbedBuilder()
            .setColor(role.hexColor)
            .setTitle(':white_check_mark: Rol Oluşturuldu')
            .setDescription(`${role} rolü başarıyla oluşturuldu!`)
            .addFields(
                { name: ':performing_arts: Rol İsmi', value: role.name, inline: true },
                { name: ':id: Rol ID', value: role.id, inline: true },
                { name: ':art: Renk', value: role.hexColor, inline: true },
                { name: ':bust_in_silhouette: Oluşturan', value: message.author.tag, inline: true }
            )
            .setTimestamp();

        await message.reply({ embeds: [embed] });

    } catch (error) {
        console.error('Rol oluşturma hatası:', error);
        await message.reply(':x: Rol oluşturulurken bir hata oluştu!');
    }
}

// Rol sil
async function deleteRole(message: any, roleInput: any) {
    const role = message.mentions.roles.first() || 
                 message.guild.roles.cache.get(roleInput) ||
                 message.guild.roles.cache.find((r: any) => r.name.toLowerCase() === roleInput?.toLowerCase());

    if (!role) {
        return message.reply(':x: Lütfen bir rol etiketleyin, ID girin veya ismini yazın!');
    }

    // Kontroller
    if (role.position >= message.guild.members.me.roles.highest.position) {
        return message.reply(':x: Bu rol benim rolümden daha yüksek veya eşit!');
    }

    if (role.managed) {
        return message.reply(':x: Bu rol bir bot rolü veya entegrasyon rolü! Silinemez.');
    }

    if (role.id === message.guild.id) {
        return message.reply(':x: @everyone rolünü silemezsin!');
    }

    const memberCount = role.members.size;

    try {
        await role.delete(`Silen: ${message.author.tag}`);

        const embed = new EmbedBuilder()
            .setColor(0xFF0000)
            .setTitle(':wastebasket: Rol Silindi')
            .setDescription(`**${role.name}** rolü başarıyla silindi.`)
            .addFields(
                { name: ':performing_arts: Rol İsmi', value: role.name, inline: true },
                { name: ':id: Rol ID', value: role.id, inline: true },
                { name: ':busts_in_silhouette: Etkilenen Üye', value: memberCount.toString(), inline: true },
                { name: ':art: Renk', value: role.hexColor, inline: true },
                { name: ':bust_in_silhouette: Silen', value: message.author.tag, inline: true }
            )
            .setTimestamp();

        await message.reply({ embeds: [embed] });

    } catch (error) {
        console.error('Rol silme hatası:', error);
        await message.reply(':x: Rol silinirken bir hata oluştu!');
    }
}

// Rol duyurusu
async function roleAnnouncement(message: any, args: any) {
    const role = message.mentions.roles.first();
    const content = args.join(' ').replace(role?.toString() || '', '').trim();

    if (!role) {
        return message.reply(':x: Lütfen duyuru yapılacak bir rol etiketleyin!');
    }

    if (!content) {
        return message.reply(':x: Lütfen duyuru içeriği yazın!');
    }

    const embed = new EmbedBuilder()
        .setColor(role.hexColor || 0x3498DB)
        .setTitle(':loudspeaker: Rol Duyurusu')
        .setDescription(content)
        .addFields(
            { name: ':performing_arts: Hedef Rol', value: role.toString(), inline: true },
            { name: ':bust_in_silhouette: Duyuran', value: message.author.tag, inline: true }
        )
        .setTimestamp();

    await message.channel.send({ 
        content: `${role}`, 
        embeds: [embed] 
    });
    await message.delete().catch(() => {});
}

// Rol paneli
async function showRolePanel(message: any) {
    const embed = new EmbedBuilder()
        .setColor(0x3498DB)
        .setTitle(':performing_arts: Rol Yönetim Paneli')
        .setDescription('Aşağıdaki komutları kullanarak rol yönetimi yapabilirsiniz:')
        .addFields(
            { name: ':information_source: Rol Bilgisi', value: `\`${message.prefix || '.'}rol-bilgi @rol\`\nBir rol hakkında detaylı bilgi gösterir.`, inline: false },
            { name: ':heavy_plus_sign: Rol Oluştur', value: `\`${message.prefix || '.'}rol-oluştur <isim>\`\nYeni bir rol oluşturur.`, inline: false },
            { name: ':wastebasket: Rol Sil', value: `\`${message.prefix || '.'}rol-sil @rol\`\nBir rolü siler.`, inline: false },
            { name: ':loudspeaker: Rol Duyurusu', value: `\`${message.prefix || '.'}rol-duyuru @rol <mesaj>\`\nBir role özel duyuru yapar.`, inline: false },
            { name: ':arrow_up: Rol Ver', value: `\`${message.prefix || '.'}rol-ver @kullanıcı @rol\`\nKullanıcıya rol verir.`, inline: false },
            { name: ':arrow_down: Rol Al', value: `\`${message.prefix || '.'}rol-al @kullanıcı @rol\`\nKullanıcıdan rol alır.`, inline: false }
        )
        .setFooter({ text: `Toplam Rol Sayısı: ${message.guild.roles.cache.size - 1}` }) // @everyone hariç
        .setTimestamp();

    await message.reply({ embeds: [embed] });
}