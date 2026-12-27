import { EmbedBuilder } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');

export = {
    name: 'mat',
    description: '🔢 Matematik işlemleri yapar',
    category: 'Eğlence',
    aliases: ['math', 'hesap', 'calculator'],
    usage: `.mat <işlem> <sayılar>`,
    cooldown: 3,

    async execute(message: any, args: any) {
        try {
            if (args.length === 0) {
                return this.showHelp(message);
            }

            const operation = args[0].toLowerCase();
            const values = args.slice(1);

            switch (operation) {
                case '+':
                case 'topla':
                case 'add':
                    return this.add(message, values);
                
                case '-':
                case 'çıkar':
                case 'subtract':
                    return this.subtract(message, values);
                
                case '*':
                case 'x':
                case 'çarp':
                case 'multiply':
                    return this.multiply(message, values);
                
                case '/':
                case 'böl':
                case 'divide':
                    return this.divide(message, values);
                
                case '^':
                case 'üs':
                case 'power':
                    return this.power(message, values);
                
                case '√':
                case 'kök':
                case 'sqrt':
                    return this.sqrt(message, values);
                
                case 'ort':
                case 'ortalama':
                case 'average':
                    return this.average(message, values);
                
                case '!':
                case 'faktöriyel':
                case 'factorial':
                    return this.factorial(message, values);
                
                case '=':
                case 'hesapla':
                case 'calculate':
                    return this.calculate(message, values);
                
                case 'yardım':
                case 'help':
                case '?':
                    return this.showHelp(message);
                
                default:
                    return this.calculate(message, args);
            }

        } catch (error: any) {
            console.error('Mat komutu hatası:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Hesaplama Hatası')
                .setDescription('İşlem yapılırken bir hata oluştu.')
                .setFooter({ text: 'Geçerli bir matematik ifadesi girin' });

            message.reply({ embeds: [errorEmbed] });
        }
    },

    // Yardım mesajı (Sembollü)
    showHelp(message: any) {
        const helpEmbed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('🧮 Matematik Komutları')
            .setDescription(`**\`${message.prefix || '.'}mat\`** komutu ile matematik işlemleri yapabilirsiniz.`)
            .addFields(
                {
                    name: `${EMOJIS.LIST} Temel İşlemler`,
                    value: [
                        `\`${message.prefix || '.'}mat + 5 3\` → 5 + 3`,
                        `\`${message.prefix || '.'}mat - 10 4\` → 10 - 4`,
                        `\`${message.prefix || '.'}mat * 6 7\` → 6 × 7`,
                        `\`${message.prefix || '.'}mat / 15 3\` → 15 ÷ 3`,
                        `\`${message.prefix || '.'}mat ^ 2 3\` → 2³ = 8`,
                        `\`${message.prefix || '.'}mat √ 16\` → √16 = 4`
                    ].join('\n'),
                    inline: false
                },
                {
                    name: `${EMOJIS.CHART} İleri İşlemler`,
                    value: [
                        `\`${message.prefix || '.'}mat ort 10 20 30\` → Ortalama: 20`,
                        `\`${message.prefix || '.'}mat ! 5\` → 5! = 120`,
                        `\`${message.prefix || '.'}mat = 2*(3+4)\` → 14`,
                        `\`${message.prefix || '.'}mat = sin(45)\` → 0.7071`,
                        `\`${message.prefix || '.'}mat = log(100)\` → 2`,
                    ].join('\n'),
                    inline: false
                },
                {
                    name: `${EMOJIS.TARGET} Direkt Hesaplama`,
                    value: [
                        `\`${message.prefix || '.'}mat 2+2*3\` → 8`,
                        `\`${message.prefix || '.'}mat sqrt(25)+5\` → 10`,
                        `\`${message.prefix || '.'}mat pi*5^2\` → 78.5398`,
                        `\`${message.prefix || '.'}mat 10!\` → 3628800`,
                    ].join('\n'),
                    inline: false
                },
                {
                    name: '<:nc_numbers:1586817910767362118> Sembol Tablosu',
                    value: [
                        '`+` → Toplama',
                        '`-` → Çıkarma',
                        '`*` veya `x` → Çarpma',
                        '`/` → Bölme',
                        '`^` → Üs Alma',
                        '`√` → Karekök',
                        '`!` → Faktöriyel',
                        '`=` → Genel Hesaplama',
                        '`ort` → Ortalama'
                    ].join('\n'),
                    inline: false
                }
            )
            .setFooter({ 
                text: `${message.guild.name} • Matematik Botu`,
                iconURL: message.guild.iconURL({ dynamic: true }) 
            })
            .setTimestamp();

        message.reply({ embeds: [helpEmbed] });
    },

    // Toplama (+)
    async add(message: any, values: any) {
        if (values.length < 2) {
            return message.reply(`${EMOJIS.ERROR} En az iki sayı girmelisiniz!\n**Örnek:** \`${message.prefix || '.'}mat + 5 3\``);
        }

        const numbers = values.map((v: any) => parseFloat(v));
        if (numbers.some(isNaN)) {
            return message.reply(`${EMOJIS.ERROR} Geçerli sayılar girin!`);
        }

        const result = numbers.reduce((a: any, b: any) => a + b, 0);
        
        const embed = new EmbedBuilder()
            .setColor(0x57F287)
            .setTitle('➕ Toplama İşlemi')
            .setDescription(`**${numbers.join(' + ')} = ${result}**`)
            .addFields(
                { name: '🔢 Sayılar', value: numbers.join(', '), inline: true },
                { name: `${EMOJIS.CHART} Adet`, value: numbers.length.toString(), inline: true },
                { name: `${EMOJIS.TARGET} Sonuç`, value: result.toString(), inline: true }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: 'Toplama işlemi tamamlandı' });

        message.reply({ embeds: [embed] });
    },

    // Çıkarma (-)
    async subtract(message: any, values: any) {
        if (values.length < 2) {
            return message.reply(`${EMOJIS.ERROR} En az iki sayı girmelisiniz!\n**Örnek:** \`` + (message.prefix || '.') + 'mat - 10 4`');
        }

        const numbers = values.map((v: any) => parseFloat(v));
        if (numbers.some(isNaN)) {
            return message.reply(`${EMOJIS.ERROR} Geçerli sayılar girin!`);
        }

        const result = numbers.reduce((a: any, b: any) => a - b);
        
        const embed = new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle('➖ Çıkarma İşlemi')
            .setDescription(`**${numbers.join(' - ')} = ${result}**`)
            .addFields(
                { name: '🔢 Sayılar', value: numbers.join(', '), inline: true },
                { name: `${EMOJIS.CHART} İlk Sayı`, value: numbers[0].toString(), inline: true },
                { name: `${EMOJIS.TARGET} Sonuç`, value: result.toString(), inline: true }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: 'Çıkarma işlemi tamamlandı' });

        message.reply({ embeds: [embed] });
    },

    // Çarpma (* veya x)
    async multiply(message: any, values: any) {
        if (values.length < 2) {
            return message.reply(`${EMOJIS.ERROR} En az iki sayı girmelisiniz!\n**Örnek:** \`' + (message.prefix || '.') + 'mat * 6 7\``);
        }

        const numbers = values.map((v: any) => parseFloat(v));
        if (numbers.some(isNaN)) {
            return message.reply(`${EMOJIS.ERROR} Geçerli sayılar girin!`);
        }

        const result = numbers.reduce((a: any, b: any) => a * b, 1);
        
        const embed = new EmbedBuilder()
            .setColor(0xEB459E)
            .setTitle('✖️ Çarpma İşlemi')
            .setDescription(`**${numbers.join(' × ')} = ${result}**`)
            .addFields(
                { name: '🔢 Sayılar', value: numbers.join(', '), inline: true },
                { name: `${EMOJIS.CHART} Çarpan Sayısı`, value: numbers.length.toString(), inline: true },
                { name: `${EMOJIS.TARGET} Sonuç`, value: result.toString(), inline: true }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: 'Çarpma işlemi tamamlandı' });

        message.reply({ embeds: [embed] });
    },

    // Bölme (/)
    async divide(message: any, values: any) {
        if (values.length < 2) {
            return message.reply(`${EMOJIS.ERROR} En az iki sayı girmelisiniz!\n**Örnek:** \`' + (message.prefix || '.') + 'mat / 15 3\``);
        }

        const numbers = values.map((v: any) => parseFloat(v));
        if (numbers.some(isNaN)) {
            return message.reply(`${EMOJIS.ERROR} Geçerli sayılar girin!`);
        }

        if (numbers.slice(1).some((n: any) => n === 0)) {
            return message.reply(`${EMOJIS.ERROR} Sıfıra bölme yapılamaz!`);
        }

        const result = numbers.reduce((a: any, b: any) => a / b);
        
        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('➗ Bölme İşlemi')
            .setDescription(`**${numbers.join(' ÷ ')} = ${result.toFixed(4)}**`)
            .addFields(
                { name: '🔢 Sayılar', value: numbers.join(', '), inline: true },
                { name: `${EMOJIS.CHART} Bölünen`, value: numbers[0].toString(), inline: true },
                { name: `${EMOJIS.TARGET} Sonuç`, value: result.toFixed(6), inline: true }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: 'Bölme işlemi tamamlandı' });

        message.reply({ embeds: [embed] });
    },

    // Üs Alma (^)
    async power(message: any, values: any) {
        if (values.length < 2) {
            return message.reply(`${EMOJIS.ERROR} Taban ve üs değeri girin!\n**Örnek:** \`' + (message.prefix || '.') + 'mat ^ 2 3\``);
        }

        const base = parseFloat(values[0]);
        const exponent = parseFloat(values[1]);

        if (isNaN(base) || isNaN(exponent)) {
            return message.reply(`${EMOJIS.ERROR} Geçerli sayılar girin!`);
        }

        const result = Math.pow(base, exponent);
        
        const embed = new EmbedBuilder()
            .setColor(0x57F287)
            .setTitle('🔢 Üs Alma İşlemi')
            .setDescription(`**${base} ^ ${exponent} = ${result}**`)
            .addFields(
                { name: `${EMOJIS.TARGET} Taban`, value: base.toString(), inline: true },
                { name: `${EMOJIS.BOLT} Üs`, value: exponent.toString(), inline: true },
                { name: `${EMOJIS.CHART} Sonuç`, value: result.toString(), inline: true }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: 'Üs alma işlemi tamamlandı' });

        message.reply({ embeds: [embed] });
    },

    // Karekök (√)
    async sqrt(message: any, values: any) {
        if (values.length === 0) {
            return message.reply(`${EMOJIS.ERROR} Bir sayı girin!\n**Örnek:** \`' + (message.prefix || '.') + 'mat √ 16\``);
        }

        const number = parseFloat(values[0]);

        if (isNaN(number)) {
            return message.reply(`${EMOJIS.ERROR} Geçerli bir sayı girin!`);
        }

        if (number < 0) {
            return message.reply(`${EMOJIS.ERROR} Negatif sayıların karekökü alınamaz!`);
        }

        const result = Math.sqrt(number);
        
        const embed = new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle('√ Karekök İşlemi')
            .setDescription(`**√${number} = ${result.toFixed(4)}**`)
            .addFields(
                { name: '🔢 Sayı', value: number.toString(), inline: true },
                { name: `${EMOJIS.TARGET} Sonuç`, value: result.toFixed(6), inline: true },
                { name: `${EMOJIS.CHART} Tam Değer`, value: result.toString(), inline: true }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: 'Karekök işlemi tamamlandı' });

        message.reply({ embeds: [embed] });
    },

    // Ortalama (ort)
    async average(message: any, values: any) {
        if (values.length === 0) {
            return message.reply(`${EMOJIS.ERROR} En az bir sayı girin!\n**Örnek:** \`' + (message.prefix || '.') + 'mat ort 10 20 30\``);
        }

        const numbers = values.map((v: any) => parseFloat(v));
        if (numbers.some(isNaN)) {
            return message.reply(`${EMOJIS.ERROR} Geçerli sayılar girin!`);
        }

        const sum = numbers.reduce((a: any, b: any) => a + b, 0);
        const average = sum / numbers.length;
        
        const embed = new EmbedBuilder()
            .setColor(0xEB459E)
            .setTitle('📊 Ortalama Hesaplama')
            .setDescription(`**Sayılar:** ${numbers.join(', ')}\n**Ortalama:** ${average.toFixed(2)}`)
            .addFields(
                { name: '🔢 Sayı Adeti', value: numbers.length.toString(), inline: true },
                { name: '➕ Toplam', value: sum.toString(), inline: true },
                { name: `${EMOJIS.TARGET} Ortalama`, value: average.toFixed(4), inline: true }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: `Ortalama: ${average.toFixed(2)}` });

        message.reply({ embeds: [embed] });
    },

    // Faktöriyel (!)
    async factorial(message: any, values: any) {
        if (values.length === 0) {
            return message.reply(`${EMOJIS.ERROR} Bir sayı girin!\n**Örnek:** \`' + (message.prefix || '.') + 'mat ! 5\``);
        }

        const number = parseInt(values[0]);

        if (isNaN(number) || number < 0) {
            return message.reply(`${EMOJIS.ERROR} Geçerli bir pozitif tam sayı girin!`);
        }

        if (number > 100) {
            return message.reply(`${EMOJIS.ERROR} Sayı çok büyük! (max: 100)`);
        }

        function factorial(n: any) {
            let result = 1n;
            for (let i = 2n; i <= n; i++) {
                result *= i;
            }
            return result;
        }

        const result = factorial(BigInt(number));
        
        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('❗ Faktöriyel Hesaplama')
            .setDescription(`**${number}! = ${result}**`)
            .addFields(
                { name: '🔢 Sayı', value: number.toString(), inline: true },
                { name: `${EMOJIS.CHART} Basamak Sayısı`, value: result.toString().length.toString(), inline: true },
                { name: `${EMOJIS.TARGET} İlk 20 Karakter`, value: result.toString().substring(0, 20) + '...', inline: false }
            )
            .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
            .setFooter({ text: 'Faktöriyel hesaplaması tamamlandı' });

        message.reply({ embeds: [embed] });
    },

    // Genel Hesaplama (=)
    async calculate(message: any, values: any) {
        if (values.length === 0) {
            return message.reply(`${EMOJIS.ERROR} Bir matematik ifadesi girin!\n**Örnek:** \`' + (message.prefix || '.') + 'mat = 2*(3+4)\``);
        }

        const expression = values.join(' ');
        
        try {
            // Basit matematik değerlendirme
            let result;
            
            // Faktöriyel kontrolü
            if (expression.includes('!') && !expression.includes('!=')) {
                const num = parseInt(expression.replace('!', '').trim());
                if (!isNaN(num) && num >= 0 && num <= 100) {
                    function fact(n: any) {
                        let r = 1n;
                        for (let i = 2n; i <= n; i++) r *= i;
                        return r;
                    }
                    result = fact(BigInt(num)).toString();
                }
            } else {
                // Güvenli matematik değerlendirme (eval yerine mathjs)
                const safeExpr = expression
                    .replace(/[^0-9+\-*/().\s√^!]/g, '')
                    .replace(/√/g, 'sqrt');

                if (/^[0-9+\-*/().\ssqrt^!]+$/.test(safeExpr)) {
                    const { evaluate } = require('mathjs');
                    result = evaluate(safeExpr);
                } else {
                    throw new Error('Geçersiz matematik ifadesi');
                }
            }

            if (result === undefined) {
                throw new Error('Hesaplama başarısız');
            }
            
            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle('🧮 Matematik Hesaplama')
                .setDescription(`**\`${expression}\` = ${result}**`)
                .addFields(
                    { name: `${EMOJIS.EDIT} İfade`, value: `\`${expression}\``, inline: false },
                    { name: `${EMOJIS.TARGET} Sonuç`, value: result.toString(), inline: true },
                    { name: '🔢 Tür', value: typeof result, inline: true }
                )
                .setThumbnail('https://cdn.discordapp.com/emojis/993970217137905754.png')
                .setFooter({ text: `Hesaplama başarılı • ${new Date().toLocaleTimeString('tr-TR')}` });

            message.reply({ embeds: [embed] });
        } catch (error: any) {
            const errorEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('❌ Hesaplama Hatası')
                .setDescription('Matematik ifadesi geçersiz!')
                .addFields(
                    { name: `${EMOJIS.EDIT} İfade`, value: `\`${expression}\``, inline: false },
                    { name: `${EMOJIS.SETTINGS} Hata`, value: error.message, inline: false }
                )
                .setFooter({ text: 'Geçerli bir matematik ifadesi girin' });

            message.reply({ embeds: [errorEmbed] });
        }
    }
};