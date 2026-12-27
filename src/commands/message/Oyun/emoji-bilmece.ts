import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'emoji-bilmece',
    description: 'Emoji bilmece oyunu',
    category: 'Eğlence',
    
    async execute(message: any, args: any) {
        const puzzles = [
            { emojis: ['🐝', '🍯'], answer: 'balarısı', hint: 'Bir hayvan ve bir yiyecek' },
            { emojis: ['<:nc_fire:1586389450316058788>', '🌊'], answer: 'ateş ve su', hint: 'İki zıt element' },
            { emojis: ['<:kral:1522213023266246666>', '🐝'], answer: 'kraliçe arı', hint: 'Bir hükümdar ve bir böcek' },
            { emojis: ['🌞', '👓'], answer: 'güneş gözlüğü', hint: 'Parlak bir şey ve bir aksesuar' },
            { emojis: ['🐶', '🦴'], answer: 'köpek', hint: 'Sadık bir dost ve sevdiği yiyecek' },
            { emojis: ['🍎', '🐛'], answer: 'elma kurdu', hint: 'Meyve içinde yaşayan bir canlı' },
            { emojis: ['🦇', '👨'], answer: 'batman', hint: 'Bir süper kahraman' },
            { emojis: ['🕷️', '👨'], answer: 'spiderman', hint: 'Örümcek hisleri olan kahraman' },
            { emojis: ['❄️', '👨'], answer: 'kardan adam', hint: 'Kışın yapılan beyaz arkadaş' },
            { emojis: ['⚽', '🥅'], answer: 'futbol', hint: 'Dünyanın en popüler sporu' },
            { emojis: ['📱', '🍏'], answer: 'iphone', hint: 'Popüler bir akıllı telefon markası' },
            { emojis: ['👻', 'busters'], answer: 'hayalet avcıları', hint: 'Klasik bir film' },
            { emojis: ['🐼', '🥋'], answer: 'kung fu panda', hint: 'Dövüş sanatları yapan animasyon karakteri' },
            { emojis: ['🚢', '🧊'], answer: 'titanik', hint: 'Buz dağına çarpan ünlü gemi' },
            { emojis: ['🌍', '🐒'], answer: 'maymunlar cehennemi', hint: 'Maymunların yönettiği bir film serisi' },
            { emojis: ['👨‍🍳', '🐀'], answer: 'ratatuy', hint: 'Fare ve aşçı animasyonu' },
            { emojis: ['👸', '🐸'], answer: 'prenses ve kurbağa', hint: 'Bir Disney masalı' },
            { emojis: ['<:nc_search:1586389509866786860>', '🐟'], answer: 'kayıp balık nemo', hint: 'Balığını arayan bir baba' },
            { emojis: ['🦁', '<:kral:1522213023266246666>'], answer: 'aslan kral', hint: 'Ormanın hükümdarı olan kedi' },
            { emojis: ['<:nc_bolt:1586389414660018260>', '👦', '👓'], answer: 'harry potter', hint: 'Büyücü bir çocuk' },
            { emojis: ['🦖', '🏞️'], answer: 'jurassic park', hint: 'Dinozorların olduğu bir park' },
            { emojis: ['👽', '🚲', '🌕'], answer: 'et', hint: 'Uzaylı ve bisikletli çocuk' },
            { emojis: ['👦', '🍫', '🏭'], answer: 'charlie ve çikolata fabrikası', hint: 'Tatlılarla dolu bir yer' },
            { emojis: ['🎈', '<:nc_home:1586395822856343613>', '👴'], answer: 'yukarı bak', hint: 'Uçan bir ev ve yaşlı adam' },
            { emojis: ['🚗', '<:nc_bolt:1586389414660018260>'], answer: 'şimşek mcqueen', hint: 'Hızlı bir araba' },
            { emojis: ['❄️', '👸'], answer: 'karlar ülkesi', hint: 'Buz gücü olan bir prenses' },
            { emojis: ['🐰', '👮‍♀️'], answer: 'zootropolis', hint: 'Hayvanların yaşadığı bir şehir ve tavşan polis' },
            { emojis: ['👧', '🌸', '🐉'], answer: 'mulan', hint: 'Savaşçı bir Çinli kız' },
            { emojis: ['🧜‍♀️', '🦀'], answer: 'küçük deniz kızı', hint: 'Denizaltında yaşayan bir prenses' },
            { emojis: ['🧚‍♀️', '<:nc_sparkle:1586389519609892974>'], answer: 'tinkerbell', hint: 'Uçabilen küçük bir peri' },
            { emojis: ['🧞‍♂️', '🪔'], answer: 'alaaddin', hint: 'Sihirli bir lamba' },
            { emojis: ['🐻', '🍯'], answer: 'winnie the pooh', hint: 'Bal seven bir ayı' },
            { emojis: ['👦', '🐺', '<:nc_book:1586395825846624327>'], answer: 'orman çocuğu', hint: 'Kurtlarla büyüyen bir çocuk' },
            { emojis: ['👧', '🌪️', '👠'], answer: 'oz büyücüsü', hint: 'Kırmızı ayakkabılar ve bir kasırga' },
            { emojis: ['🏴‍☠️', '🚢', '⚓'], answer: 'karayip korsanları', hint: 'Korsanların maceraları' },
            { emojis: ['🕵️‍♂️', '<:nc_search:1586389509866786860>'], answer: 'sherlock holmes', hint: 'Ünlü bir dedektif' },
            { emojis: ['👨‍🚀', '🌌'], answer: 'yıldızlararası', hint: 'Uzayda geçen bir film' },
            { emojis: ['🗡️', '<:nc_shield:1586389516501909554>', '🐉'], answer: 'yüzüklerin efendisi', hint: 'Orta Dünya macerası' },
            { emojis: ['🛸', '⚔️'], answer: 'star wars', hint: 'Işın kılıçları ve uzay savaşları' },
            { emojis: ['🦸‍♂️', '<:nc_dot_red:1586389438551040093>'], answer: 'superman', hint: 'Kırmızı pelerinli kahraman' },
            { emojis: ['<:nc_shield:1586389516501909554>', '🇺🇸'], answer: 'kaptan amerika', hint: 'Kalkanlı bir asker' },
            { emojis: ['<:nc_hammer:1586389462466961568>', '<:nc_bolt:1586389414660018260>'], answer: 'thor', hint: 'Şimşek tanrısı' },
            { emojis: ['<:nc_bot:1586389417709539438>', '<:nc_dot_red:1586389438551040093>', '<:nc_dot_yellow:1586395818120970260>'], answer: 'iron man', hint: 'Zırhlı bir milyarder' },
            { emojis: ['<:nc_dot_green:1586389435451445310>', '😡'], answer: 'hulk', hint: 'Yeşil ve öfkeli' },
            { emojis: ['🐈', '🐭'], answer: 'tom ve jerry', hint: 'Kedi ve farenin kovalamacası' },
            { emojis: ['🍕', '🐢', '🥷'], answer: 'ninja kaplumbağalar', hint: 'Pizza seven kahramanlar' },
            { emojis: ['🧽', '👖', '🍍'], answer: 'sünger bob', hint: 'Ananasta yaşayan sarı karakter' },
            { emojis: ['🤠', '🚀', '🧸'], answer: 'oyuncak hikayesi', hint: 'Canlanan oyuncaklar' },
            { emojis: ['🏎️', '💨'], answer: 'hızlı ve öfkeli', hint: 'Sokak yarışları ve arabalar' },
            { emojis: ['💊', '🕶️', '💻'], answer: 'matrix', hint: 'Sanal gerçeklik ve kodlar' },
            { emojis: ['🧝‍♂️', '🏹'], answer: 'legolas', hint: 'Ok atan bir elf' }
        ];
        
        const puzzle = puzzles[Math.floor(Math.random() * puzzles.length)];
        
        const embed = new EmbedBuilder()
            .setColor('#9B59B6')
            .setTitle('🎭 Emoji Bilmece')
            .setDescription(`**${puzzle.emojis.join(' + ')}**\n\nBu emojiler neyi temsil ediyor?`)
            .addFields(
                { name: `${EMOJIS.IDEA} İpucu`, value: puzzle.hint, inline: false },
                { name: `${EMOJIS.CLOCK} Süre`, value: '30 saniye', inline: true }
            )
            .setFooter({ text: 'Cevabı kanala yazın!', iconURL: message.author.displayAvatarURL() })
            .setTimestamp();
        
        const sentMessage = await message.channel.send({ embeds: [embed] });
        
        // Sadece komutu yazanı değil, herkesi dinleyelim ki eğlenceli olsun!
        const filter = (m: any) => !m.author.bot;
        const collector = message.channel.createMessageCollector({ 
            filter, 
            time: 30000,
            max: 1 
        });
        
        collector.on('collect', (m: any) => {
            if (m.content.toLowerCase().includes(puzzle.answer)) {
                const winEmbed = EmbedBuilder.from(embed)
                    .setColor('#00FF00')
                    .setDescription(`**${puzzle.emojis.join(' + ')}**\n\n${EMOJIS.SUCCESS} Doğru cevap: **${puzzle.answer}**\n${m.author} kazandı! ${EMOJIS.PARTY}`);
                
                sentMessage.edit({ embeds: [winEmbed] });
                m.react('🎉').catch(() => {});
            } else {
                const loseEmbed = EmbedBuilder.from(embed)
                    .setColor('#FF0000')
                    .setDescription(`**${puzzle.emojis.join(' + ')}**\n\n${EMOJIS.ERROR} Yanlış cevap!\nDoğru cevap: **${puzzle.answer}**`);
                
                sentMessage.edit({ embeds: [loseEmbed] });
                m.react('😢').catch(() => {});
            }
        });
        
        collector.on('end', (collected: any) => {
            if (collected.size === 0) {
                const timeoutEmbed = EmbedBuilder.from(embed)
                    .setColor('#FFA500')
                    .setDescription(`**${puzzle.emojis.join(' + ')}**\n\n${EMOJIS.CLOCK} Süre doldu!\nDoğru cevap: **${puzzle.answer}**`);
                
                sentMessage.edit({ embeds: [timeoutEmbed] }).catch(() => {});
            }
        });
    }
};