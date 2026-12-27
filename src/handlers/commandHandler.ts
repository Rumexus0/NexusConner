import { readdirSync, existsSync, statSync } from 'fs';
import path = require('path');
import fs = require('fs');

export = (client: any) => {
    // Config'den ayarları al - GÜVENLİ ERİŞİM
    const useSlashCommands = client.config?.settings?.useSlashCommands ?? true;
    const useMessageCommands = client.config?.settings?.useMessageCommands ?? true;

    console.log(`\n🔧 [SYSTEM] Komut Yükleme Ayarları: Slash=${useSlashCommands}, Message=${useMessageCommands}`);

    let totalSlashCommands = 0;
    let totalMessageCommands = 0;
    let slashErrors = 0;
    let messageErrors = 0;

    // Slash komutlarını yükle - KLASÖRLÜ YAPI
    if (useSlashCommands) {
        const slashBasePath = path.join(__dirname, '../commands/slash');
        
        let slashCategories: string[] = [];
        try {
            slashCategories = readdirSync(slashBasePath).filter(item => {
                const itemPath = path.join(slashBasePath, item);
                return existsSync(itemPath) && statSync(itemPath).isDirectory();
            });
        } catch (error: any) {
            console.log(`❌ [SLASH] Base path okunamadı: ${slashBasePath}`);
            slashErrors++;
        }
        
        console.log(`\n📁 [SLASH] Slash komutları yükleniyor...`);
        console.log(`📂 [SLASH] Base path: ${slashBasePath}`);
        console.log(`📂 [SLASH] Kategoriler: ${slashCategories.join(', ')}`);

        for (const category of slashCategories) {
            const categoryPath = path.join(slashBasePath, category);
            
            console.log(`\n🔍 [SLASH] "${category}" kategorisi kontrol ediliyor: ${categoryPath}`);
            
            // Klasör varlığını kontrol et
            if (!existsSync(categoryPath)) {
                console.log(`❌ [SLASH] Klasör bulunamadı: ${categoryPath}`);
                slashErrors++;
                continue;
            }

            try {
                const scriptExt = path.extname(__filename);
                const slashCommandFiles = readdirSync(categoryPath).filter(file => file.endsWith(scriptExt));
                
                if (slashCommandFiles.length === 0) {
                    console.log(`ℹ️ [SLASH] "${category}" klasöründe .js dosyası bulunamadı`);
                    continue;
                }

                console.log(`📄 [SLASH] "${category}" klasöründe ${slashCommandFiles.length} dosya bulundu`);

                for (const file of slashCommandFiles) {
                    try {
                        const filePath = path.join(categoryPath, file);
                        const command = require(filePath);
                        
                        if ('data' in command && 'execute' in command) {
                            client.slashCommands.set(command.data.name, command);
                            console.log(`✅ [SLASH] Komut yüklendi: ${category}/${command.data.name}`);
                            totalSlashCommands++;
                        } else {
                            console.log(`❌ [SLASH] Hata: "${file}" dosyası gerekli özelliklere sahip değil`);
                            slashErrors++;
                        }
                    } catch (fileError: any) {
                        console.log(`❌ [SLASH] Dosya yükleme hatası: ${file}`);
                        slashErrors++;
                    }
                }
            } catch (error: any) {
                console.log(`❌ [SLASH] Klasör okuma hatası: ${categoryPath}`);
                slashErrors++;
            }
        }
    }

    // Message komutlarını yükle - KLASÖRLÜ YAPI
    if (useMessageCommands) {
        const messageBasePath = path.join(__dirname, '../commands/message');
        
        // TÜM KLASÖRLERİ OTOMATİK BUL
        let messageCategories: string[] = [];
        try {
            messageCategories = readdirSync(messageBasePath).filter(item => {
                const itemPath = path.join(messageBasePath, item);
                return existsSync(itemPath) && statSync(itemPath).isDirectory();
            });
        } catch (error: any) {
            console.log(`❌ [MESSAGE] Base path okunamadı: ${messageBasePath}`);
            messageErrors++;
        }
        
        console.log(`\n📁 [MESSAGE] Message komutları yükleniyor...`);
        console.log(`📂 [MESSAGE] Base path: ${messageBasePath}`);
        console.log(`📂 [MESSAGE] Tüm klasörler: ${messageCategories.join(', ')}`);

        for (const category of messageCategories) {
            const categoryPath = path.join(messageBasePath, category);
            
            console.log(`\n🔍 [MESSAGE] "${category}" kategorisi kontrol ediliyor: ${categoryPath}`);
            
            // Klasör varlığını kontrol et
            if (!existsSync(categoryPath)) {
                console.log(`❌ [MESSAGE] Klasör bulunamadı: ${categoryPath}`);
                messageErrors++;
                continue;
            }

            try {
                const scriptExt = path.extname(__filename);
                const messageCommandFiles = readdirSync(categoryPath).filter(file => file.endsWith(scriptExt));
                
                if (messageCommandFiles.length === 0) {
                    console.log(`ℹ️ [MESSAGE] "${category}" klasöründe .js dosyası bulunamadı`);
                    
                    // Alt klasörleri de kontrol et (await kaldırıldı)
                    loadSubCategories(client, categoryPath, category);
                    continue;
                }

                console.log(`📄 [MESSAGE] "${category}" klasöründe ${messageCommandFiles.length} dosya bulundu`);

                for (const file of messageCommandFiles) {
                    try {
                        const filePath = path.join(categoryPath, file);
                        const commandModule = require(filePath);
                        
                        // Eğer dizi olarak export edilmişse (çoklu komut)
                        if (Array.isArray(commandModule)) {
                            console.log(`📦 [MESSAGE] "${file}" dosyası çoklu komut içeriyor (${commandModule.length} komut)`);
                            
                            for (const command of commandModule) {
                                if ('name' in command && 'execute' in command) {
                                    client.messageCommands.set(command.name, command);
                                    if (command.aliases && Array.isArray(command.aliases)) {
                                        command.aliases.forEach((alias: any) => client.messageCommands.set(alias, command));
                                    }
                                    console.log(`✅ [MESSAGE] Komut yüklendi: ${category}/${command.name}`);
                                    totalMessageCommands++;
                                } else {
                                    console.log(`❌ [MESSAGE] Hata: Çoklu komut dosyasında gerekli özellikler eksik`);
                                    messageErrors++;
                                }
                            }
                        } 
                        // Tekil komut ise
                        else if ('name' in commandModule && 'execute' in commandModule) {
                            client.messageCommands.set(commandModule.name, commandModule);
                            if (commandModule.aliases && Array.isArray(commandModule.aliases)) {
                                commandModule.aliases.forEach((alias: any) => client.messageCommands.set(alias, commandModule));
                            }
                            console.log(`✅ [MESSAGE] Komut yüklendi: ${category}/${commandModule.name}`);
                            totalMessageCommands++;
                        } else {
                            console.log(`❌ [MESSAGE] Hata: "${file}" dosyası gerekli özelliklere sahip değil`);
                            messageErrors++;
                        }
                    } catch (fileError: any) {
                        console.log(`❌ [MESSAGE] Dosya yükleme hatası: ${file} - ${fileError.message}`);
                        messageErrors++;
                    }
                }
                
                // Bu kategori içindeki alt klasörleri de kontrol et (await kaldırıldı)
                loadSubCategories(client, categoryPath, category);
                
            } catch (error: any) {
                console.log(`❌ [MESSAGE] Klasör okuma hatası: ${categoryPath} - ${error.message}`);
                messageErrors++;
            }
        }
    }

    // Özet raporu
    console.log(`\n📊 [SYSTEM] KOMUT YÜKLEME ÖZETİ:`);
    console.log(`✅ [SLASH] Başarılı: ${totalSlashCommands} komut`);
    console.log(`✅ [MESSAGE] Başarılı: ${totalMessageCommands} komut`);
    console.log(`❌ [SLASH] Hatalar: ${slashErrors}`);
    console.log(`❌ [MESSAGE] Hatalar: ${messageErrors}`);
    console.log(`📁 [SLASH] Toplam slash komutu: ${client.slashCommands.size}`);
    console.log(`📁 [MESSAGE] Toplam message komutu: ${client.messageCommands.size}`);
    
    // Yüklü komutları listele
    console.log(`\n📋 [MESSAGE] Yüklü komutlar:`);
    client.messageCommands.forEach((cmd: any, name: any) => {
        console.log(`   • ${name} (${cmd.category || 'Kategorisiz'})`);
    });
    
    if (slashErrors > 0 || messageErrors > 0) {
        console.log(`\n⚠️ [SYSTEM] BAZI KOMPONENTLER YÜKLENEMEDİ!`);
    } else {
        console.log(`\n🎉 [SYSTEM] TÜM KOMPONENTLER BAŞARIYLA YÜKLENDİ!`);
    }
    
    console.log(`\n🚀 [SYSTEM] Bot komut yükleme işlemi tamamlandı\n`);
};

