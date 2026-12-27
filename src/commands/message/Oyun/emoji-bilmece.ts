import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'emoji-bilmece',
    description: 'Emoji bilmece oyunu',
    category: 'Eğlence',
    
    async execute(message: any, args: any) {
        const puzzles = [
            { emojis: ['🐝', '🍯'], answer: 'balarısı', hint: 'Bir hayvan ve bir yiyecek' },
            { emojis: [`${EMOJIS.getEmoji('FIRE')}`, '🌊'], answer: 'ateş ve su', hint: 'İki zıt element' },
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
            { emojis: [`${EMOJIS.getEmoji('SEARCH')}`, '🐟'], answer: 'kayıp balık nemo', hint: 'Balığını arayan bir baba' },
            { emojis: ['🦁', '<:kral:1522213023266246666>'], answer: 'aslan kral', hint: 'Ormanın hükümdarı olan kedi' },
            { emojis: [`${EMOJIS.getEmoji('BOLT')}`, '👦', '👓'], answer: 'harry potter', hint: 'Büyücü bir çocuk' },
            { emojis: ['🦖', '🏞️'], answer: 'jurassic park', hint: 'Dinozorların olduğu bir park' },
            { emojis: ['👽', '🚲', '🌕'], answer: 'et', hint: 'Uzaylı ve bisikletli çocuk' },
            { emojis: ['👦', '🍫', '🏭'], answer: 'charlie ve çikolata fabrikası', hint: 'Tatlılarla dolu bir yer' },
            { emojis: ['🎈', `${EMOJIS.getEmoji('HOME')}`, '👴'], answer: 'yukarı bak', hint: 'Uçan bir ev ve yaşlı adam' },
            { emojis: ['🚗', `${EMOJIS.getEmoji('BOLT')}`], answer: 'şimşek mcqueen', hint: 'Hızlı bir araba' },
            { emojis: ['❄️', '👸'], answer: 'karlar ülkesi', hint: 'Buz gücü olan bir prenses' },
            { emojis: ['🐰', '👮‍♀️'], answer: 'zootropolis', hint: 'Hayvanların yaşadığı bir şehir ve tavşan polis' },
            { emojis: ['👧', '🌸', '🐉'], answer: 'mulan', hint: 'Savaşçı bir Çinli kız' },
            { emojis: ['🧜‍♀️', '🦀'], answer: 'küçük deniz kızı', hint: 'Denizaltında yaşayan bir prenses' },
            { emojis: ['🧚‍♀️', `${EMOJIS.getEmoji('SPARKLE')}`], answer: 'tinkerbell', hint: 'Uçabilen küçük bir peri' },
            { emojis: ['🧞‍♂️', '🪔'], answer: 'alaaddin', hint: 'Sihirli bir lamba' },
            { emojis: ['🐻', '🍯'], answer: 'winnie the pooh', hint: 'Bal seven bir ayı' },
            { emojis: ['👦', '🐺', `${EMOJIS.getEmoji('BOOK')}`], answer: 'orman çocuğu', hint: 'Kurtlarla büyüyen bir çocuk' },
            { emojis: ['👧', '🌪️', '👠'], answer: 'oz büyücüsü', hint: 'Kırmızı ayakkabılar ve bir kasırga' },
            { emojis: ['🏴‍☠️', '🚢', '⚓'], answer: 'karayip korsanları', hint: 'Korsanların maceraları' },
            { emojis: ['🕵️‍♂️', `${EMOJIS.getEmoji('SEARCH')}`], answer: 'sherlock holmes', hint: 'Ünlü bir dedektif' },
            { emojis: ['👨‍🚀', '🌌'], answer: 'yıldızlararası', hint: 'Uzayda geçen bir film' },
            { emojis: ['🗡️', `${EMOJIS.getEmoji('SHIELD')}`, '🐉'], answer: 'yüzüklerin efendisi', hint: 'Orta Dünya macerası' },
            { emojis: ['🛸', '⚔️'], answer: 'star wars', hint: 'Işın kılıçları ve uzay savaşları' },
            { emojis: ['🦸‍♂️', `${EMOJIS.getEmoji('DOT_RED')}`], answer: 'superman', hint: 'Kırmızı pelerinli kahraman' },
            { emojis: [`${EMOJIS.getEmoji('SHIELD')}`, '🇺🇸'], answer: 'kaptan amerika', hint: 'Kalkanlı bir asker' },
            { emojis: [`${EMOJIS.getEmoji('HAMMER')}`, `${EMOJIS.getEmoji('BOLT')}`], answer: 'thor', hint: 'Şimşek tanrısı' },
            { emojis: [`${EMOJIS.getEmoji('BOT')}`, `${EMOJIS.getEmoji('DOT_RED')}`, `${EMOJIS.getEmoji('DOT_YELLOW')}`], answer: 'iron man', hint: 'Zırhlı bir milyarder' },
            { emojis: [`${EMOJIS.getEmoji('DOT_GREEN')}`, '😡'], answer: 'hulk', hint: 'Yeşil ve öfkeli' },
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