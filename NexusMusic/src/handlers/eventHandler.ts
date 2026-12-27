import { readdirSync } from 'fs';
import path = require('path');

export = (client: any) => {
    const eventsPath = path.join(__dirname, '../events');
    const eventFiles = readdirSync(eventsPath).filter(file => file.endsWith(path.extname(__filename)));

    for (const file of eventFiles) {
        const event = require(path.join(eventsPath, file));
        if (event.once) {
            client.once(event.name, (...args: any[]) => event.execute(...args));
        } else {
            client.on(event.name, (...args: any[]) => event.execute(...args));
        }
        console.log(`✅ Event yüklendi: ${event.name}`);
    }
};
