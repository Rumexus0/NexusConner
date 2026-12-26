const { PermissionFlagsBits } = require('discord.js');
const EMOJIS = require('../../../utils/emojis');

module.exports = {
    name: 'isim',
    description: 'Bir kullanıcının ismini değiştirir.',
    aliases: ['nick', 'nickname', 'isimdeğiştir'],
    category: 'Moderasyon',
    
    async execute(message, args) {
        // Yetki kontrolü (İsimleri Yönet yetkisi)
        if (!message.member.permissions.has(PermissionFlagsBits.ManageNicknames) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: `${EMOJIS.ERROR} Bu komutu kullanmak için \`İsimleri Yönet\` yetkisine sahip olmalısın.` });
        }

        // Hedef kullanıcıyı bul
        const targetMember = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!targetMember) {
            return message.reply({ content: `${EMOJIS.ERROR} Lütfen ismini değiştirmek istediğin kullanıcıyı etiketle veya ID'sini gir.` });
        }

        // Hiyerarşi kontrolleri
        if (message.member.roles.highest.position <= targetMember.roles.highest.position && message.guild.ownerId !== message.author.id) {
            return message.reply({ content: `${EMOJIS.ERROR} Bu kullanıcının ismini değiştiremezsin çünkü rolü seninle aynı veya senden daha yüksek!` });
        }

        if (message.guild.members.me.roles.highest.position <= targetMember.roles.highest.position) {
            return message.reply({ content: `${EMOJIS.ERROR} Benim yetkim bu kullanıcının ismini değiştirmeye yetmiyor (Rolüm ondan düşük)!` });
        }

        // Yeni ismi al
        const newName = args.slice(1).join(' ');
        if (!newName) {
            return message.reply({ content: `${EMOJIS.ERROR} Lütfen yeni ismi belirt.\n**Kullanım:** \`${message.prefix || '.'}isim @kullanıcı Yeni İsim\`` });
        }

        // Discord limit kontrolü
        if (newName.length > 32) {
            return message.reply({ content: `${EMOJIS.ERROR} Kullanıcı ismi en fazla 32 karakter olabilir.` });
        }

        // İsim değiştirme işlemi
        try {
            await targetMember.setNickname(newName);
            
            // Kullanıcının istediği gibi basit bir çıktı mesajı
            message.reply({ content: `${EMOJIS.SUCCESS} ${targetMember} adlı kullanıcının ismi **${newName}** olarak değiştirildi!` });
        } catch (error) {
            console.error('İsim değiştirme hatası:', error);
            message.reply({ content: `${EMOJIS.ERROR} İsim değiştirilirken bir hata oluştu.` });
        }
    }
};
