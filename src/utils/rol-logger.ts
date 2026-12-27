import fs = require('fs');
import path = require('path');

interface RolLogEntry {
    userId: string;
    action: string;
    roleName: string;
    roleId: string;
    moderatorId: string;
    moderatorName: string;
    guildId: string;
    timestamp: string;
    date: string;
}

class RolLogger {
    logDir: string;

    constructor() {
        this.logDir = path.join(process.cwd(), 'data', 'rol-log');
        this.ensureLogDirectory();
    }

    ensureLogDirectory() {
        if (!fs.existsSync(this.logDir)) {
            fs.mkdirSync(this.logDir, { recursive: true });
        }
    }

    log(userId: string, action: string, roleName: string, roleId: string, moderatorId: string, moderatorName: string, guildId: string): void {
        try {
            const logFile = path.join(this.logDir, `${userId}.json`);
            
            let logs: RolLogEntry[] = [];
            if (fs.existsSync(logFile)) {
                const data = fs.readFileSync(logFile, 'utf8');
                logs = JSON.parse(data);
            }

            const logEntry = {
                userId,
                action, // 'add' veya 'remove'
                roleName,
                roleId,
                moderatorId,
                moderatorName,
                guildId,
                timestamp: new Date().toISOString(),
                date: new Date().toLocaleDateString('tr-TR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                })
            };

            logs.unshift(logEntry); // En yeni en başa

            // Son 50 log'u sakla
            if (logs.length > 50) {
                logs = logs.slice(0, 50);
            }

            fs.writeFileSync(logFile, JSON.stringify(logs, null, 2));
            console.log(`📝 Rol log kaydedildi: ${moderatorName} -> ${action} ${roleName} to ${userId}`);
            
        } catch (error) {
            console.error('Rol log kaydı hatası:', error);
        }
    }

    getLogs(userId: string): RolLogEntry[] {
        try {
            const logFile = path.join(this.logDir, `${userId}.json`);
            
            if (!fs.existsSync(logFile)) {
                return [];
            }

            const data = fs.readFileSync(logFile, 'utf8');
            return JSON.parse(data);
            
        } catch (error) {
            console.error('Rol log okuma hatası:', error);
            return [];
        }
    }
}

export = new RolLogger();