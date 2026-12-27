import { readdirSync, existsSync, statSync } from 'fs';
import path = require('path');

export = (client: any) => {
    // Config'den ayarları al - GÜVENLİ ERİŞİM
    const useSlashCommands = client.config?.settings?.useSlashCommands ?? true;
    const useMessageCommands = client.config?.settings?.useMessageCommands ?? true;

    console.log(`🔧 Ayarlar: Slash=${useSlashCommands}, Message=${useMessageCommands}`);

    // Slash komutlarını yükle (Özyinelemeli / Alt klasör destekli)
    if (useSlashCommands) {
        const slashBasePath = path.join(__dirname, '../commands/slash');
        
        function loadSlashCommands(dirPath: any) {
            if (!existsSync(dirPath)) return;
            const items = readdirSync(dirPath);
            for (const item of items) {
                const itemPath = path.join(dirPath, item);
                if (statSync(itemPath).isDirectory()) {
                    loadSlashCommands(itemPath);
                } else if (item.endsWith(path.extname(__filename))) {
                    try {
                        const command = require(itemPath);
                        if ('data' in command && 'execute' in command) {
                            client.slashCommands.set(command.data.name, command);
                            console.log(`✅ Slash komutu yüklendi: ${command.data.name}`);
                        } else {
                            console.log(`❌ Hata: ${item} slash komutu gerekli özelliklere sahip değil.`);
                        }
                    } catch (err: any) {
                        console.error(`❌ Slash komut yükleme hatası (${item}):`, err.message);
                    }
                }
            }
        }

        loadSlashCommands(slashBasePath);
    }

    // Message komutlarını yükle (Özyinelemeli / Alt klasör destekli)
    if (useMessageCommands) {
        const messageBasePath = path.join(__dirname, '../commands/message');

        function loadMessageCommands(dirPath: any) {
            if (!existsSync(dirPath)) return;
            const items = readdirSync(dirPath);
            for (const item of items) {
                const itemPath = path.join(dirPath, item);
                if (statSync(itemPath).isDirectory()) {
                    loadMessageCommands(itemPath);
                } else if (item.endsWith(path.extname(__filename))) {
                    try {
                        const commandModule = require(itemPath);
                        if (Array.isArray(commandModule)) {
                            for (const command of commandModule) {
                                if ('name' in command && 'execute' in command) {
                                    client.messageCommands.set(command.name, command);
                                    if (command.aliases && Array.isArray(command.aliases)) {
                                        command.aliases.forEach((alias: any) => client.messageCommands.set(alias, command));
                                    }
                                    console.log(`✅ Message komutu yüklendi: ${command.name}`);
                                }
                            }
                        } else if ('name' in commandModule && 'execute' in commandModule) {
                            client.messageCommands.set(commandModule.name, commandModule);
                            if (commandModule.aliases && Array.isArray(commandModule.aliases)) {
                                commandModule.aliases.forEach((alias: any) => client.messageCommands.set(alias, commandModule));
                            }
                            console.log(`✅ Message komutu yüklendi: ${commandModule.name}`);
                        } else {
                            console.log(`❌ Hata: ${item} message komutu gerekli özelliklere sahip değil.`);
                        }
                    } catch (err: any) {
                        console.error(`❌ Message komut yükleme hatası (${item}):`, err.message);
                    }
                }
            }
        }

        loadMessageCommands(messageBasePath);
    }

    console.log(`📊 ${client.slashCommands.size} slash, ${client.messageCommands.size} message komutu yüklendi.`);
};
