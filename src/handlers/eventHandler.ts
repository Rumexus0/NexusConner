import { readdirSync } from 'fs';
import path = require('path');

export = (client: any) => {
    const eventsPath = path.join(__dirname, '../events');
    const scriptExt = path.extname(__filename);
    const eventFiles = readdirSync(eventsPath).filter(file => file.endsWith(scriptExt));

    for (const file of eventFiles) {
        try {
            const event = require(path.join(eventsPath, file));
            if (event.once) {
                client.once(event.name, (...args: any[]) => event.execute(...args, client));
            } else {
                client.on(event.name, (...args: any[]) => event.execute(...args, client));
            }
            console.log(`✅ Event yüklendi: ${event.name}`);
        } catch (error: any) {
            console.error(`❌ ${file} eventi yüklenirken hata:`, error.message);
        }
    }
    
    console.log(`✅ Toplam ${eventFiles.length} event yüklendi`);
};