import Database = require('better-sqlite3');
import path = require('path');
import fs = require('fs');
import EMOJIS = require('../utils/emojis');

class TicketHandler {
    static instance: TicketHandler;
    db!: any;
    constructor() {
        if (TicketHandler.instance) {
            return TicketHandler.instance;
        }

        const localDataDir = path.join(__dirname, '../data');
        const dataDir = fs.existsSync(localDataDir) ? localDataDir : path.join(process.cwd(), 'src', 'data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        const dbPath = path.join(dataDir, 'tickets.db');
        this.db = new Database(dbPath);

        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');
        this.db.pragma('foreign_keys = ON');

        console.log('🎫 Ticket veritabanına bağlandı');
        this.init();

        TicketHandler.instance = this;
    }

    init() {
        try {
            // ═══════════════════════════════════════════
            // 1. TICKET PANELLERİ TABLOSU
            // Sunucuda kurulan ticket panellerinin ayarları
            // ═══════════════════════════════════════════
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ticket_panels (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    channel_id TEXT NOT NULL,
                    message_id TEXT,
                    panel_name TEXT NOT NULL DEFAULT 'Destek',
                    panel_description TEXT DEFAULT 'Destek talebi oluşturmak için aşağıdaki menüden bir kategori seçin.',
                    panel_color TEXT DEFAULT '#5865F2',
                    panel_image TEXT,
                    panel_thumbnail TEXT,
                    category_id TEXT,
                    log_channel_id TEXT,
                    transcript_channel_id TEXT,
                    staff_role_id TEXT,
                    max_open_tickets INTEGER DEFAULT 1,
                    naming_scheme TEXT DEFAULT 'ticket-{number}',
                    welcome_message TEXT DEFAULT 'Merhaba {user}! Destek talebiniz oluşturuldu. Lütfen sorununuzu detaylı bir şekilde açıklayın.',
                    close_confirmation BOOLEAN DEFAULT true,
                    auto_close_hours INTEGER DEFAULT 0,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // ═══════════════════════════════════════════
            // 2. TICKET KATEGORİLERİ TABLOSU
            // Her panel altında birden fazla kategori olabilir
            // ═══════════════════════════════════════════
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ticket_categories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    panel_id INTEGER NOT NULL,
                    guild_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    description TEXT,
                    emoji TEXT DEFAULT '${EMOJIS.getEmoji('INBOX')}',
                    staff_role_id TEXT,
                    category_channel_id TEXT,
                    naming_scheme TEXT,
                    welcome_message TEXT,
                    priority TEXT DEFAULT 'normal',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (panel_id) REFERENCES ticket_panels(id) ON DELETE CASCADE
                )
            `).run();

            // ═══════════════════════════════════════════
            // 3. TICKET'LAR TABLOSU
            // Açılan her ticket'ın kaydı
            // ═══════════════════════════════════════════
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS tickets (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    channel_id TEXT UNIQUE,
                    user_id TEXT NOT NULL,
                    panel_id INTEGER,
                    category_id INTEGER,
                    ticket_number INTEGER NOT NULL,
                    status TEXT DEFAULT 'open',
                    priority TEXT DEFAULT 'normal',
                    subject TEXT,
                    claimed_by TEXT,
                    claimed_at DATETIME,
                    closed_by TEXT,
                    closed_at DATETIME,
                    close_reason TEXT,
                    reopened_count INTEGER DEFAULT 0,
                    feedback_rating INTEGER,
                    feedback_comment TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (panel_id) REFERENCES ticket_panels(id) ON DELETE SET NULL,
                    FOREIGN KEY (category_id) REFERENCES ticket_categories(id) ON DELETE SET NULL
                )
            `).run();

            // ═══════════════════════════════════════════
            // 4. TICKET KATILIMCILARI TABLOSU
            // Ticket'a eklenen ekstra kullanıcılar
            // ═══════════════════════════════════════════
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ticket_participants (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ticket_id INTEGER NOT NULL,
                    user_id TEXT NOT NULL,
                    added_by TEXT NOT NULL,
                    added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
                    UNIQUE(ticket_id, user_id)
                )
            `).run();

            // ═══════════════════════════════════════════
            // 5. TICKET MESAJ KAYITLARI (TRANSCRIPT)
            // Kapatılan ticket'ların mesaj geçmişi
            // ═══════════════════════════════════════════
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ticket_messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ticket_id INTEGER NOT NULL,
                    user_id TEXT NOT NULL,
                    username TEXT NOT NULL,
                    content TEXT,
                    attachments TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
                )
            `).run();

            // ═══════════════════════════════════════════
            // 6. TICKET SAYAÇ TABLOSU
            // Sunucu başına ticket numarası takibi
            // ═══════════════════════════════════════════
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ticket_counters (
                    guild_id TEXT PRIMARY KEY,
                    counter INTEGER DEFAULT 0
                )
            `).run();

            // ═══════════════════════════════════════════
            // 7. TICKET KARA LİSTE TABLOSU
            // Ticket açması engellenen kullanıcılar
            // ═══════════════════════════════════════════
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ticket_blacklist (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    reason TEXT,
                    added_by TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(guild_id, user_id)
                )
            `).run();