// ALT KLASÖRLERİ YÜKLEME FONKSİYONU (ASYNC DEĞİL)
function loadSubCategories(client: any, basePath: any, parentCategory: any) {
    try {
        const items = readdirSync(basePath);
        
        for (const item of items) {
            const itemPath = path.join(basePath, item);
            const stat = statSync(itemPath);
            
            if (stat.isDirectory()) {
                console.log(`\n🔍 [MESSAGE] "${parentCategory}/${item}" alt kategorisi kontrol ediliyor: ${itemPath}`);
                
                const scriptExt = path.extname(__filename);
                const subFiles = readdirSync(itemPath).filter(file => file.endsWith(scriptExt));
                
                if (subFiles.length === 0) {
                    console.log(`ℹ️ [MESSAGE] "${parentCategory}/${item}" klasöründe .js dosyası bulunamadı`);
                    continue;
                }
                
                console.log(`📄 [MESSAGE] "${parentCategory}/${item}" klasöründe ${subFiles.length} dosya bulundu`);
                
                for (const file of subFiles) {
                    try {
                        const filePath = path.join(itemPath, file);
                        const commandModule = require(filePath);
                        
                        if (Array.isArray(commandModule)) {
                            for (const command of commandModule) {
                                if ('name' in command && 'execute' in command) {
                                    client.messageCommands.set(command.name, command);
                                    if (command.aliases && Array.isArray(command.aliases)) {
                                        command.aliases.forEach((alias: any) => client.messageCommands.set(alias, command));
                                    }
                                    console.log(`✅ [MESSAGE] Komut yüklendi: ${parentCategory}/${item}/${command.name}`);
                                }
                            }
                        } else if ('name' in commandModule && 'execute' in commandModule) {
                            client.messageCommands.set(commandModule.name, commandModule);
                            if (commandModule.aliases && Array.isArray(commandModule.aliases)) {
                                commandModule.aliases.forEach((alias: any) => client.messageCommands.set(alias, commandModule));
                            }
                            console.log(`✅ [MESSAGE] Komut yüklendi: ${parentCategory}/${item}/${commandModule.name}`);
                        }
                    } catch (fileError: any) {
                        console.log(`❌ [MESSAGE] Alt klasör dosya hatası: ${parentCategory}/${item}/${file}`);
                    }
                }
            }
        }
    } catch (error: any) {
        console.log(`❌ [MESSAGE] Alt klasör okuma hatası: ${basePath}`);
    }
}