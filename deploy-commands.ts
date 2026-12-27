import { REST, Routes } from 'discord.js';
import fs = require('fs');
import path = require('path');
require('dotenv').config();

const commands = [];

// Slash komutlarını topla
const slashBasePath = path.join(process.cwd(), 'dist', 'commands', 'slash');
const categories = fs.readdirSync(slashBasePath).filter(f => fs.statSync(path.join(slashBasePath, f)).isDirectory());

for (const category of categories) {
    const categoryPath = path.join(slashBasePath, category);

    const files = fs.readdirSync(categoryPath).filter(f => f.endsWith('.js'));
    for (const file of files) {
        try {
            const command = require(path.join(categoryPath, file));
            if (command.data) {
                commands.push(command.data.toJSON());
                console.log(`✅ Yüklendi: ${file}`);
            }
        } catch (e) {
            console.error(`❌ Hata: ${file} — ${e.message}`);
        }
    }
}

console.log(`\n📦 Toplam ${commands.length} komut bulundu.`);

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
    try {
        console.log('🔄 Slash komutları kayıt ediliyor...');

        // Global kayıt (tüm sunucularda geçerli, 1 saat sürebilir)
        const clientId = process.env.CLIENT_ID;
        if (!clientId) {
            console.error('❌ CLIENT_ID .env dosyasında tanımlı değil!');
            console.log('💡 .env dosyanıza CLIENT_ID=BOT_ID şeklinde ekleyin.');
            process.exit(1);
        }

        const data = await rest.put(
            Routes.applicationCommands(clientId),
            { body: commands }
        );

        console.log(`✅ ${data.length} slash komut başarıyla kayıt edildi!`);
    } catch (error) {
        console.error('❌ Kayıt hatası:', error);
    }
})();
