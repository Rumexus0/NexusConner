const { PermissionsBitField, EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'rol-al-all',
    description: 'Herkesin belirtilen rolünü alır',
    category: 'Moderasyon',
    aliases: ['rolları-al', 'toplu-rol-al', 'rolalall'],
    usage: `.rol-al-all @rol veya .rol-al-all rol-ismi`,
    cooldown: 10,

    async execute(message, args) {
        try {
            // Yetki kontrolü
            if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(':x: Bu komutu kullanmak için **Rolleri Yönet** iznine sahip olmalısın!');
            }

            if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
                return message.reply(':x: Botun **Rolleri Yönet** izni yok!');
            }

            // Rolü bul (etiket veya isim ile)
            let role;
            
            // 1. Önce rol etiketini kontrol et
            if (message.mentions.roles.first()) {
                role = message.mentions.roles.first();
            } 
            // 2. Rol ID'si ile bul
            else if (args[0] && message.guild.roles.cache.get(args[0])) {
                role = message.guild.roles.cache.get(args[0]);
            }
            // 3. Rol ismi ile bul
            else if (args[0]) {
                const roleName = args.join(' ');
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

            // Botun yetki kontrolü (sadece bot kontrolü)
            const botMember = await message.guild.members.fetch(message.client.user.id);
            if (role.position >= botMember.roles.highest.position) {
                return message.reply(':x: Bu rol benim rolümden daha yüksek veya eşit!');
            }

            if (role.managed) {
                return message.reply(':x: Bu rol bir bot rolü veya entegrasyon rolü!');
            }

            if (role.id === message.guild.id) {
                return message.reply(':x: @everyone rolünden rol alamazsın!');
            }

            // Bu role sahip üyeleri bul
            const membersWithRole = role.members;
            
            if (membersWithRole.size === 0) {
                return message.reply(`:x: **${role.name}** rolüne sahip hiçbir üye bulunamadı!`);
            }

            // Başlangıç mesajı
            const processingMsg = await message.reply(`:hourglass: **${role.name}** rolü **${membersWithRole.size}** kişiden alınıyor... lütfen bekleyin.`);

            let successCount = 0;
            let failedCount = 0;
            const failedMembers = [];

            // Her üyeden rolü al (yüksek rol kontrolü YOK)
            for (const member of membersWithRole.values()) {
                try {
                    // Sadece kendisini kontrol et
                    if (member.id === message.author.id) {
                        failedMembers.push(`${member.user.tag} (Kendiniz)`);
                        failedCount++;
                        continue;
                    }

                    // Rolü al (yüksek rol kontrolü YOK)
                    await member.roles.remove(role.id, `Toplu rol alma - Mod: ${message.author.tag}`);
                    successCount++;

                    // Rate limit için küçük bir bekleme (her 15 işlemde bir)
                    if (successCount % 15 === 0) {
                        // İlerleme durumunu güncelle
                        await processingMsg.edit(`:hourglass: **${role.name}** rolü alınıyor... ${successCount}/${membersWithRole.size} tamamlandı.`);
                        await new Promise(resolve => setTimeout(resolve, 800));
                    }

                } catch (error) {
                    failedCount++;
                    failedMembers.push(`${member.user.tag} (${error.code || 'Hata'})`);
                }
            }

            // Sonuç mesajı
            const resultEmbed = new EmbedBuilder()
                .setColor(successCount > 0 ? 0x00FF00 : 0xFF0000)
                .setTitle(':white_check_mark: Toplu Rol Alma Tamamlandı')
                .setDescription(`**${role.name}** rolü toplu olarak alındı.`)
                .addFields(
                    { name: ':performing_arts: Rol', value: role.name, inline: true },
                    { name: ':id: Rol ID', value: role.id, inline: true },
                    { name: ':green_circle: Başarılı', value: successCount.toString(), inline: true },
                    { name: ':red_circle: Başarısız', value: failedCount.toString(), inline: true },
                    { name: ':busts_in_silhouette: Toplam Üye', value: membersWithRole.size.toString(), inline: true },
                    { name: ':hammer: Moderator', value: message.author.tag, inline: true }
                )
                .setTimestamp();

            // Başarısız üyeler varsa ek bilgi (ilk 5 tanesi)
            if (failedCount > 0 && failedMembers.length > 0) {
                const failedList = failedMembers.slice(0, 5).join('\n');
                const moreText = failedMembers.length > 5 ? `\n...ve ${failedMembers.length - 5} kişi daha` : '';
                
                resultEmbed.addFields({
                    name: `:x: Başarısız Olanlar (ilk 5)`,
                    value: failedList + moreText,
                    inline: false
                });
            }

            // İşlem mesajını güncelle
            await processingMsg.edit({ 
                content: null,
                embeds: [resultEmbed] 
            });

        } catch (error) {
            console.error('Rol-al-all hatası:', error);
            
            if (error.code === 50013) {
                await message.reply(':x: Botun bu rolü yönetme yetkisi yok!');
            } else {
                await message.reply(':x: Toplu rol alma işleminde bir hata oluştu!');
            }
        }
    }
};