import { EmbedBuilder, Colors, PermissionsBitField, parseEmoji } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'emoji-ekle',
    aliases: ['emojiekle', 'addemoji', 'stealemoji'],
    description: 'Başka bir sunucudan veya bağlantıdan sunucuya yeni bir emoji ekler.',
    usage: `.emoji-ekle <emoji> [isim]`,
    category: 'Moderasyon',
    cooldown: 5,
    
    async execute(message: any, args: any) {
        // 1. Yetki Kontrolü: Kullanıcının emojileri yönetme yetkisi var mı?
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuildExpressions)) {
            return message.reply({ content: `${EMOJIS.ERROR} Bu komutu kullanabilmek için **Emojileri Yönet** (Manage Expressions) yetkisine sahip olmalısın!` });
        }

        // 2. Yetki Kontrolü: Botun emojileri yönetme yetkisi var mı?
        if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageGuildExpressions)) {
            return message.reply({ content: `${EMOJIS.ERROR} Benim **Emojileri Yönet** yetkim yok, lütfen bana bu yetkiyi verin ki emojiyi ekleyebileyim!` });
        }

        const emojiArg = args[0];
        let nameArg = args.slice(1).join('_'); // İsimde boşluk varsa alt çizgi (_) ile birleştiririz

        // Kullanım şekli yanlışsa veya hiç argüman girilmediyse bilgi mesajı atalım
        if (!emojiArg) {
            const helpEmbed = new EmbedBuilder()
                .setColor(Colors.Blurple)
                .setTitle('✨ Emoji Ekleme Sistemi')
                .setDescription('Başka sunuculardaki özel emojileri veya bir resim bağlantısını kullanarak sunucuya kolayca yeni emoji ekleyebilirsiniz.')
                .addFields(
                    { name: '🔹 Kullanım', value: `\`${message.prefix || '.'}emoji-ekle <emoji_veya_link> [isim]\`` },
                    { name: `${EMOJIS.EDIT} Örnekler`, value: `\`${message.prefix || '.'}emoji-ekle 😎\`\n\`${message.prefix || '.'}emoji-ekle https://.../image.png harika\`` }
                )
                .setFooter({ text: `${message.guild.name} Moderasyon`, iconURL: message.guild.iconURL() });
            
            return message.reply({ embeds: [helpEmbed] });
        }

        let emojiUrl;
        let originalName;

        // 3. Emojiyi veya URL'yi ayrıştırma
        const parsedEmoji = parseEmoji(emojiArg);

        if (parsedEmoji && parsedEmoji.id) {
            // Discord özel emojisi (örn: <:isim:ID> veya <a:isim:ID>)
            const extension = parsedEmoji.animated ? 'gif' : 'png';
            emojiUrl = `https://cdn.discordapp.com/emojis/${parsedEmoji.id}.${extension}`;
            originalName = parsedEmoji.name;
        } else if (emojiArg.startsWith('http://') || emojiArg.startsWith('https://')) {
            // Kullanıcı doğrudan bir resim URL'si verdiyse
            emojiUrl = emojiArg;
            originalName = 'yeni_emoji';
        } else {
            return message.reply({ content: `${EMOJIS.ERROR} Lütfen geçerli bir özel emoji (başka sunucudan) veya resim bağlantısı girin! (Standart Discord emojileri eklenemez)` });
        }

        // 4. İsim belirleme
        // Eğer kullanıcı ikinci bir argüman (isim) girmediyse, orijinal ismi kullanalım
        const finalName = nameArg || originalName;

        // Discord emoji isimleri 2-32 karakter olmalı ve sadece alfanümerik/alt çizgi içerebilir
        // Bu yüzden geçersiz karakterleri temizliyoruz.
        const validName = finalName.replace(/[^a-zA-Z0-9_]/g, '');
        
        if (validName.length < 2 || validName.length > 32) {
            return message.reply({ content: `${EMOJIS.ERROR} Emoji ismi geçersiz! İsim **2 ile 32 karakter** arasında olmalı ve sadece harf, rakam ve alt çizgi (_) içermelidir.` });
        }

        // 5. Emojiyi sunucuya yükleme
        try {
            const loadingMsg = await message.reply({ content: '<a:loading:1571932101974950069> Emoji sunucuya ekleniyor, lütfen bekleyin...' });

            const addedEmoji = await message.guild.emojis.create({ 
                attachment: emojiUrl, 
                name: validName 
            });

            // Başarı mesajı gönder
            const successEmbed = new EmbedBuilder()
                .setColor(Colors.Green)
                .setTitle('✅ Emoji Başarıyla Eklendi!')
                .setDescription(`Emoji sunucuya sorunsuz bir şekilde eklendi ve kullanıma hazır!\n\n**Görünüm:** ${addedEmoji}\n**İsim:** \`${addedEmoji.name}\`\n**Kullanım:** \`<${addedEmoji.animated ? 'a' : ''}:${addedEmoji.name}:${addedEmoji.id}>\``)
                .setThumbnail(emojiUrl)
                .setTimestamp()
                .setFooter({ text: `${message.author.tag} tarafından eklendi`, iconURL: message.author.displayAvatarURL() });

            await loadingMsg.edit({ content: null, embeds: [successEmbed] });

        } catch (error: any) {
            console.error('Emoji ekleme hatası:', error);
            
            let errorMessage = '<:nc_error:1586389445400076321> Emoji eklenirken bir hata oluştu.';
            
            // Discord API'den dönebilecek yaygın hataları Türkçeleştirip gösterelim
            if (error.code === 30008) {
                errorMessage = '<:nc_error:1586389445400076321> Hata: Sunucudaki **maksimum emoji sınırına** ulaşıldı! Yeni emoji eklemek için eskileri silmeniz gerekebilir.';
            } else if (error.code === 50035) {
                errorMessage = '<:nc_error:1586389445400076321> Hata: Dosya boyutu çok büyük (Maksimum 256KB olmalı) veya resim formatı geçersiz!';
            }
            
            message.channel.send({ content: errorMessage });
        }
    }
};