            // ═══════════════════════════════════════════
            // INDEX'LER
            // ═══════════════════════════════════════════
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_tickets_guild ON tickets (guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_tickets_user ON tickets (user_id, guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets (status, guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_tickets_channel ON tickets (channel_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages (ticket_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_ticket_panels_guild ON ticket_panels (guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_ticket_categories_panel ON ticket_categories (panel_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_ticket_blacklist_guild ON ticket_blacklist (guild_id, user_id)`).run();

            console.log('✅ Ticket tabloları ve indexler oluşturuldu.');

        } catch (error) {
            console.error('❌ Ticket tablo oluşturma hatası:', error);
            throw error;
        }
    }

    // ═══════════════════════════════════════════════════════════
    // PANEL METODLARI
    // ═══════════════════════════════════════════════════════════

    createPanel(guildId: any, channelId: any, options: any = {}) {
        const stmt = this.db.prepare(`
            INSERT INTO ticket_panels 
            (guild_id, channel_id, panel_name, panel_description, panel_color, panel_image, panel_thumbnail,
             category_id, log_channel_id, transcript_channel_id, staff_role_id, max_open_tickets,
             naming_scheme, welcome_message, close_confirmation, auto_close_hours, claim_enabled, feedback_enabled)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const result = stmt.run(
            guildId, channelId,
            options.panelName || 'Destek',
            options.panelDescription || 'Destek talebi oluşturmak için aşağıdaki menüden bir kategori seçin.',
            options.panelColor || '#5865F2',
            options.panelImage || null,
            options.panelThumbnail || null,
            options.categoryId || null,
            options.logChannelId || null,
            options.transcriptChannelId || null,
            options.staffRoleId || null,
            options.maxOpenTickets || 1,
            options.namingScheme || 'ticket-{number}',
            options.welcomeMessage || 'Merhaba {user}! Destek talebiniz oluşturuldu. Lütfen sorununuzu detaylı bir şekilde açıklayın.',
            options.closeConfirmation !== false ? 1 : 0,
            options.autoCloseHours || 0,
            options.claimEnabled !== false ? 1 : 0,
            options.feedbackEnabled !== false ? 1 : 0
        );
        return result.lastInsertRowid;
    }

    updatePanelMessageId(panelId: any, messageId: any) {
        this.db.prepare(`UPDATE ticket_panels SET message_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(messageId, panelId);
    }

    getPanel(panelId: any) {
        return this.db.prepare(`SELECT * FROM ticket_panels WHERE id = ?`).get(panelId) || null;
    }

    getPanelByMessage(messageId: any) {
        return this.db.prepare(`SELECT * FROM ticket_panels WHERE message_id = ?`).get(messageId) || null;
    }

    getPanels(guildId: any) {
        return this.db.prepare(`SELECT * FROM ticket_panels WHERE guild_id = ? ORDER BY created_at DESC`).all(guildId);
    }

    updatePanel(panelId: any, field: any, value: any) {
        const allowedFields = [
            'panel_name', 'panel_description', 'panel_color', 'panel_image', 'panel_thumbnail',
            'category_id', 'log_channel_id', 'transcript_channel_id', 'staff_role_id',
            'max_open_tickets', 'naming_scheme', 'welcome_message', 'close_confirmation',
            'auto_close_hours', 'claim_enabled', 'feedback_enabled'
        ];
        if (!allowedFields.includes(field)) throw new Error(`Geçersiz alan: ${field}`);
        this.db.prepare(`UPDATE ticket_panels SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(value, panelId);
    }

    deletePanel(panelId: any) {
        this.db.prepare(`DELETE FROM ticket_panels WHERE id = ?`).run(panelId);
    }

    // ═══════════════════════════════════════════════════════════
    // KATEGORİ METODLARI
    // ═══════════════════════════════════════════════════════════

    addCategory(panelId: any, guildId: any, name: any, options: any = {}) {
        const stmt = this.db.prepare(`
            INSERT INTO ticket_categories 
            (panel_id, guild_id, name, description, emoji, staff_role_id, category_channel_id, naming_scheme, welcome_message, priority)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const result = stmt.run(
            panelId, guildId, name,
            options.description || null,
            options.emoji || `${EMOJIS.getEmoji('INBOX')}`,
            options.staffRoleId || null,
            options.categoryChannelId || null,
            options.namingScheme || null,
            options.welcomeMessage || null,
            options.priority || 'normal'
        );
        return result.lastInsertRowid;
    }

    getCategories(panelId: any) {
        return this.db.prepare(`SELECT * FROM ticket_categories WHERE panel_id = ? ORDER BY id ASC`).all(panelId);
    }

    getCategory(categoryId: any) {
        return this.db.prepare(`SELECT * FROM ticket_categories WHERE id = ?`).get(categoryId) || null;
    }

    deleteCategory(categoryId: any) {
        this.db.prepare(`DELETE FROM ticket_categories WHERE id = ?`).run(categoryId);
    }

    // ═══════════════════════════════════════════════════════════
    // TICKET METODLARI
    // ═══════════════════════════════════════════════════════════

    getNextTicketNumber(guildId: any) {
        const row = this.db.prepare(`SELECT counter FROM ticket_counters WHERE guild_id = ?`).get(guildId);
        const next = (row ? row.counter : 0) + 1;
        this.db.prepare(`INSERT OR REPLACE INTO ticket_counters (guild_id, counter) VALUES (?, ?)`).run(guildId, next);
        return next;
    }

    createTicket(guildId: any, channelId: any, userId: any, panelId: any, categoryId: any, ticketNumber: any, subject = null) {
        const stmt = this.db.prepare(`
            INSERT INTO tickets 
            (guild_id, channel_id, user_id, panel_id, category_id, ticket_number, subject)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        const result = stmt.run(guildId, channelId, userId, panelId, categoryId, ticketNumber, subject);
        return result.lastInsertRowid;
    }

    getTicket(ticketId: any) {
        return this.db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(ticketId) || null;
    }

    getTicketByChannel(channelId: any) {
        return this.db.prepare(`SELECT * FROM tickets WHERE channel_id = ?`).get(channelId) || null;
    }

    getUserOpenTickets(guildId: any, userId: any) {
        return this.db.prepare(`
            SELECT * FROM tickets WHERE guild_id = ? AND user_id = ? AND status = 'open'
        `).all(guildId, userId);
    }

    getUserOpenTicketsByPanel(guildId: any, userId: any, panelId: any) {
        return this.db.prepare(`
            SELECT * FROM tickets WHERE guild_id = ? AND user_id = ? AND panel_id = ? AND status = 'open'
        `).all(guildId, userId, panelId);
    }

    getAllOpenTickets(guildId: any) {
        return this.db.prepare(`SELECT * FROM tickets WHERE guild_id = ? AND status = 'open' ORDER BY created_at DESC`).all(guildId);
    }

    claimTicket(ticketId: any, staffId: any) {
        this.db.prepare(`
            UPDATE tickets SET claimed_by = ?, claimed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(staffId, ticketId);
    }

    closeTicket(ticketId: any, closedBy: any, reason = null) {
        this.db.prepare(`
            UPDATE tickets SET status = 'closed', closed_by = ?, closed_at = CURRENT_TIMESTAMP, 
            close_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(closedBy, reason, ticketId);
    }

    reopenTicket(ticketId: any) {
        this.db.prepare(`
            UPDATE tickets SET status = 'open', closed_by = NULL, closed_at = NULL, close_reason = NULL,
            reopened_count = reopened_count + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(ticketId);
    }

    deleteTicketRecord(ticketId: any) {
        this.db.prepare(`DELETE FROM tickets WHERE id = ?`).run(ticketId);
    }

    setTicketPriority(ticketId: any, priority: any) {
        this.db.prepare(`UPDATE tickets SET priority = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(priority, ticketId);
    }

    setTicketFeedback(ticketId: any, rating: any, comment = null) {
        this.db.prepare(`
            UPDATE tickets SET feedback_rating = ?, feedback_comment = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(rating, comment, ticketId);
    }

    // ═══════════════════════════════════════════════════════════
    // KATILIMCI METODLARI
    // ═══════════════════════════════════════════════════════════

    addParticipant(ticketId: any, userId: any, addedBy: any) {
        try {
            this.db.prepare(`INSERT INTO ticket_participants (ticket_id, user_id, added_by) VALUES (?, ?, ?)`).run(ticketId, userId, addedBy);
            return true;
        } catch (e) {
            return false; // Zaten ekliyse
        }
    }

    removeParticipant(ticketId: any, userId: any) {
        this.db.prepare(`DELETE FROM ticket_participants WHERE ticket_id = ? AND user_id = ?`).run(ticketId, userId);
    }

    getParticipants(ticketId: any) {
        return this.db.prepare(`SELECT * FROM ticket_participants WHERE ticket_id = ?`).all(ticketId);
    }

    // ═══════════════════════════════════════════════════════════
    // MESAJ / TRANSCRIPT METODLARI
    // ═══════════════════════════════════════════════════════════

    saveMessage(ticketId: any, userId: any, username: any, content: any, attachments = null) {
        this.db.prepare(`
            INSERT INTO ticket_messages (ticket_id, user_id, username, content, attachments)
            VALUES (?, ?, ?, ?, ?)
        `).run(ticketId, userId, username, content, attachments ? JSON.stringify(attachments) : null);
    }

    getMessages(ticketId: any) {
        return this.db.prepare(`SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`).all(ticketId);
    }

    // ═══════════════════════════════════════════════════════════
    // KARA LİSTE METODLARI
    // ═══════════════════════════════════════════════════════════

    addToBlacklist(guildId: any, userId: any, addedBy: any, reason = null) {
        try {
            this.db.prepare(`INSERT INTO ticket_blacklist (guild_id, user_id, added_by, reason) VALUES (?, ?, ?, ?)`).run(guildId, userId, addedBy, reason);
            return true;
        } catch (e) {
            return false;
        }
    }

    removeFromBlacklist(guildId: any, userId: any) {
        const result = this.db.prepare(`DELETE FROM ticket_blacklist WHERE guild_id = ? AND user_id = ?`).run(guildId, userId);
        return result.changes > 0;
    }

    isBlacklisted(guildId: any, userId: any) {
        const row = this.db.prepare(`SELECT * FROM ticket_blacklist WHERE guild_id = ? AND user_id = ?`).get(guildId, userId);
        return !!row;
    }

    getBlacklist(guildId: any) {
        return this.db.prepare(`SELECT * FROM ticket_blacklist WHERE guild_id = ? ORDER BY created_at DESC`).all(guildId);
    }

    // ═══════════════════════════════════════════════════════════
    // İSTATİSTİK METODLARI
    // ═══════════════════════════════════════════════════════════

    getStats(guildId: any) {
        const total = this.db.prepare(`SELECT COUNT(*) as count FROM tickets WHERE guild_id = ?`).get(guildId).count;
        const open = this.db.prepare(`SELECT COUNT(*) as count FROM tickets WHERE guild_id = ? AND status = 'open'`).get(guildId).count;
        const closed = this.db.prepare(`SELECT COUNT(*) as count FROM tickets WHERE guild_id = ? AND status = 'closed'`).get(guildId).count;
        const avgRating = this.db.prepare(`SELECT AVG(feedback_rating) as avg FROM tickets WHERE guild_id = ? AND feedback_rating IS NOT NULL`).get(guildId).avg;

        // En aktif yetkili
        const topStaff = this.db.prepare(`
            SELECT claimed_by, COUNT(*) as count FROM tickets 
            WHERE guild_id = ? AND claimed_by IS NOT NULL AND status = 'closed'
            GROUP BY claimed_by ORDER BY count DESC LIMIT 5
        `).all(guildId);

        return { total, open, closed, avgRating: avgRating ? parseFloat(avgRating.toFixed(1)) : null, topStaff };
    }

    getStaffStats(guildId: any, staffId: any) {
        const claimed = this.db.prepare(`SELECT COUNT(*) as count FROM tickets WHERE guild_id = ? AND claimed_by = ?`).get(guildId, staffId).count;
        const closed = this.db.prepare(`SELECT COUNT(*) as count FROM tickets WHERE guild_id = ? AND closed_by = ? AND status = 'closed'`).get(guildId, staffId).count;
        const avgRating = this.db.prepare(`
            SELECT AVG(feedback_rating) as avg FROM tickets 
            WHERE guild_id = ? AND claimed_by = ? AND feedback_rating IS NOT NULL
        `).get(guildId, staffId).avg;
        return { claimed, closed, avgRating: avgRating ? parseFloat(avgRating.toFixed(1)) : null };
    }
}

export = new TicketHandler();
