const { PermissionsBitField, EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'rol-al',
    description: 'Bir kullanıcıdan rol alır',
    category: 'Moderasyon',
    aliases: ['rolsil', 'rolkaldır', 'rolkaldir'],
    usage: `.rol-al @kullanıcı rol-ismi`,
    cooldown: 5,

    async execute(message, args) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(':x: Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!');
            }

            if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(':x: Botun **Rolleri Yönet** izni yok!');
            }

            // Kullanıcıyı bul
            const target = message.mentions.members.first() || 
                          message.guild.members.cache.get(args[0]);

            if (!target) {
                return message.reply(':x: Lütfen rol alınacak bir kullanıcı etiketleyin!');
            }

            // Eğer argüman[0] etiket değilse, kullanıcıyı ID ile bulmaya çalış
            let member;
            if (message.mentions.members.first()) {
                member = message.mentions.members.first();
            } else {
                member = await message.guild.members.fetch(args[0]).catch(() => null);
            }

            if (!member) {
                return message.reply(':x: Kullanıcı bulunamadı!');
            }

            // Rolü bul (etiket veya isim ile)
            let role;
            
            // 1. Önce rol etiketini kontrol et
            if (message.mentions.roles.first()) {
                role = message.mentions.roles.first();
            } 
            // 2. Rol ID'si ile bul
            else if (args[1] && message.guild.roles.cache.get(args[1])) {
                role = message.guild.roles.cache.get(args[1]);
            }
            // 3. Rol ismi ile bul (tam eşleşme)
            else if (args[1]) {
                const roleName = args.slice(1).join(' ');
                role = message.guild.roles.cache.find(r => 
                    r.name.toLowerCase() === roleName.toLowerCase()
                );
                
                // Tam eşleşme yoksa, içerenleri kontrol et
                if (!role) {
                    role = message.guild.roles.cache.find(r => 
                        r.name.toLowerCase().includes(roleName.toLowerCase())
                    );
                }
            }

            if (!role) {
                return message.reply(':x: Lütfen geçerli bir rol ismi yazın veya rolü etiketleyin!');
            }

            // Kontroller
            if (target.id === message.author.id) {
                return message.reply(':x: Kendinden rol alamazsın!');
            }

            // Botun yetkisi kontrolü
            const botMember = await message.guild.members.fetch(message.client.user.id);
            if (role.position >= botMember.roles.highest.position) {
                return message.reply(':x: Bu rol benim rolümden daha yüksek veya eşit!');
            }

            if (role.managed) {
                return message.reply(':x: Bu rol bir bot rolü veya entegrasyon rolü!');
            }

            if (!target.roles.cache.has(role.id)) {
                return message.reply(`:x: ${target.user.tag} zaten bu role sahip değil!`);
            }

            // Rolü al
            await target.roles.remove(role.id, `Mod: ${message.author.tag}`);

            // Başarı mesajı
            const embed = new EmbedBuilder()
                .setColor(0xFFA500)
                .setTitle(':white_check_mark: Rol Alındı')
                .setDescription(`**${target.user.tag}** kullanıcısından **${role.name}** rolü alındı.`)
                .addFields(
                    { name: ':bust_in_silhouette: Kullanıcı', value: target.user.tag, inline: true },
                    { name: ':id: Kullanıcı ID', value: target.id, inline: true },
                    { name: ':performing_arts: Rol', value: role.name, inline: true },
                    { name: ':id: Rol ID', value: role.id, inline: true },
                    { name: ':hammer: Moderator', value: message.author.tag, inline: true }
                )
                .setThumbnail(target.user.displayAvatarURL({ dynamic: true }))
                .setTimestamp();

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Rol-al hatası:', error);
            
            if (error.code === 50013) {
                await message.reply(':x: Botun bu rolü yönetme yetkisi yok!');
            } else if (error.code === 10007) {
                await message.reply(':x: Kullanıcı bulunamadı!');
            } else {
                await message.reply(':x: Rol alınırken bir hata oluştu!');
            }
        }
    }
};