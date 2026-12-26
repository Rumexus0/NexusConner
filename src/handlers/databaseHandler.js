const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class DatabaseHandler {
    constructor() {
        // Singleton kontrolü - eğer instance varsa onu döndür
        if (DatabaseHandler.instance) {
            return DatabaseHandler.instance;
        }

        const dataDir = path.join(__dirname, '../data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        const dbPath = path.join(dataDir, 'bot.db');
        this.db = new Database(dbPath);

        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');

        console.log('📊 Better-SQLite3 veritabanına bağlandı');
        this.init();

        // Instance'ı kaydet
        DatabaseHandler.instance = this;
    }

    // Veritabanı tablolarını oluşturur (bot başladığında çalışır)
    init() {
        try {

            // Bakım Modu tablosu (maintenance_mode)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS maintenance_mode (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    enabled BOOLEAN DEFAULT false,
                    reason TEXT DEFAULT 'Bakım çalışması yapılmaktadır.',
                    allowed_users TEXT DEFAULT '[]'
                )
            `).run();

            // Sistem Bazlı Bakım Modu tablosu (system_maintenance)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS system_maintenance (
                    system_key TEXT PRIMARY KEY,
                    enabled BOOLEAN DEFAULT false,
                    reason TEXT DEFAULT 'Bu sistemde bakım çalışması yapılmaktadır.',
                    updated_at INTEGER
                )
            `).run();

            // Davet Takip Sistemi Tabloları
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS invite_settings (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT,
                    message_format TEXT DEFAULT '{user} has arrived by using the invite {code}.'
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS invite_records (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    inviter_id TEXT,
                    code TEXT,
                    is_vanity INTEGER DEFAULT 0,
                    is_fake INTEGER DEFAULT 0,
                    is_left INTEGER DEFAULT 0,
                    joined_at INTEGER
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS invite_counts (
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    regular INTEGER DEFAULT 0,
                    fake INTEGER DEFAULT 0,
                    leave INTEGER DEFAULT 0,
                    PRIMARY KEY (guild_id, user_id)
                )
            `).run();

            // Yeni Seçici Güncellemesi - Sütun eklemeleri (ban_users, kick_users)
            try { this.db.prepare("ALTER TABLE ban_settings ADD COLUMN ban_users TEXT DEFAULT '[]'").run(); } catch(e) {}
            try { this.db.prepare("ALTER TABLE kick_settings ADD COLUMN kick_users TEXT DEFAULT '[]'").run(); } catch(e) {}

            // 1. Jail rolü tablosu: Sunuculardaki jail rolü ayarlarını saklar
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS jail_rol (
                    guild_id TEXT PRIMARY KEY,
                    role_id TEXT NOT NULL
                )
            `).run();

            // 2. Jail kayıtları tablosu: Jail edilen kullanıcıların kayıtlarını saklar
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS jail (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    moderator_id TEXT NOT NULL,
                    reason TEXT,
                    start_time INTEGER NOT NULL,
                    end_time INTEGER NOT NULL,
                    duration INTEGER NOT NULL,
                    old_roles TEXT,
                    active BOOLEAN DEFAULT true,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 3. Jail log kanalı tablosu: Jail işlemleri için log kanalını saklar
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS jail_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.1. Jail gif tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS jail_gif (
                    guild_id TEXT PRIMARY KEY,
                    gif_url TEXT NOT NULL
                )
            `).run();

            // 3.5. Rol log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS rol_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.6. Ses log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ses_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.7. Tepki log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS tepki_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.7. Üye log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS uye_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.8. Komut log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS komut_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.9. Kanal log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kanal_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.10. Mesaj log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS mesaj_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.11. Kick log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kick_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.12. Ban log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ban_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.12.5. Profil log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS profil_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // Dashboard Actions (Queue for dashboard to bot commands)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS dashboard_actions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    action TEXT NOT NULL,
                    data TEXT,
                    user_id TEXT,
                    channel_id TEXT,
                    created_at INTEGER NOT NULL,
                    processed INTEGER DEFAULT 0
                )
            `).run();

            // 3.12.6. Ticket log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ticket_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // AI Hafıza (Memory) tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ai_memory (
                    user_id TEXT PRIMARY KEY,
                    memory_data TEXT NOT NULL,
                    last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 3.12.7. Mod log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS mod_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.12.8. Durum log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS durum_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.13. Uyarı log kanalı tablosu (reklam/spam koruma)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS uyari_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL,
                    enabled BOOLEAN DEFAULT false
                )
            `).run();

            // 3.14. Mute log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS mute_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();

            // 3.14. Uyarı kayıtları tablosu (kullanıcı başına uyarı sayısı)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS uyari_kayitlari (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    warn_count INTEGER DEFAULT 0,
                    last_warn_time INTEGER,
                    timed_out BOOLEAN DEFAULT false,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 3.15. Hoş geldin kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS hosgeldin_kanal (
                    guild_id TEXT PRIMARY KEY,
                    channel_id TEXT NOT NULL
                )
            `).run();

            // 3.15.1 Kayıt sistemi ayarları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kayit_ayar (
                    guild_id TEXT PRIMARY KEY,
                    kayitsiz_rol TEXT DEFAULT '',
                    kayitli_rol TEXT DEFAULT '',
                    kayit_kanal TEXT DEFAULT '',
                    log_kanal TEXT DEFAULT '',
                    kayit_yetkili_rol TEXT DEFAULT '',
                    isim_tagi TEXT DEFAULT ''
                )
            `).run();

            // 3.15.2 Kayıt logları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kayit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    yetkili_id TEXT NOT NULL,
                    isim TEXT DEFAULT '',
                    kayit_tarihi INTEGER NOT NULL
                )
            `).run();

            // 3.16. Otorol tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS otorol (
                    guild_id TEXT PRIMARY KEY,
                    role_id TEXT NOT NULL
                )
            `).run();

            // 3.17. Otorol log kanalı tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS otorol_log (
                    guild_id TEXT PRIMARY KEY,
                    log_channel_id TEXT NOT NULL
                )
            `).run();


            // 4. Mute ayarları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS mute_settings (
                    guild_id TEXT PRIMARY KEY,
                    mute_role_id TEXT NOT NULL,
                    log_channel_id TEXT,
                    max_duration INTEGER DEFAULT 0,
                    enabled BOOLEAN DEFAULT true
                )
            `).run();

            // 5. Mute ihlaller tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS mute_infractions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    moderator_id TEXT NOT NULL,
                    reason TEXT,
                    duration INTEGER NOT NULL,
                    start_time INTEGER NOT NULL,
                    end_time INTEGER NOT NULL,
                    active BOOLEAN DEFAULT true,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 6. Infaz (Forceban) tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS infazlar (
                    user_id TEXT PRIMARY KEY,
                    moderator_id TEXT NOT NULL,
                    reason TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 6. Infaz (Forceban) tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS infazlar (
                    user_id TEXT PRIMARY KEY,
                    moderator_id TEXT NOT NULL,
                    reason TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 7. Blackjack oyunları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS blackjack_games (
                    user_id TEXT PRIMARY KEY,
                    deck TEXT NOT NULL,
                    player_hand TEXT NOT NULL,
                    dealer_hand TEXT NOT NULL,
                    bet_amount INTEGER NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 8. Ekonomi tablosu (Bakiye sistemi)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS economy (
                    user_id TEXT PRIMARY KEY,
                    balance INTEGER DEFAULT 0,
                    last_daily INTEGER DEFAULT 0,
                    daily_streak INTEGER DEFAULT 0
                )
            `).run();

            // 9. İşlem Geçmişi tablosu (Kapsamlı ekonomi takibi için)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS transactions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    sender_id TEXT NOT NULL,
                    receiver_id TEXT NOT NULL,
                    amount INTEGER NOT NULL,
                    type TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();



            // === INDEX'LER ===

            // Jail tablosu index'leri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_jail_user_guild 
                ON jail (user_id, guild_id, active)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_jail_end_time 
                ON jail (end_time) WHERE active = true
            `).run();

            // Mute tablosu index'leri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_mute_infractions_active 
                ON mute_infractions (user_id, guild_id, active)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_mute_infractions_end_time 
                ON mute_infractions (end_time) WHERE active = true
            `).run();

            // Mute ID index'i
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_mute_infractions_id 
                ON mute_infractions (id)
            `).run();

            // Uyarı kayıtları index'i
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_uyari_kayitlari_user_guild 
                ON uyari_kayitlari (user_id, guild_id)
            `).run();

            // Ekonomi index'leri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_economy_user_id 
                ON economy (user_id)
            `).run();

            // İşlem geçmişi index'leri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_transactions_sender 
                ON transactions (sender_id, created_at)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_transactions_receiver 
                ON transactions (receiver_id, created_at)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_transactions_type 
                ON transactions (type)
            `).run();


            // 10. Koruma sistemi ayarları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS koruma_ayarlar (
                    guild_id TEXT PRIMARY KEY,
                    enabled BOOLEAN DEFAULT false,
                    log_channel_id TEXT
                )
            `).run();

            // 11. Koruma izin listesi tablosu (whitelist)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS koruma_izinli (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    target_id TEXT NOT NULL,
                    target_type TEXT NOT NULL,
                    added_by TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // Koruma izin listesi index'i
            this.db.prepare(`
                CREATE UNIQUE INDEX IF NOT EXISTS idx_koruma_izinli_unique
                ON koruma_izinli (guild_id, target_id)
            `).run();


            // 12. Tepki Rol Mesajları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS tepki_rol_mesajlar (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    channel_id TEXT NOT NULL,
                    message_id TEXT NOT NULL UNIQUE,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 12.1. Tepki Rolleri tablosu (emoji-rol eşleşmeleri)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS tepki_roller (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    message_id TEXT NOT NULL,
                    emoji TEXT NOT NULL,
                    role_id TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(message_id, emoji)
                )
            `).run();

            // Tepki Rol index'leri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_tepki_rol_mesajlar_guild
                ON tepki_rol_mesajlar (guild_id)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_tepki_roller_message
                ON tepki_roller (message_id)
            `).run();

            // 13. Booster Roles tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS booster_roles (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    role_id TEXT NOT NULL,
                    emoji TEXT NOT NULL,
                    name TEXT
                )
            `).run();

            // Booster Roles index
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_booster_roles_guild
                ON booster_roles (guild_id)
            `).run();

            // 14. Donate kayıtları tablosu (kimin kime kaç coin attığı)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS donations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    sender_id TEXT NOT NULL,
                    receiver_id TEXT NOT NULL,
                    amount INTEGER NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 15. Donater toplamları tablosu (kimin toplam kaç donatei olduğu)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS donater_totals (
                    receiver_id TEXT PRIMARY KEY,
                    total_amount INTEGER DEFAULT 0,
                    current_role TEXT DEFAULT NULL,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 16. Donate sistemi ayarları tablosu (mesaj ID'leri vs.)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS donate_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                )
            `).run();

            // Donate index'leri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_donations_sender
                ON donations (sender_id)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_donations_receiver
                ON donations (receiver_id)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_donater_totals_amount
                ON donater_totals (total_amount DESC)
            `).run();

            // 17. AFK Kullanıcılar tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS afk_users (
                    id TEXT PRIMARY KEY,
                    reason TEXT,
                    time INTEGER,
                    original_nickname TEXT,
                    nickname_changed BOOLEAN,
                    user_id TEXT,
                    guild_id TEXT,
                    username TEXT
                )
            `).run();

            // 18. Özel Komut İzinleri
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS command_permissions (
                    guild_id TEXT NOT NULL,
                    command_name TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    PRIMARY KEY (guild_id, command_name, user_id)
                )
            `).run();

            // 19. Özel Komutlar
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS custom_commands (
                    guild_id TEXT NOT NULL,
                    command_name TEXT NOT NULL,
                    role_id TEXT,
                    role_name TEXT,
                    usage_count INTEGER DEFAULT 0,
                    last_used DATETIME,
                    last_action TEXT,
                    PRIMARY KEY (guild_id, command_name)
                )
            `).run();

            // 20. Ban Log tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ban_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    user_tag TEXT,
                    moderator_id TEXT NOT NULL,
                    moderator_tag TEXT,
                    reason TEXT,
                    duration TEXT DEFAULT 'Süresiz',
                    status TEXT DEFAULT 'active',
                    unbanned_at DATETIME,
                    unbanned_by_id TEXT,
                    unbanned_by_tag TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 21. Kullanıcı Müzik Playlistleri
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS user_playlists (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    playlist_name TEXT NOT NULL DEFAULT 'Favoriler',
                    title TEXT NOT NULL,
                    author TEXT,
                    url TEXT NOT NULL,
                    duration TEXT,
                    thumbnail TEXT,
                    created_at INTEGER
                )
            `).run();

            // Otomatik sütun güncellemeleri
            try { this.db.prepare("ALTER TABLE ban_logs ADD COLUMN duration TEXT DEFAULT 'Süresiz'").run(); } catch (e) {}
            try { this.db.prepare("ALTER TABLE ban_logs ADD COLUMN status TEXT DEFAULT 'active'").run(); } catch (e) {}
            try { this.db.prepare("ALTER TABLE ban_logs ADD COLUMN unbanned_at DATETIME").run(); } catch (e) {}
            try { this.db.prepare("ALTER TABLE ban_logs ADD COLUMN unbanned_by_id TEXT").run(); } catch (e) {}
            try { this.db.prepare("ALTER TABLE ban_logs ADD COLUMN unbanned_by_tag TEXT").run(); } catch (e) {}

            // 21. Kick Log tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kick_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    user_tag TEXT,
                    moderator_id TEXT NOT NULL,
                    moderator_tag TEXT,
                    reason TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 22. Jail Log tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS jail_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    user_tag TEXT,
                    moderator_id TEXT NOT NULL,
                    moderator_tag TEXT,
                    reason TEXT,
                    duration TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 23. Mute Log tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS mute_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    user_tag TEXT,
                    moderator_id TEXT NOT NULL,
                    moderator_tag TEXT,
                    reason TEXT,
                    duration TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // 24. Oto Ses tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS oto_ses (
                    guild_id TEXT PRIMARY KEY,
                    channel_id TEXT NOT NULL
                )
            `).run();

            // 25. Sunucu İstatistikleri tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS server_stats (
                    guild_id TEXT PRIMARY KEY,
                    category_id TEXT,
                    member_channel_id TEXT,
                    status_channel_id TEXT,
                    dolar_channel_id TEXT,
                    euro_channel_id TEXT,
                    sterlin_channel_id TEXT
                )
            `).run();

            // 26. Özel Oda Ayarları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ozel_oda_ayar (
                    guild_id TEXT PRIMARY KEY,
                    category_id TEXT NOT NULL,
                    join_channel_id TEXT NOT NULL
                )
            `).run();

            // 27. Aktif Özel Odalar tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ozel_oda_aktif (
                    channel_id TEXT PRIMARY KEY,
                    guild_id TEXT NOT NULL,
                    owner_id TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                )
            `).run();

            // 28. Kelime Türetmece Ayarları
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kelime_oyun_ayar (
                    guild_id TEXT PRIMARY KEY,
                    channel_id TEXT NOT NULL
                )
            `).run();

            // 29. Kelime Türetmece Oyunu Verileri
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kelime_oyun_veri (
                    guild_id TEXT PRIMARY KEY,
                    last_word TEXT,
                    last_user TEXT,
                    word_count INTEGER DEFAULT 0
                )
            `).run();

            // 30. Kelime Türetmece Kullanılan Kelimeler
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS kelime_oyun_kelimeler (
                    guild_id TEXT,
                    word TEXT,
                    PRIMARY KEY (guild_id, word)
                )
            `).run();

            // English Word Game Settings
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS english_word_game_ayar (
                    guild_id TEXT PRIMARY KEY,
                    channel_id TEXT NOT NULL
                )
            `).run();

            // English Word Game Data
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS english_word_game_veri (
                    guild_id TEXT PRIMARY KEY,
                    last_word TEXT,
                    last_user TEXT,
                    word_count INTEGER DEFAULT 0
                )
            `).run();

            // English Word Game Used Words
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS english_word_game_words (
                    guild_id TEXT,
                    word TEXT,
                    PRIMARY KEY (guild_id, word)
                )
            `).run();


            // === YENİ SİSTEMLER: TABLOLAR ===

            // 31. Komut Ayar Sistemi (per-guild command config)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS command_settings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    command_name TEXT NOT NULL,
                    enabled BOOLEAN DEFAULT 1,
                    allowed_roles TEXT DEFAULT '[]',
                    denied_roles TEXT DEFAULT '[]',
                    allowed_channels TEXT DEFAULT '[]',
                    denied_channels TEXT DEFAULT '[]',
                    cooldown_ms INTEGER DEFAULT NULL,
                    updated_by TEXT,
                    updated_at INTEGER,
                    UNIQUE(guild_id, command_name)
                )
            `).run();

            // 32. Ses Aktivite Takibi (günlük kayıt)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS voice_activity (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    date TEXT NOT NULL,
                    seconds INTEGER DEFAULT 0,
                    UNIQUE(guild_id, user_id, date)
                )
            `).run();

            // 33. Mesaj Aktivite Takibi (günlük kayıt)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS message_activity (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    channel_id TEXT,
                    date TEXT NOT NULL,
                    count INTEGER DEFAULT 0,
                    UNIQUE(guild_id, user_id, date)
                )
            `).run();

            // 34. Detaylı Uyarı Kayıtları (her uyarı ayrı satır)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS warnings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    moderator_id TEXT NOT NULL,
                    reason TEXT,
                    created_at INTEGER NOT NULL
                )
            `).run();

            // 35. Free Games Announcer System
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS free_games_settings (
                    guild_id TEXT PRIMARY KEY,
                    channel_id TEXT,
                    role_id TEXT
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS free_games_history (
                    game_id TEXT PRIMARY KEY,
                    announced_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            // === YENİ SİSTEMLER: INDEX'LER ===

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_command_settings_guild 
                ON command_settings (guild_id)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_voice_activity_guild_date 
                ON voice_activity (guild_id, date)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_voice_activity_user 
                ON voice_activity (guild_id, user_id, date)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_message_activity_guild_date 
                ON message_activity (guild_id, date)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_message_activity_user 
                ON message_activity (guild_id, user_id, date)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_warnings_guild_user 
                ON warnings (guild_id, user_id)
            `).run();

            // === PANEL SİSTEMİ TABLOLARI ===

            // 35. Sunucu Ayarları (Panel)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS guild_settings (
                    guild_id TEXT PRIMARY KEY,
                    prefix_enabled BOOLEAN DEFAULT 1,
                    prefix_value TEXT DEFAULT '.',
                    member_goal_enabled BOOLEAN DEFAULT 0,
                    member_goal_value INTEGER DEFAULT 100,
                    nickname_fix_enabled BOOLEAN DEFAULT 0,
                    auto_role_enabled BOOLEAN DEFAULT 0,
                    auto_role_id TEXT,
                    suggestion_channel_enabled BOOLEAN DEFAULT 0,
                    suggestion_channel_id TEXT,
                    gallery_channels_enabled BOOLEAN DEFAULT 0,
                    gallery_channel_ids TEXT DEFAULT '[]',
                    banned_channels_enabled BOOLEAN DEFAULT 0,
                    banned_channel_ids TEXT DEFAULT '[]',
                    banned_channel_exempt_roles TEXT DEFAULT '[]',
                    banned_commands_enabled BOOLEAN DEFAULT 0,
                    banned_command_names TEXT DEFAULT '[]',
                    updated_by TEXT,
                    updated_at INTEGER
                )
            `).run();

            // 36. Log Ayarları (Panel - birleştirilmiş)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS log_settings (
                    guild_id TEXT NOT NULL,
                    log_type TEXT NOT NULL,
                    channel_id TEXT,
                    enabled BOOLEAN DEFAULT 0,
                    updated_by TEXT,
                    updated_at INTEGER,
                    PRIMARY KEY (guild_id, log_type)
                )
            `).run();

            // 37. Üye Girişleri (Panel istatistikleri)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS member_joins (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    joined_at INTEGER NOT NULL
                )
            `).run();

            // Panel index'leri
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_member_joins_guild_date
                ON member_joins (guild_id, joined_at)
            `).run();

            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_log_settings_guild
                ON log_settings (guild_id)
            `).run();

            // Migration: Yeni sütun ekleme (Yasaklı Kanal Muaf Roller)
            try {
                this.db.prepare(`ALTER TABLE guild_settings ADD COLUMN banned_channel_exempt_roles TEXT DEFAULT '[]'`).run();
                console.log('✅ guild_settings tablosuna banned_channel_exempt_roles eklendi.');
            } catch (e) {
                // Sütun zaten varsa SQLite "duplicate column" hatası verir, göz ardı et
            }

            // 38. Ban Ayarları tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS ban_settings (
                    guild_id TEXT PRIMARY KEY,
                    ban_limit INTEGER DEFAULT 0,
                    ban_limit_duration INTEGER DEFAULT 3600,
                    ban_role_id TEXT,
                    ban_confirm BOOLEAN DEFAULT 1,
                    ban_reason_required BOOLEAN DEFAULT 0,
                    ban_gif_url TEXT
                );
            `);

            // Kick ayarları tablosu
            this.db.exec(`
                CREATE TABLE IF NOT EXISTS kick_settings (
                    guild_id TEXT PRIMARY KEY,
                    kick_limit INTEGER DEFAULT 0,
                    kick_limit_duration INTEGER DEFAULT 3600,
                    kick_role_id TEXT,
                    kick_gif_url TEXT
                );
            `);

            // === DASHBOARD TABLOLARI ===
            this.db.exec(`
                CREATE TABLE IF NOT EXISTS dashboard_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    action TEXT NOT NULL,
                    details TEXT,
                    ip_address TEXT,
                    created_at INTEGER NOT NULL
                );
                
                CREATE TABLE IF NOT EXISTS dashboard_sessions (
                    session_id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    access_token TEXT NOT NULL,
                    refresh_token TEXT NOT NULL,
                    expires_at INTEGER NOT NULL,
                    created_at INTEGER NOT NULL
                );
                
                CREATE TABLE IF NOT EXISTS level_rewards (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    level INTEGER NOT NULL,
                    role_id TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    UNIQUE(guild_id, level)
                );
                
                CREATE TABLE IF NOT EXISTS cache_signals (
                    guild_id TEXT PRIMARY KEY,
                    signal_time INTEGER NOT NULL
                );
            `);

            // Migration: Dashboard için yeni sütunlar (guild_settings)
            const newColumns = [
                { name: 'language', type: 'TEXT DEFAULT "tr"' },
                { name: 'embed_color', type: 'TEXT DEFAULT "#5865F2"' },
                { name: 'footer_text', type: 'TEXT' },
                { name: 'welcome_message', type: 'TEXT' },
                { name: 'goodbye_message', type: 'TEXT' },
                { name: 'moderation_config', type: 'TEXT DEFAULT "{}"' },
                { name: 'economy_config', type: 'TEXT DEFAULT "{}"' },
                { name: 'ticket_config', type: 'TEXT DEFAULT "{}"' },
                { name: 'level_config', type: 'TEXT DEFAULT "{}"' },
                { name: 'ai_system_enabled', type: 'INTEGER DEFAULT 1' }
            ];

            for (const col of newColumns) {
                try {
                    this.db.prepare(`ALTER TABLE guild_settings ADD COLUMN ${col.name} ${col.type}`).run();
                    console.log(`✅ guild_settings tablosuna ${col.name} eklendi.`);
                } catch (e) {
                    // Sütun zaten varsa yoksay
                }
            }

            console.log('✅ Tüm tablolar ve indexler başarıyla oluşturuldu.');

        } catch (error) {
            console.error('❌ Tablo oluşturma hatası:', error);
            throw error;
        }
    }

    // ======================= OTO SES METODLARI =======================

    setAutoVoiceChannel(guildId, channelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO oto_ses (guild_id, channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, channelId);
            return result;
        } catch (error) {
            throw new Error(`Oto ses kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getAutoVoiceChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM oto_ses WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Oto ses kanalı alma hatası: ${error.message}`);
        }
    }

    deleteAutoVoiceChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM oto_ses WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Oto ses kanalı silme hatası: ${error.message}`);
        }
    }

    getAllAutoVoiceChannels() {
        try {
            const stmt = this.db.prepare(`SELECT * FROM oto_ses`);
            return stmt.all();
        } catch (error) {
            throw new Error(`Oto ses kanalları alma hatası: ${error.message}`);
        }
    }

    // ======================= SUNUCU İSTATİSTİKLERİ METODLARI =======================

    setServerStats(guildId, data) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO server_stats 
                (guild_id, category_id, member_channel_id, status_channel_id) 
                VALUES (?, ?, ?, ?)
            `);
            return stmt.run(
                guildId,
                data.category_id,
                data.member_channel_id,
                data.status_channel_id
            );
        } catch (error) {
            throw new Error(`Sunucu istatistikleri kaydetme hatası: ${error.message}`);
        }
    }

    getServerStats(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM server_stats WHERE guild_id = ?`);
            return stmt.get(guildId) || null;
        } catch (error) {
            throw new Error(`Sunucu istatistikleri alma hatası: ${error.message}`);
        }
    }

    deleteServerStats(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM server_stats WHERE guild_id = ?`);
            return stmt.run(guildId);
        } catch (error) {
            throw new Error(`Sunucu istatistikleri silme hatası: ${error.message}`);
        }
    }

    getAllServerStats() {
        try {
            const stmt = this.db.prepare(`SELECT * FROM server_stats`);
            return stmt.all();
        } catch (error) {
            throw new Error(`Sunucu istatistikleri listesi alma hatası: ${error.message}`);
        }
    }

    // ======================= ÖZEL ODA METODLARI =======================

    setOzelOdaAyar(guildId, categoryId, joinChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO ozel_oda_ayar (guild_id, category_id, join_channel_id)
                VALUES (?, ?, ?)
            `);
            return stmt.run(guildId, categoryId, joinChannelId);
        } catch (error) {
            throw new Error(`Özel oda ayar kaydetme hatası: ${error.message}`);
        }
    }

    getOzelOdaAyar(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM ozel_oda_ayar WHERE guild_id = ?`);
            return stmt.get(guildId) || null;
        } catch (error) {
            throw new Error(`Özel oda ayar alma hatası: ${error.message}`);
        }
    }

    deleteOzelOdaAyar(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM ozel_oda_ayar WHERE guild_id = ?`);
            return stmt.run(guildId);
        } catch (error) {
            throw new Error(`Özel oda ayar silme hatası: ${error.message}`);
        }
    }

    addOzelOda(channelId, guildId, ownerId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO ozel_oda_aktif (channel_id, guild_id, owner_id, created_at)
                VALUES (?, ?, ?, ?)
            `);
            return stmt.run(channelId, guildId, ownerId, Date.now());
        } catch (error) {
            throw new Error(`Özel oda ekleme hatası: ${error.message}`);
        }
    }

    getOzelOda(channelId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM ozel_oda_aktif WHERE channel_id = ?`);
            return stmt.get(channelId) || null;
        } catch (error) {
            throw new Error(`Özel oda alma hatası: ${error.message}`);
        }
    }

    getOzelOdaByOwner(guildId, ownerId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM ozel_oda_aktif WHERE guild_id = ? AND owner_id = ?`);
            return stmt.get(guildId, ownerId) || null;
        } catch (error) {
            throw new Error(`Özel oda (owner) alma hatası: ${error.message}`);
        }
    }

    deleteOzelOda(channelId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM ozel_oda_aktif WHERE channel_id = ?`);
            return stmt.run(channelId);
        } catch (error) {
            throw new Error(`Özel oda silme hatası: ${error.message}`);
        }
    }

    getAllOzelOdalar(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM ozel_oda_aktif WHERE guild_id = ?`);
            return stmt.all(guildId);
        } catch (error) {
            throw new Error(`Özel odalar listesi alma hatası: ${error.message}`);
        }
    }

    // ======================= KELİME TÜRETMECE METODLARI =======================

    setKelimeOyunKanal(guildId, channelId) {
        try {
            const stmt = this.db.prepare(`INSERT OR REPLACE INTO kelime_oyun_ayar (guild_id, channel_id) VALUES (?, ?)`);
            stmt.run(guildId, channelId);
        } catch (error) {
            console.error('Kelime oyun ayar hatası:', error);
        }
    }

    getKelimeOyunKanal(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT channel_id FROM kelime_oyun_ayar WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row ? row.channel_id : null;
        } catch (error) {
            return null;
        }
    }

    deleteKelimeOyun(guildId) {
        try {
            this.db.prepare(`DELETE FROM kelime_oyun_ayar WHERE guild_id = ?`).run(guildId);
            this.db.prepare(`DELETE FROM kelime_oyun_veri WHERE guild_id = ?`).run(guildId);
            this.db.prepare(`DELETE FROM kelime_oyun_kelimeler WHERE guild_id = ?`).run(guildId);
        } catch (error) { }
    }

    resetKelimeOyunVeri(guildId) {
        try {
            this.db.prepare(`DELETE FROM kelime_oyun_veri WHERE guild_id = ?`).run(guildId);
            this.db.prepare(`DELETE FROM kelime_oyun_kelimeler WHERE guild_id = ?`).run(guildId);
        } catch (error) { }
    }

    getKelimeOyunVeri(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM kelime_oyun_veri WHERE guild_id = ?`);
            return stmt.get(guildId) || null;
        } catch (error) {
            return null;
        }
    }

    isKelimeUsed(guildId, word) {
        try {
            const stmt = this.db.prepare(`SELECT 1 FROM kelime_oyun_kelimeler WHERE guild_id = ? AND word = ?`);
            return !!stmt.get(guildId, word);
        } catch (error) {
            return false;
        }
    }

    addKelimeOyunWord(guildId, word, userId) {
        try {
            this.db.prepare(`INSERT INTO kelime_oyun_kelimeler (guild_id, word) VALUES (?, ?)`).run(guildId, word);
            this.db.prepare(`
                INSERT INTO kelime_oyun_veri (guild_id, last_word, last_user, word_count)
                VALUES (?, ?, ?, 1)
                ON CONFLICT(guild_id) DO UPDATE SET
                    last_word = excluded.last_word,
                    last_user = excluded.last_user,
                    word_count = word_count + 1
            `).run(guildId, word, userId);
        } catch (error) {
            console.error('Kelime ekleme hatası:', error);
        }
    }

    // ======================= ENGLISH WORD GAME METODLARI =======================

    setEnglishWordGameKanal(guildId, channelId) {
        try {
            const stmt = this.db.prepare(`INSERT OR REPLACE INTO english_word_game_ayar (guild_id, channel_id) VALUES (?, ?)`);
            stmt.run(guildId, channelId);
        } catch (error) {
            console.error('English Word Game ayar hatası:', error);
        }
    }

    getEnglishWordGameKanal(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT channel_id FROM english_word_game_ayar WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row ? row.channel_id : null;
        } catch (error) {
            return null;
        }
    }

    deleteEnglishWordGame(guildId) {
        try {
            this.db.prepare(`DELETE FROM english_word_game_ayar WHERE guild_id = ?`).run(guildId);
            this.db.prepare(`DELETE FROM english_word_game_veri WHERE guild_id = ?`).run(guildId);
            this.db.prepare(`DELETE FROM english_word_game_words WHERE guild_id = ?`).run(guildId);
        } catch (error) { }
    }

    resetEnglishWordGameVeri(guildId) {
        try {
            this.db.prepare(`DELETE FROM english_word_game_veri WHERE guild_id = ?`).run(guildId);
            this.db.prepare(`DELETE FROM english_word_game_words WHERE guild_id = ?`).run(guildId);
        } catch (error) { }
    }

    getEnglishWordGameVeri(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM english_word_game_veri WHERE guild_id = ?`);
            return stmt.get(guildId) || null;
        } catch (error) {
            return null;
        }
    }

    isEnglishWordUsed(guildId, word) {
        try {
            const stmt = this.db.prepare(`SELECT 1 FROM english_word_game_words WHERE guild_id = ? AND word = ?`);
            return !!stmt.get(guildId, word);
        } catch (error) {
            return false;
        }
    }

    addEnglishWordGameWord(guildId, word, userId) {
        try {
            this.db.prepare(`INSERT INTO english_word_game_words (guild_id, word) VALUES (?, ?)`).run(guildId, word);
            this.db.prepare(`
                INSERT INTO english_word_game_veri (guild_id, last_word, last_user, word_count)
                VALUES (?, ?, ?, 1)
                ON CONFLICT(guild_id) DO UPDATE SET
                    last_word = excluded.last_word,
                    last_user = excluded.last_user,
                    word_count = word_count + 1
            `).run(guildId, word, userId);
        } catch (error) {
            console.error('English Word Game ekleme hatası:', error);
        }
    }

    _unusedGetAllServerStats() {
        try {
            const stmt = this.db.prepare(`SELECT * FROM server_stats`);
            return stmt.all();
        } catch (error) {
            throw new Error(`Sunucu istatistikleri listesi alma hatası: ${error.message}`);
        }
    }

    // ======================= JAIL METODLARI =======================

    // Jail rolünü ayarla
    setJailRole(guildId, roleId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO jail_rol (guild_id, role_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, roleId);
            return result;
        } catch (error) {
            throw new Error(`Jail rolü ayarlama hatası: ${error.message}`);
        }
    }

    // Jail rolünü getir
    getJailRole(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM jail_rol WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Jail rolü alma hatası: ${error.message}`);
        }
    }

    // Jail rolünü sil
    deleteJailRole(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM jail_rol WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Jail rolü silme hatası: ${error.message}`);
        }
    }

    // Jail kaydı ekle
    addJail(guildId, userId, moderatorId, reason, startTime, endTime, duration, oldRoles) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO jail 
                (guild_id, user_id, moderator_id, reason, start_time, end_time, duration, old_roles) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, userId, moderatorId, reason, startTime, endTime, duration, oldRoles);
            return result.lastInsertRowid;
        } catch (error) {
            throw new Error(`Jail kaydı ekleme hatası: ${error.message}`);
        }
    }

    // === JAIL LOG METODLARI ===

    // Jail log kanalını ayarlar
    setJailLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO jail_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Jail log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    // Jail log kanalını getirir
    getJailLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM jail_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Jail log kanalı alma hatası: ${error.message}`);
        }
    }

    // Tepki log kanalını ayarlar
    setTepkiLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO tepki_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            stmt.run(guildId, logChannelId);
            return true;
        } catch (error) {
            throw new Error(`Tepki log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    // Tepki log kanalını getirir
    getTepkiLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM tepki_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Tepki log kanalı alma hatası: ${error.message}`);
        }
    }

    // Tepki log kanalını siler
    deleteTepkiLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM tepki_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Tepki log kanalı silme hatası: ${error.message}`);
        }
    }

    // Jail log kanalını siler
    deleteJailLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM jail_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Jail log kanalı silme hatası: ${error.message}`);
        }
    }

    // === JAIL GIF METODLARI ===
    setJailGif(guildId, gifUrl) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO jail_gif (guild_id, gif_url) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, gifUrl);
            return result;
        } catch (error) {
            console.error('Jail gif ayarlama hatası:', error);
            throw new Error(`Jail gif ayarlama hatası: ${error.message}`);
        }
    }

    getJailGif(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM jail_gif WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row ? row.gif_url : null;
        } catch (error) {
            console.error('Jail gif alma hatası:', error);
            return null;
        }
    }

    deleteJailGif(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM jail_gif WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            console.error('Jail gif silme hatası:', error);
            throw new Error(`Jail gif silme hatası: ${error.message}`);
        }
    }

    // === ROL LOG METODLARI ===

    setRolLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO rol_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Rol log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getRolLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM rol_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Rol log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteRolLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM rol_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Rol log kanalı silme hatası: ${error.message}`);
        }
    }

    // === SES LOG METODLARI ===

    setSesLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO ses_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Ses log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getSesLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM ses_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Ses log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteSesLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM ses_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Ses log kanalı silme hatası: ${error.message}`);
        }
    }

    // === ÜYE LOG METODLARI ===

    setUyeLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO uye_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Üye log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getUyeLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM uye_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Üye log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteUyeLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM uye_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Üye log kanalı silme hatası: ${error.message}`);
        }
    }

    // === KOMUT LOG METODLARI ===

    setKomutLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO komut_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Komut log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getKomutLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM komut_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Komut log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteKomutLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM komut_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Komut log kanalı silme hatası: ${error.message}`);
        }
    }

    // === KANAL LOG METODLARI ===

    setKanalLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO kanal_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Kanal log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    // === HOŞ GELDİN KANAL METODLARI ===

    setHosgeldinKanal(guildId, channelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO hosgeldin_kanal (guild_id, channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, channelId);
            return result;
        } catch (error) {
            throw new Error(`Hoş geldin kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getHosgeldinKanal(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM hosgeldin_kanal WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Hoş geldin kanalı alma hatası: ${error.message}`);
        }
    }

    deleteHosgeldinKanal(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM hosgeldin_kanal WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Hoş geldin kanalı silme hatası: ${error.message}`);
        }
    }

    // === KAYIT SİSTEMİ METODLARI ===

    getKayitAyar(guildId) {
        try {
            let row = this.db.prepare(`SELECT * FROM kayit_ayar WHERE guild_id = ?`).get(guildId);
            if (!row) {
                this.db.prepare(`INSERT INTO kayit_ayar (guild_id) VALUES (?)`).run(guildId);
                row = this.db.prepare(`SELECT * FROM kayit_ayar WHERE guild_id = ?`).get(guildId);
            }
            return row;
        } catch (e) { return null; }
    }

    setKayitAyar(guildId, field, value) {
        try {
            const allowed = ['kayitsiz_rol', 'kayitli_rol', 'kayit_kanal', 'log_kanal', 'kayit_yetkili_rol', 'isim_tagi'];
            if (!allowed.includes(field)) return false;
            this.getKayitAyar(guildId); // Ensure exists
            this.db.prepare(`UPDATE kayit_ayar SET ${field} = ? WHERE guild_id = ?`).run(value, guildId);
            return true;
        } catch (e) { return false; }
    }

    addKayitLog(guildId, userId, yetkiliId, isim) {
        try {
            this.db.prepare(`INSERT INTO kayit_log (guild_id, user_id, yetkili_id, isim, kayit_tarihi) VALUES (?, ?, ?, ?, ?)`).run(guildId, userId, yetkiliId, isim, Date.now());
            return true;
        } catch (e) { return false; }
    }

    getKayitCount(guildId, yetkiliId) {
        try {
            const row = this.db.prepare(`SELECT COUNT(*) as count FROM kayit_log WHERE guild_id = ? AND yetkili_id = ?`).get(guildId, yetkiliId);
            return row ? row.count : 0;
        } catch (e) { return 0; }
    }

    getTotalKayitCount(guildId) {
        try {
            const row = this.db.prepare(`SELECT COUNT(*) as count FROM kayit_log WHERE guild_id = ?`).get(guildId);
            return row ? row.count : 0;
        } catch (e) { return 0; }
    }

    getKayitTop(guildId, limit = 10) {
        try {
            return this.db.prepare(`SELECT yetkili_id, COUNT(*) as count FROM kayit_log WHERE guild_id = ? GROUP BY yetkili_id ORDER BY count DESC LIMIT ?`).all(guildId, limit);
        } catch (e) { return []; }
    }

    // === OTOROL METODLARI ===

    setOtoRol(guildId, roleId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO otorol (guild_id, role_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, roleId);
            return result;
        } catch (error) {
            throw new Error(`Otorol ayarlama hatası: ${error.message}`);
        }
    }

    getOtoRol(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM otorol WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Otorol alma hatası: ${error.message}`);
        }
    }

    deleteOtoRol(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM otorol WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Otorol silme hatası: ${error.message}`);
        }
    }

    // === OTOROL LOG METODLARI ===

    setOtorolLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO otorol_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Otorol log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getOtorolLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM otorol_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Otorol log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteOtorolLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM otorol_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Otorol log kanalı silme hatası: ${error.message}`);
        }
    }

    getKanalLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM kanal_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Kanal log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteKanalLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM kanal_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Kanal log kanalı silme hatası: ${error.message}`);
        }
    }

    // === TICKET LOG METODLARI ===

    setTicketLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`INSERT OR REPLACE INTO ticket_log (guild_id, log_channel_id) VALUES (?, ?)`);
            return stmt.run(guildId, logChannelId);
        } catch (error) { throw new Error(`Ticket log kanalı ayarlama hatası: ${error.message}`); }
    }

    getTicketLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM ticket_log WHERE guild_id = ?`);
            return stmt.get(guildId) || null;
        } catch (error) { throw new Error(`Ticket log kanalı alma hatası: ${error.message}`); }
    }

    deleteTicketLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM ticket_log WHERE guild_id = ?`);
            return stmt.run(guildId);
        } catch (error) { throw new Error(`Ticket log kanalı silme hatası: ${error.message}`); }
    }

    // === MOD LOG METODLARI ===

    setModLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`INSERT OR REPLACE INTO mod_log (guild_id, log_channel_id) VALUES (?, ?)`);
            return stmt.run(guildId, logChannelId);
        } catch (error) { throw new Error(`Mod log kanalı ayarlama hatası: ${error.message}`); }
    }

    getModLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM mod_log WHERE guild_id = ?`);
            return stmt.get(guildId) || null;
        } catch (error) { throw new Error(`Mod log kanalı alma hatası: ${error.message}`); }
    }

    deleteModLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM mod_log WHERE guild_id = ?`);
            return stmt.run(guildId);
        } catch (error) { throw new Error(`Mod log kanalı silme hatası: ${error.message}`); }
    }

    // === MESAJ LOG METODLARI ===

    setMesajLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO mesaj_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Mesaj log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getMesajLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM mesaj_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Mesaj log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteMesajLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM mesaj_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Mesaj log kanalı silme hatası: ${error.message}`);
        }
    }

    // === KICK LOG METODLARI ===

    setKickLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO kick_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Kick log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getKickLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM kick_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Kick log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteKickLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM kick_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Kick log kanalı silme hatası: ${error.message}`);
        }
    }

    // === BAN LOG METODLARI ===

    setBanLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO ban_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Ban log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getBanLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM ban_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Ban log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteBanLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM ban_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Ban log kanalı silme hatası: ${error.message}`);
        }
    }

    // === DURUM LOG METODLARI ===

    setDurumLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO durum_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            return stmt.run(guildId, logChannelId);
        } catch (error) {
            throw new Error(`Durum log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getDurumLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM durum_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Durum log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteDurumLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM durum_log WHERE guild_id = ?`);
            return stmt.run(guildId);
        } catch (error) {
            throw new Error(`Durum log kanalı silme hatası: ${error.message}`);
        }
    }

    // === PROFİL LOG METODLARI ===

    setProfilLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO profil_log (guild_id, log_channel_id) 
                VALUES (?, ?)
            `);
            const result = stmt.run(guildId, logChannelId);
            return result;
        } catch (error) {
            throw new Error(`Profil log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    getProfilLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM profil_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Profil log kanalı alma hatası: ${error.message}`);
        }
    }

    deleteProfilLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM profil_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Profil log kanalı silme hatası: ${error.message}`);
        }
    }

    // === UYARI LOG METODLARI ===

    // Uyarı log kanalını ayarla
    setUyariLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO uyari_log (guild_id, log_channel_id, enabled) 
                VALUES (?, ?, COALESCE((SELECT enabled FROM uyari_log WHERE guild_id = ?), 1))
            `);
            const result = stmt.run(guildId, logChannelId, guildId);
            return result;
        } catch (error) {
            throw new Error(`Uyarı log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    // Uyarı log kanalını getir
    getUyariLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM uyari_log WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Uyarı log kanalı alma hatası: ${error.message}`);
        }
    }

    // Uyarı log kanalını sil (sıfırla)
    deleteUyariLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM uyari_log WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Uyarı log kanalı silme hatası: ${error.message}`);
        }
    }

    // Uyarı log sistemini aç/kapat
    setUyariLogEnabled(guildId, enabled) {
        try {
            const stmt = this.db.prepare(`
                UPDATE uyari_log SET enabled = ? WHERE guild_id = ?
            `);
            const result = stmt.run(enabled ? 1 : 0, guildId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Uyarı log durumu güncelleme hatası: ${error.message}`);
        }
    }

    // Kullanıcının uyarı kaydını getir
    getUyariKayit(guildId, userId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM uyari_kayitlari 
                WHERE guild_id = ? AND user_id = ?
            `);
            const row = stmt.get(guildId, userId);
            return row || null;
        } catch (error) {
            throw new Error(`Uyarı kaydı alma hatası: ${error.message}`);
        }
    }

    // Kullanıcının uyarı sayısını artır
    incrementUyari(guildId, userId) {
        try {
            const existing = this.getUyariKayit(guildId, userId);
            if (existing) {
                const stmt = this.db.prepare(`
                    UPDATE uyari_kayitlari 
                    SET warn_count = warn_count + 1, last_warn_time = ?, timed_out = false
                    WHERE guild_id = ? AND user_id = ?
                `);
                stmt.run(Date.now(), guildId, userId);
                return existing.warn_count + 1;
            } else {
                const stmt = this.db.prepare(`
                    INSERT INTO uyari_kayitlari (guild_id, user_id, warn_count, last_warn_time)
                    VALUES (?, ?, 1, ?)
                `);
                stmt.run(guildId, userId, Date.now());
                return 1;
            }
        } catch (error) {
            throw new Error(`Uyarı artırma hatası: ${error.message}`);
        }
    }

    // Kullanıcıyı timeout edildi olarak işaretle
    setUyariTimedOut(guildId, userId) {
        try {
            const stmt = this.db.prepare(`
                UPDATE uyari_kayitlari 
                SET timed_out = true 
                WHERE guild_id = ? AND user_id = ?
            `);
            const result = stmt.run(guildId, userId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Uyarı timeout işaretleme hatası: ${error.message}`);
        }
    }

    // Kullanıcının uyarılarını sıfırla
    resetUyari(guildId, userId) {
        try {
            const stmt = this.db.prepare(`
                DELETE FROM uyari_kayitlari 
                WHERE guild_id = ? AND user_id = ?
            `);
            const result = stmt.run(guildId, userId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Uyarı sıfırlama hatası: ${error.message}`);
        }
    }

    // Sunucudaki tüm uyarı kayıtlarını sil
    resetAllUyarilar(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM uyari_kayitlari WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result.changes;
        } catch (error) {
            throw new Error(`Tüm uyarıları sıfırlama hatası: ${error.message}`);
        }
    }


    // ======================= MUTE METODLARI =======================

    // Mute ayarlarını kaydet
    setMuteSettings(guildId, muteRoleId, logChannelId = null, maxDuration = 0) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO mute_settings 
                (guild_id, mute_role_id, log_channel_id, max_duration) 
                VALUES (?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, muteRoleId, logChannelId, maxDuration);
            return result;
        } catch (error) {
            throw new Error(`Mute ayarları kaydetme hatası: ${error.message}`);
        }
    }

    // Mute ayarlarını getir
    getMuteSettings(guildId) {
        try {
            // mute_settings rol bilgisini, mute_log ise kanal bilgisini tutar.
            // Dashboard mute_log'u kullanıyor, bu yüzden JOIN yapıyoruz.
            const stmt = this.db.prepare(`
                SELECT ms.*, COALESCE(ms.log_channel_id, ml.log_channel_id) as log_channel_id
                FROM mute_settings ms
                LEFT JOIN mute_log ml ON ms.guild_id = ml.guild_id
                WHERE ms.guild_id = ?
            `);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Mute ayarları alma hatası: ${error.message}`);
        }
    }

    // Mute log kanalını güncelle
    setMuteLogChannel(guildId, logChannelId) {
        try {
            if (!logChannelId) {
                return this.deleteMuteLogChannel(guildId);
            }

            // Dashboard uyumluluğu için mute_log tablosuna yaz
            this.db.prepare(`
                INSERT OR REPLACE INTO mute_log (guild_id, log_channel_id) VALUES (?, ?)
            `).run(guildId, logChannelId);
            
            // Bot uyumluluğu için mute_settings tablosunu güncelle (eğer varsa)
            const stmt = this.db.prepare(`
                UPDATE mute_settings SET log_channel_id = ? WHERE guild_id = ?
            `);
            const result = stmt.run(logChannelId, guildId);
            return result;
        } catch (error) {
            throw new Error(`Mute log kanalı güncelleme hatası: ${error.message}`);
        }
    }

    deleteMuteLogChannel(guildId) {
        try {
            this.db.prepare(`DELETE FROM mute_log WHERE guild_id = ?`).run(guildId);
            this.db.prepare(`UPDATE mute_settings SET log_channel_id = NULL WHERE guild_id = ?`).run(guildId);
            return true;
        } catch (error) {
            console.error('deleteMuteLogChannel error:', error);
            return false;
        }
    }

    // Mute maksimum süresini güncelle
    setMaxMuteDuration(guildId, maxDuration) {
        try {
            const stmt = this.db.prepare(`
                UPDATE mute_settings SET max_duration = ? WHERE guild_id = ?
            `);
            const result = stmt.run(maxDuration, guildId);
            return result;
        } catch (error) {
            throw new Error(`Mute maksimum süre güncelleme hatası: ${error.message}`);
        }
    }

    // Mute ihlal kaydı ekle
    addMuteInfraction(guildId, userId, moderatorId, reason, duration, startTime, endTime) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO mute_infractions 
                (guild_id, user_id, moderator_id, reason, duration, start_time, end_time) 
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, userId, moderatorId, reason, duration, startTime, endTime);
            return result.lastInsertRowid;
        } catch (error) {
            throw new Error(`Mute ihlal kaydı ekleme hatası: ${error.message}`);
        }
    }

    // Kullanıcının aktif mute kaydını getir
    getActiveMute(guildId, userId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM mute_infractions 
                WHERE guild_id = ? AND user_id = ? AND active = true
                ORDER BY end_time DESC LIMIT 1
            `);
            const row = stmt.get(guildId, userId);
            return row || null;
        } catch (error) {
            throw new Error(`Aktif mute alma hatası: ${error.message}`);
        }
    }

    // ID'ye göre mute kaydını getir - YENİ EKLENDİ!
    getMuteById(muteId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM mute_infractions 
                WHERE id = ?
            `);
            const row = stmt.get(muteId);
            return row || null;
        } catch (error) {
            throw new Error(`Mute ID'ye göre alma hatası: ${error.message}`);
        }
    }

    // Tüm sunuculardaki aktif mute'ları getir - YENİ EKLENDİ!
    getAllActiveMutesGlobal() {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM mute_infractions 
                WHERE active = true
                ORDER BY end_time ASC
            `);
            const rows = stmt.all();
            return rows;
        } catch (error) {
            throw new Error(`Global aktif muteleri alma hatası: ${error.message}`);
        }
    }

    // Mute'i sonlandır (unmute)
    endMute(guildId, userId) {
        try {
            const stmt = this.db.prepare(`
                UPDATE mute_infractions 
                SET active = false 
                WHERE guild_id = ? AND user_id = ? AND active = true
            `);
            const result = stmt.run(guildId, userId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Mute sonlandırma hatası: ${error.message}`);
        }
    }

    // ID'ye göre mute'u sonlandır - YENİ EKLENDİ!
    endMuteById(muteId) {
        try {
            const stmt = this.db.prepare(`
                UPDATE mute_infractions 
                SET active = false 
                WHERE id = ? AND active = true
            `);
            const result = stmt.run(muteId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Mute ID'ye göre sonlandırma hatası: ${error.message}`);
        }
    }

    // Sunucudaki tüm aktif muteleri getir
    getAllActiveMutes(guildId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM mute_infractions 
                WHERE guild_id = ? AND active = true
                ORDER BY end_time ASC
            `);
            const rows = stmt.all(guildId);
            return rows;
        } catch (error) {
            throw new Error(`Aktif muteleri alma hatası: ${error.message}`);
        }
    }

    // Kullanıcının mute geçmişini getir
    getMuteHistory(guildId, userId, limit = 10) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM mute_infractions 
                WHERE guild_id = ? AND user_id = ?
                ORDER BY created_at DESC
                LIMIT ?
            `);
            const rows = stmt.all(guildId, userId, limit);
            return rows;
        } catch (error) {
            throw new Error(`Mute geçmişi alma hatası: ${error.message}`);
        }
    }

    // Sunucudaki tüm mute geçmişini getir
    getGuildMuteHistory(guildId, limit = 50) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM mute_infractions 
                WHERE guild_id = ?
                ORDER BY created_at DESC
                LIMIT ?
            `);
            const rows = stmt.all(guildId, limit);
            return rows;
        } catch (error) {
            throw new Error(`Sunucu mute geçmişi alma hatası: ${error.message}`);
        }
    }

    // Mute sayısını getir
    getMuteCount(guildId = null, userId = null) {
        try {
            let query = `SELECT COUNT(*) as count FROM mute_infractions WHERE active = true`;
            const params = [];

            if (guildId) {
                query += ` AND guild_id = ?`;
                params.push(guildId);
            }

            if (userId) {
                query += ` AND user_id = ?`;
                params.push(userId);
            }

            const stmt = this.db.prepare(query);
            const row = stmt.get(...params);
            return row ? row.count : 0;
        } catch (error) {
            throw new Error(`Mute sayısı alma hatası: ${error.message}`);
        }
    }

    // Mute ayarlarını sil
    deleteMuteSettings(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM mute_settings WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Mute ayarları silme hatası: ${error.message}`);
        }
    }

    // Mute loglarını temizle
    clearMuteLogs(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM mute_infractions WHERE guild_id = ?`);
            const result = stmt.run(guildId);
            return result;
        } catch (error) {
            throw new Error(`Mute logları temizleme hatası: ${error.message}`);
        }
    }

    // Eski mute kayıtlarını temizle (30 günden eski)
    cleanupOldMutes(days = 30) {
        try {
            const cutoffTime = Date.now() - (days * 24 * 60 * 60 * 1000);
            const stmt = this.db.prepare(`
                DELETE FROM mute_infractions 
                WHERE created_at < datetime(?, 'unixepoch') 
                AND active = false
            `);
            const result = stmt.run(cutoffTime / 1000);
            console.log(`🧹 ${result.changes} adet eski mute kaydı temizlendi.`);
            return result.changes;
        } catch (error) {
            throw new Error(`Eski mute kayıtları temizleme hatası: ${error.message}`);
        }
    }

    // Mute istatistiklerini getir
    getMuteStats(guildId = null) {
        try {
            let query = `
                SELECT 
                    COUNT(*) as total_mutes,
                    SUM(CASE WHEN active = true THEN 1 ELSE 0 END) as active_mutes,
                    SUM(duration) as total_duration,
                    AVG(duration) as average_duration
                FROM mute_infractions
            `;

            const params = [];
            if (guildId) {
                query += ` WHERE guild_id = ?`;
                params.push(guildId);
            }

            const stmt = this.db.prepare(query);
            const row = stmt.get(...params);
            return row || {
                total_mutes: 0,
                active_mutes: 0,
                total_duration: 0,
                average_duration: 0
            };
        } catch (error) {
            throw new Error(`Mute istatistikleri alma hatası: ${error.message}`);
        }
    }

    // ======================= KORUMA METODLARI =======================

    // Koruma ayarlarını getir
    getKorumaSettings(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM koruma_ayarlar WHERE guild_id = ?`);
            const row = stmt.get(guildId);
            return row || null;
        } catch (error) {
            throw new Error(`Koruma ayarları alma hatası: ${error.message}`);
        }
    }

    // Koruma sistemini aç/kapat
    setKorumaEnabled(guildId, enabled) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO koruma_ayarlar (guild_id, enabled)
                VALUES (?, ?)
                ON CONFLICT(guild_id) DO UPDATE SET enabled = excluded.enabled
            `);
            const result = stmt.run(guildId, enabled ? 1 : 0);
            return result;
        } catch (error) {
            throw new Error(`Koruma durumu güncelleme hatası: ${error.message}`);
        }
    }

    // Koruma log kanalını ayarla
    setKorumaLogChannel(guildId, logChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO koruma_ayarlar (guild_id, log_channel_id, enabled)
                VALUES (?, ?, COALESCE((SELECT enabled FROM koruma_ayarlar WHERE guild_id = ?), false))
                ON CONFLICT(guild_id) DO UPDATE SET log_channel_id = excluded.log_channel_id
            `);
            const result = stmt.run(guildId, logChannelId, guildId);
            return result;
        } catch (error) {
            throw new Error(`Koruma log kanalı ayarlama hatası: ${error.message}`);
        }
    }

    // Koruma log kanalını sıfırla
    resetKorumaLogChannel(guildId) {
        try {
            const stmt = this.db.prepare(`
                UPDATE koruma_ayarlar SET log_channel_id = NULL WHERE guild_id = ?
            `);
            const result = stmt.run(guildId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Koruma log kanalı sıfırlama hatası: ${error.message}`);
        }
    }

    // İzinli kişi/rol ekle
    addKorumaIzinli(guildId, targetId, targetType, addedBy) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR IGNORE INTO koruma_izinli (guild_id, target_id, target_type, added_by)
                VALUES (?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, targetId, targetType, addedBy);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Koruma izinli ekleme hatası: ${error.message}`);
        }
    }

    // İzinli kişi/rol sil
    removeKorumaIzinli(guildId, targetId) {
        try {
            const stmt = this.db.prepare(`
                DELETE FROM koruma_izinli WHERE guild_id = ? AND target_id = ?
            `);
            const result = stmt.run(guildId, targetId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Koruma izinli silme hatası: ${error.message}`);
        }
    }

    // İzinli listesini getir
    getKorumaIzinliList(guildId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM koruma_izinli WHERE guild_id = ?
                ORDER BY created_at DESC
            `);
            return stmt.all(guildId);
        } catch (error) {
            throw new Error(`Koruma izinli listesi alma hatası: ${error.message}`);
        }
    }

    // Kişi veya rolün izinli olup olmadığını kontrol et
    isKorumaIzinli(guildId, targetId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM koruma_izinli WHERE guild_id = ? AND target_id = ?
            `);
            const row = stmt.get(guildId, targetId);
            return !!row;
        } catch (error) {
            throw new Error(`Koruma izinli kontrol hatası: ${error.message}`);
        }
    }

    // Bir üyenin rollerinden herhangi birinin izinli olup olmadığını kontrol et
    isKorumaIzinliByRoles(guildId, roleIds) {
        try {
            if (!roleIds || roleIds.length === 0) return false;
            const placeholders = roleIds.map(() => '?').join(',');
            const stmt = this.db.prepare(`
                SELECT * FROM koruma_izinli 
                WHERE guild_id = ? AND target_id IN (${placeholders})
                LIMIT 1
            `);
            const row = stmt.get(guildId, ...roleIds);
            return !!row;
        } catch (error) {
            throw new Error(`Koruma rol izinli kontrol hatası: ${error.message}`);
        }
    }

    // ======================= TEPKİ ROL METODLARI =======================

    // Tepki rol mesajı ayarla
    setTepkiRolMesaj(guildId, channelId, messageId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO tepki_rol_mesajlar (guild_id, channel_id, message_id)
                VALUES (?, ?, ?)
            `);
            const result = stmt.run(guildId, channelId, messageId);
            return result;
        } catch (error) {
            throw new Error(`Tepki rol mesajı ayarlama hatası: ${error.message}`);
        }
    }

    // Tepki rol mesajını getir
    getTepkiRolMesaj(guildId, messageId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM tepki_rol_mesajlar WHERE guild_id = ? AND message_id = ?
            `);
            const row = stmt.get(guildId, messageId);
            return row || null;
        } catch (error) {
            throw new Error(`Tepki rol mesajı alma hatası: ${error.message}`);
        }
    }

    // Sunucudaki tüm tepki rol mesajlarını getir
    getAllTepkiRolMesajlar(guildId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM tepki_rol_mesajlar WHERE guild_id = ?
                ORDER BY created_at DESC
            `);
            return stmt.all(guildId);
        } catch (error) {
            throw new Error(`Tepki rol mesajları alma hatası: ${error.message}`);
        }
    }

    // Tepki rol mesajını sil
    deleteTepkiRolMesaj(guildId, messageId) {
        try {
            // Önce bu mesaja bağlı tüm emoji-rol eşleşmelerini sil
            this.db.prepare(`DELETE FROM tepki_roller WHERE guild_id = ? AND message_id = ?`).run(guildId, messageId);
            // Sonra mesajı sil
            const stmt = this.db.prepare(`DELETE FROM tepki_rol_mesajlar WHERE guild_id = ? AND message_id = ?`);
            const result = stmt.run(guildId, messageId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Tepki rol mesajı silme hatası: ${error.message}`);
        }
    }

    // Emoji-rol eşleşmesi ekle
    addTepkiRol(guildId, messageId, emoji, roleId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO tepki_roller (guild_id, message_id, emoji, role_id)
                VALUES (?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, messageId, emoji, roleId);
            return result;
        } catch (error) {
            throw new Error(`Tepki rol ekleme hatası: ${error.message}`);
        }
    }

    // Emoji-rol eşleşmesini sil
    removeTepkiRol(guildId, messageId, emoji) {
        try {
            const stmt = this.db.prepare(`
                DELETE FROM tepki_roller WHERE guild_id = ? AND message_id = ? AND emoji = ?
            `);
            const result = stmt.run(guildId, messageId, emoji);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`Tepki rol silme hatası: ${error.message}`);
        }
    }

    // Bir mesajın tüm emoji-rol eşleşmelerini getir
    getTepkiRoller(messageId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM tepki_roller WHERE message_id = ?
            `);
            return stmt.all(messageId);
        } catch (error) {
            throw new Error(`Tepki rolleri alma hatası: ${error.message}`);
        }
    }

    // Belirli bir emoji için rol eşleşmesini getir
    getTepkiRolByEmoji(messageId, emoji) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM tepki_roller WHERE message_id = ? AND emoji = ?
            `);
            const row = stmt.get(messageId, emoji);
            return row || null;
        } catch (error) {
            throw new Error(`Tepki rol emoji alma hatası: ${error.message}`);
        }
    }

    // Bir mesaj ID'sinin tepki rol mesajı olup olmadığını kontrol et
    isTepkiRolMesaji(messageId) {
        try {
            const stmt = this.db.prepare(`
                SELECT 1 FROM tepki_rol_mesajlar WHERE message_id = ? LIMIT 1
            `);
            const row = stmt.get(messageId);
            return !!row;
        } catch (error) {
            throw new Error(`Tepki rol mesajı kontrol hatası: ${error.message}`);
        }
    }

    // Veritabanı bağlantısını kapatır
    close() {
        try {
            this.db.close();
            console.log('📊 Veritabanı bağlantısı kapatıldı');
        } catch (error) {
            console.error('❌ Veritabanı kapatma hatası:', error);
        }
    }

    // Veritabanı yedeğini al
    backup(backupPath = null) {
        try {
            if (!backupPath) {
                const backupDir = path.join(__dirname, '../backups');
                if (!fs.existsSync(backupDir)) {
                    fs.mkdirSync(backupDir, { recursive: true });
                }
                backupPath = path.join(backupDir, `bot_backup_${Date.now()}.db`);
            }

            const backupDb = new Database(backupPath);
            this.db.backup(backupDb)
                .then(() => {
                    console.log(`✅ Veritabanı yedeği alındı: ${backupPath}`);
                    backupDb.close();
                })
                .catch(error => {
                    console.error('❌ Veritabanı yedekleme hatası:', error);
                });

            return backupPath;
        } catch (error) {
            throw new Error(`Veritabanı yedekleme hatası: ${error.message}`);
        }
    }

    // Veritabanı durumunu kontrol et
    getDatabaseStats() {
        try {
            const stats = {
                totalMutes: this.getMuteCount(),
                activeMutes: this.getMuteCount(null, null, true),
                guildsWithMuteSettings: 0,
                databaseSize: 0
            };

            // Sunucu sayısını al
            const guildCountStmt = this.db.prepare(`SELECT COUNT(DISTINCT guild_id) as count FROM mute_settings`);
            const guildCount = guildCountStmt.get();
            stats.guildsWithMuteSettings = guildCount ? guildCount.count : 0;

            // Database dosya boyutu
            const dataDir = path.join(__dirname, '../data');
            const dbPath = path.join(dataDir, 'bot.db');
            if (fs.existsSync(dbPath)) {
                stats.databaseSize = fs.statSync(dbPath).size;
            }

            return stats;
        } catch (error) {
            console.error('❌ Veritabanı istatistikleri alma hatası:', error);
            return null;
        }
    }

    // ======================= İNFAZ METODLARI =======================

    // İnfaz ekle
    addExecution(userId, moderatorId, reason) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO infazlar 
                (user_id, moderator_id, reason) 
                VALUES (?, ?, ?)
            `);
            const result = stmt.run(userId, moderatorId, reason);
            return result;
        } catch (error) {
            throw new Error(`İnfaz ekleme hatası: ${error.message}`);
        }
    }

    // İnfaz kaldır
    removeExecution(userId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM infazlar WHERE user_id = ?`);
            const result = stmt.run(userId);
            return result.changes > 0;
        } catch (error) {
            throw new Error(`İnfaz kaldırma hatası: ${error.message}`);
        }
    }

    // İnfaz kontrol et
    getExecution(userId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM infazlar WHERE user_id = ?`);
            const row = stmt.get(userId);
            return row || null;
        } catch (error) {
            throw new Error(`İnfaz kontrol hatası: ${error.message}`);
        }
    }

    // ======================= BLACKJACK METODLARI =======================

    // Blackjack oyununu kaydet
    saveBlackjackGame(userId, deck, playerHand, dealerHand, betAmount) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO blackjack_games (user_id, deck, player_hand, dealer_hand, bet_amount) 
                VALUES (?, ?, ?, ?, ?)
            `);
            stmt.run(userId, JSON.stringify(deck), JSON.stringify(playerHand), JSON.stringify(dealerHand), betAmount);
            return true;
        } catch (error) {
            console.error(`Blackjack kaydetme hatası: ${error.message}`);
            return false;
        }
    }

    // Aktif Blackjack oyununu getir
    getBlackjackGame(userId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM blackjack_games WHERE user_id = ?`);
            const row = stmt.get(userId);
            if (row) {
                return {
                    deck: JSON.parse(row.deck),
                    playerHand: JSON.parse(row.player_hand),
                    dealerHand: JSON.parse(row.dealer_hand),
                    betAmount: row.bet_amount
                };
            }
            return null;
        } catch (error) {
            console.error(`Blackjack alma hatası: ${error.message}`);
            return null;
        }
    }

    // Blackjack oyununu sil (oyun bitince)
    deleteBlackjackGame(userId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM blackjack_games WHERE user_id = ?`);
            stmt.run(userId);
            return true;
        } catch (error) {
            console.error(`Blackjack silme hatası: ${error.message}`);
            return false;
        }
    }

    // ======================= EKONOMİ METODLARI =======================

    // Kullanıcı bakiyesini getir
    getBalance(userId) {
        try {
            const stmt = this.db.prepare(`SELECT balance FROM economy WHERE user_id = ?`);
            const row = stmt.get(userId);
            return row ? row.balance : 0; // Varsayılan bakiye 0
        } catch (error) {
            console.error(`Bakiye alma hatası: ${error.message}`);
            return 0;
        }
    }

    // Kullanıcıya bakiye ekle
    addBalance(userId, amount) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO economy (user_id, balance) 
                VALUES (?, ?) 
                ON CONFLICT(user_id) DO UPDATE SET balance = balance + excluded.balance
            `);
            stmt.run(userId, amount);
            return this.getBalance(userId);
        } catch (error) {
            console.error(`Bakiye ekleme hatası: ${error.message}`);
            return false;
        }
    }

    // Kullanıcıdan bakiye düş (Atomik - Race condition korumalı)
    removeBalance(userId, amount) {
        try {
            const stmt = this.db.prepare(`UPDATE economy SET balance = balance - ? WHERE user_id = ? AND balance >= ?`);
            const result = stmt.run(amount, userId, amount);
            return result.changes > 0; // Eğer güncelleme yapıldıysa true, bakiye yetersizse false
        } catch (error) {
            console.error(`Bakiye düşme hatası: ${error.message}`);
            return false;
        }
    }

    // Günlük ödül zamanını getir
    getLastDaily(userId) {
        try {
            const stmt = this.db.prepare(`SELECT last_daily FROM economy WHERE user_id = ?`);
            const row = stmt.get(userId);
            return row ? row.last_daily : 0;
        } catch (error) {
            console.error(`Günlük ödül alma hatası: ${error.message}`);
            return 0;
        }
    }

    getDailyStreak(userId) {
        try {
            const row = this.db.prepare(`SELECT daily_streak FROM economy WHERE user_id = ?`).get(userId);
            return row ? row.daily_streak : 0;
        } catch (error) { return 0; }
    }

    // Günlük ödül zamanını ve streaki güncelle
    setLastDaily(userId, time, streak = 0) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO economy (user_id, last_daily, daily_streak) 
                VALUES (?, ?, ?) 
                ON CONFLICT(user_id) DO UPDATE SET last_daily = excluded.last_daily, daily_streak = excluded.daily_streak
            `);
            stmt.run(userId, time, streak);
            return true;
        } catch (error) {
            console.error(`Günlük ödül zamanı güncelleme hatası: ${error.message}`);
            return false;
        }
    }
    // İşlem (Transaction) kaydetme
    logTransaction(senderId, receiverId, amount, type = 'transfer') {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO transactions (sender_id, receiver_id, amount, type) 
                VALUES (?, ?, ?, ?)
            `);
            stmt.run(senderId, receiverId, amount, type);
            return true;
        } catch (error) {
            console.error(`İşlem kaydetme hatası: ${error.message}`);
            return false;
        }
    }

    // ======================= LEVEL SİSTEMİ METODLARI =======================

    // Level tablosunu oluştur (init fonksiyonundan ayrı olarak, güvenli şekilde çağrılabilir)
    initLevelTables() {
        try {
            // Kullanıcı level/xp tablosu
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS levels (
                    user_id TEXT NOT NULL,
                    guild_id TEXT NOT NULL,
                    xp INTEGER DEFAULT 0,
                    level INTEGER DEFAULT 0,
                    total_messages INTEGER DEFAULT 0,
                    last_xp_time INTEGER DEFAULT 0,
                    PRIMARY KEY (user_id, guild_id)
                )
            `).run();

            // Level sistemi ayarları tablosu (sunucu bazlı)
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS level_settings (
                    guild_id TEXT PRIMARY KEY,
                    enabled BOOLEAN DEFAULT true,
                    announce_channel_id TEXT,
                    level_roles TEXT DEFAULT '{}' 
                )
            `).run();

            // Index
            this.db.prepare(`
                CREATE INDEX IF NOT EXISTS idx_levels_guild_xp
                ON levels (guild_id, xp DESC)
            `).run();

            console.log('✅ Level sistemi tabloları oluşturuldu.');
        } catch (error) {
            console.error('❌ Level tabloları oluşturma hatası:', error.message);
        }
    }

    // --- Level Ayarları ---

    getLevelSettings(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM level_settings WHERE guild_id = ?`);
            return stmt.get(guildId) || null;
        } catch {
            return null;
        }
    }

    setLevelSettings(guildId, announceChannelId) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO level_settings (guild_id, enabled, announce_channel_id, level_roles)
                VALUES (?, true, ?, COALESCE((SELECT level_roles FROM level_settings WHERE guild_id = ?), '{}'))
            `);
            stmt.run(guildId, announceChannelId, guildId);
            return true;
        } catch (error) {
            console.error('Level ayarı kaydetme hatası:', error.message);
            return false;
        }
    }

    setLevelRoles(guildId, rolesObj) {
        try {
            const stmt = this.db.prepare(`
                UPDATE level_settings SET level_roles = ? WHERE guild_id = ?
            `);
            stmt.run(JSON.stringify(rolesObj), guildId);
            return true;
        } catch (error) {
            console.error('Level rolleri kaydetme hatası:', error.message);
            return false;
        }
    }

    getLevelRoles(guildId) {
        try {
            const settings = this.getLevelSettings(guildId);
            if (!settings || !settings.level_roles) return {};
            return JSON.parse(settings.level_roles);
        } catch {
            return {};
        }
    }

    // Level sistemi enabled/disabled toggle
    setLevelEnabled(guildId, enabled) {
        try {
            this.ensureLevelSettings(guildId);
            const stmt = this.db.prepare(`
                UPDATE level_settings SET enabled = ? WHERE guild_id = ?
            `);
            stmt.run(enabled ? 1 : 0, guildId);
            return true;
        } catch (error) {
            console.error('Level enabled güncelleme hatası:', error.message);
            return false;
        }
    }

    // Level settings kaydının var olduğundan emin ol
    ensureLevelSettings(guildId) {
        try {
            const existing = this.getLevelSettings(guildId);
            if (!existing) {
                const stmt = this.db.prepare(`
                    INSERT OR IGNORE INTO level_settings (guild_id, enabled, announce_channel_id, level_roles)
                    VALUES (?, 0, NULL, '{}')
                `);
                stmt.run(guildId);
            }
            return true;
        } catch (error) {
            console.error('Level settings ensure hatası:', error.message);
            return false;
        }
    }

    // Mute rolünü ayarla (sadece rol, mevcut ayarları koruyarak)
    setMuteRole(guildId, roleId) {
        try {
            const existing = this.getMuteSettings(guildId);
            if (existing) {
                const stmt = this.db.prepare(`
                    UPDATE mute_settings SET mute_role_id = ? WHERE guild_id = ?
                `);
                stmt.run(roleId, guildId);
            } else {
                const stmt = this.db.prepare(`
                    INSERT INTO mute_settings (guild_id, mute_role_id) VALUES (?, ?)
                `);
                stmt.run(guildId, roleId);
            }
            return true;
        } catch (error) {
            console.error('Mute rol ayarlama hatası:', error.message);
            return false;
        }
    }

    // --- Kullanıcı XP/Level ---

    getUserLevel(userId, guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM levels WHERE user_id = ? AND guild_id = ?`);
            return stmt.get(userId, guildId) || null;
        } catch {
            return null;
        }
    }

    addXp(userId, guildId, amount) {
        try {
            const existing = this.getUserLevel(userId, guildId);
            if (existing) {
                const stmt = this.db.prepare(`
                    UPDATE levels 
                    SET xp = xp + ?, total_messages = total_messages + 1, last_xp_time = ?
                    WHERE user_id = ? AND guild_id = ?
                `);
                stmt.run(amount, Date.now(), userId, guildId);
            } else {
                const stmt = this.db.prepare(`
                    INSERT INTO levels (user_id, guild_id, xp, level, total_messages, last_xp_time)
                    VALUES (?, ?, ?, 0, 1, ?)
                `);
                stmt.run(userId, guildId, amount, Date.now());
            }
            return this.getUserLevel(userId, guildId);
        } catch (error) {
            console.error('XP ekleme hatası:', error.message);
            return null;
        }
    }

    setUserLevel(userId, guildId, level) {
        try {
            const stmt = this.db.prepare(`
                UPDATE levels SET level = ? WHERE user_id = ? AND guild_id = ?
            `);
            stmt.run(level, userId, guildId);
            return true;
        } catch (error) {
            console.error('Level ayarlama hatası:', error.message);
            return false;
        }
    }

    setXpAndLevel(userId, guildId, xp, level) {
        try {
            const existing = this.getUserLevel(userId, guildId);
            if (existing) {
                const stmt = this.db.prepare(`
                    UPDATE levels 
                    SET xp = ?, level = ?
                    WHERE user_id = ? AND guild_id = ?
                `);
                stmt.run(xp, level, userId, guildId);
            } else {
                const stmt = this.db.prepare(`
                    INSERT INTO levels (user_id, guild_id, xp, level, total_messages, last_xp_time)
                    VALUES (?, ?, ?, ?, 0, ?)
                `);
                stmt.run(userId, guildId, xp, level, Date.now());
            }
            return true;
        } catch (error) {
            console.error('XP ve Level ayarlama hatası:', error.message);
            return false;
        }
    }

    getLastXpTime(userId, guildId) {
        try {
            const data = this.getUserLevel(userId, guildId);
            return data ? data.last_xp_time : 0;
        } catch {
            return 0;
        }
    }

    // Sıralama (leaderboard)
    getLevelLeaderboard(guildId, limit = 10) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM levels 
                WHERE guild_id = ? 
                ORDER BY xp DESC 
                LIMIT ?
            `);
            return stmt.all(guildId, limit);
        } catch {
            return [];
        }
    }

    // Kullanıcının sunucudaki sıralaması
    getUserRank(userId, guildId) {
        try {
            const stmt = this.db.prepare(`
                SELECT COUNT(*) + 1 as rank FROM levels
                WHERE guild_id = ? AND xp > (
                    SELECT COALESCE(xp, 0) FROM levels WHERE user_id = ? AND guild_id = ?
                )
            `);
            const result = stmt.get(guildId, userId, guildId);
            return result ? result.rank : 0;
        } catch {
            return 0;
        }
    }



    // ======================= BOOSTER ROLES METODLARI =======================

    addBoosterRole(guildId, roleId, emoji, name) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO booster_roles (guild_id, role_id, emoji, name)
                VALUES (?, ?, ?, ?)
            `);
            return stmt.run(guildId, roleId, emoji, name);
        } catch (error) {
            throw new Error(`Booster rol ekleme hatası: ${error.message}`);
        }
    }

    removeBoosterRole(guildId, roleId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM booster_roles WHERE guild_id = ? AND role_id = ?`);
            return stmt.run(guildId, roleId);
        } catch (error) {
            throw new Error(`Booster rol silme hatası: ${error.message}`);
        }
    }

    getBoosterRoles(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM booster_roles WHERE guild_id = ?`);
            return stmt.all(guildId) || [];
        } catch (error) {
            throw new Error(`Booster rolleri getirme hatası: ${error.message}`);
        }
    }

    // ======================= DONATE SİSTEMİ METODLARI =======================

    // Donate tablolarını oluştur (güvenli çağrılabilir)
    initDonateTables() {
        try {
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS donations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    sender_id TEXT NOT NULL,
                    receiver_id TEXT NOT NULL,
                    amount INTEGER NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS donater_totals (
                    receiver_id TEXT PRIMARY KEY,
                    total_amount INTEGER DEFAULT 0,
                    current_role TEXT DEFAULT NULL,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS donate_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                )
            `).run();

            // ═══════════════════════════════════════════════════════════
            // SUNUCUYA ÖZEL DONATE SİSTEMİ TABLOLARI
            // ═══════════════════════════════════════════════════════════

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS guild_donate_config (
                    guild_id TEXT PRIMARY KEY,
                    board_channel_id TEXT,
                    board_message_id TEXT
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS guild_donate_receivers (
                    guild_id TEXT,
                    user_id TEXT,
                    PRIMARY KEY (guild_id, user_id)
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS guild_donater_totals (
                    guild_id TEXT,
                    user_id TEXT,
                    total_amount INTEGER DEFAULT 0,
                    current_role TEXT DEFAULT NULL,
                    PRIMARY KEY (guild_id, user_id)
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS guild_donate_roles (
                    guild_id TEXT,
                    tier_key TEXT,
                    role_id TEXT,
                    PRIMARY KEY (guild_id, tier_key)
                )
            `).run();

            console.log('✅ Donate sistemi tabloları oluşturuldu.');
        } catch (error) {
            console.error('❌ Donate tabloları oluşturma hatası:', error.message);
        }
    }

    // Donate kaydı ekle (kimin kime kaç coin attığı)
    addDonation(senderId, receiverId, amount) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO donations (sender_id, receiver_id, amount)
                VALUES (?, ?, ?)
            `);
            const result = stmt.run(senderId, receiverId, amount);
            return result.lastInsertRowid;
        } catch (error) {
            console.error('Donate kaydı ekleme hatası:', error.message);
            return null;
        }
    }

    // Bir alıcının toplam donate miktarını güncelle
    updateDonaterTotal(receiverId, amount) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO donater_totals (receiver_id, total_amount, updated_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(receiver_id) DO UPDATE SET 
                    total_amount = total_amount + excluded.total_amount,
                    updated_at = CURRENT_TIMESTAMP
            `);
            stmt.run(receiverId, amount);
            return true;
        } catch (error) {
            console.error('Donater toplam güncelleme hatası:', error.message);
            return false;
        }
    }

    // Bir alıcının toplam donate verilerini getir
    getDonaterTotal(receiverId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM donater_totals WHERE receiver_id = ?`);
            return stmt.get(receiverId) || null;
        } catch (error) {
            console.error('Donater toplam alma hatası:', error.message);
            return null;
        }
    }

    // Tüm donater toplamlarını getir (büyükten küçüğe)
    getAllDonaterTotals() {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM donater_totals 
                WHERE total_amount > 0
                ORDER BY total_amount DESC
            `);
            return stmt.all();
        } catch (error) {
            console.error('Tüm donater toplamları alma hatası:', error.message);
            return [];
        }
    }

    // Donater rolünü güncelle
    setDonaterRole(receiverId, roleKey) {
        try {
            const stmt = this.db.prepare(`
                UPDATE donater_totals SET current_role = ?, updated_at = CURRENT_TIMESTAMP
                WHERE receiver_id = ?
            `);
            stmt.run(roleKey, receiverId);
            return true;
        } catch (error) {
            console.error('Donater rol güncelleme hatası:', error.message);
            return false;
        }
    }

    // Belirli alıcılar için son donate işlemlerini getir
    getRecentDonationsForTier(receiverIds, limit = 3) {
        try {
            if (!receiverIds || receiverIds.length === 0) return [];
            const placeholders = receiverIds.map(() => '?').join(',');
            const stmt = this.db.prepare(`
                SELECT * FROM donations
                WHERE receiver_id IN (${placeholders})
                ORDER BY created_at DESC
                LIMIT ?
            `);
            return stmt.all(...receiverIds, limit);
        } catch (error) {
            console.error('Son donate işlemleri alma hatası:', error.message);
            return [];
        }
    }

    // Bir alıcıya yapılan tüm donate kayıtlarını getir
    getDonationsForReceiver(receiverId, limit = 50) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM donations
                WHERE receiver_id = ?
                ORDER BY created_at DESC
                LIMIT ?
            `);
            return stmt.all(receiverId, limit);
        } catch (error) {
            console.error('Alıcı donate kayıtları alma hatası:', error.message);
            return [];
        }
    }

    // Bir gönderici tarafından yapılan tüm donate kayıtlarını getir
    getDonationsBySender(senderId, limit = 50) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM donations
                WHERE sender_id = ?
                ORDER BY created_at DESC
                LIMIT ?
            `);
            return stmt.all(senderId, limit);
        } catch (error) {
            console.error('Gönderici donate kayıtları alma hatası:', error.message);
            return [];
        }
    }

    // Donate sistemi mesaj ID'lerini kaydet
    setDonateMessageIds(value) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO donate_settings (key, value)
                VALUES ('message_ids', ?)
            `);
            stmt.run(value);
            return true;
        } catch (error) {
            console.error('Donate mesaj ID kaydetme hatası:', error.message);
            return false;
        }
    }

    // Donate sistemi mesaj ID'lerini getir
    getDonateMessageIds() {
        try {
            const stmt = this.db.prepare(`SELECT value FROM donate_settings WHERE key = 'message_ids'`);
            const row = stmt.get();
            return row ? row.value : null;
        } catch (error) {
            console.error('Donate mesaj ID alma hatası:', error.message);
            return null;
        }
    }

    // ======================= SUNUCUYA ÖZEL DONATE METODLARI =======================

    getGuildDonateConfig(guildId) {
        try {
            return this.db.prepare(`SELECT * FROM guild_donate_config WHERE guild_id = ?`).get(guildId) || null;
        } catch (error) { return null; }
    }

    setGuildDonateBoardChannel(guildId, channelId) {
        try {
            this.db.prepare(`
                INSERT INTO guild_donate_config (guild_id, board_channel_id) VALUES (?, ?)
                ON CONFLICT(guild_id) DO UPDATE SET board_channel_id = excluded.board_channel_id
            `).run(guildId, channelId);
        } catch (error) { }
    }

    setGuildDonateMessageId(guildId, messageId) {
        try {
            this.db.prepare(`
                INSERT INTO guild_donate_config (guild_id, board_message_id) VALUES (?, ?)
                ON CONFLICT(guild_id) DO UPDATE SET board_message_id = excluded.board_message_id
            `).run(guildId, messageId);
        } catch (error) { }
    }

    getGuildDonateReceivers(guildId) {
        try {
            const rows = this.db.prepare(`SELECT user_id FROM guild_donate_receivers WHERE guild_id = ?`).all(guildId);
            return rows.map(r => r.user_id);
        } catch (error) { return []; }
    }

    isGuildDonateReceiver(guildId, userId) {
        try {
            const row = this.db.prepare(`SELECT 1 FROM guild_donate_receivers WHERE guild_id = ? AND user_id = ?`).get(guildId, userId);
            return !!row;
        } catch (error) { return false; }
    }

    toggleGuildDonateReceiver(guildId, userId) {
        try {
            const isReceiver = this.isGuildDonateReceiver(guildId, userId);
            if (isReceiver) {
                this.db.prepare(`DELETE FROM guild_donate_receivers WHERE guild_id = ? AND user_id = ?`).run(guildId, userId);
                return false; // Silindi
            } else {
                this.db.prepare(`INSERT INTO guild_donate_receivers (guild_id, user_id) VALUES (?, ?)`).run(guildId, userId);
                return true; // Eklendi
            }
        } catch (error) { return null; }
    }

    addGuildDonaterTotal(guildId, userId, amount) {
        try {
            this.db.prepare(`
                INSERT INTO guild_donater_totals (guild_id, user_id, total_amount)
                VALUES (?, ?, ?)
                ON CONFLICT(guild_id, user_id) DO UPDATE SET total_amount = total_amount + excluded.total_amount
            `).run(guildId, userId, amount);
        } catch (error) { }
    }

    getGuildDonaterTotal(guildId, userId) {
        try {
            return this.db.prepare(`SELECT * FROM guild_donater_totals WHERE guild_id = ? AND user_id = ?`).get(guildId, userId) || null;
        } catch (error) { return null; }
    }

    setGuildDonaterRole(guildId, userId, roleKey) {
        try {
            this.db.prepare(`UPDATE guild_donater_totals SET current_role = ? WHERE guild_id = ? AND user_id = ?`).run(roleKey, guildId, userId);
        } catch (error) { }
    }

    getAllGuildDonaterTotals(guildId) {
        try {
            return this.db.prepare(`SELECT * FROM guild_donater_totals WHERE guild_id = ? ORDER BY total_amount DESC`).all(guildId);
        } catch (error) { return []; }
    }

    setGuildDonateRole(guildId, tierKey, roleId) {
        try {
            this.db.prepare(`
                INSERT INTO guild_donate_roles (guild_id, tier_key, role_id) VALUES (?, ?, ?)
                ON CONFLICT(guild_id, tier_key) DO UPDATE SET role_id = excluded.role_id
            `).run(guildId, tierKey, roleId);
        } catch (error) { }
    }

    getGuildDonateRole(guildId, tierKey) {
        try {
            const row = this.db.prepare(`SELECT role_id FROM guild_donate_roles WHERE guild_id = ? AND tier_key = ?`).get(guildId, tierKey);
            return row ? row.role_id : null;
        } catch (error) { return null; }
    }

    getAllGuildDonateRoles(guildId) {
        try {
            const rows = this.db.prepare(`SELECT tier_key, role_id FROM guild_donate_roles WHERE guild_id = ?`).all(guildId);
            const roles = {};
            for (const row of rows) {
                roles[row.tier_key] = row.role_id;
            }
            return roles;
        } catch (error) { return {}; }
    }

    // ======================= AFK METODLARI =======================

    getAfkUsers() {
        try {
            const rows = this.db.prepare(`SELECT * FROM afk_users`).all();
            const map = new Map();
            rows.forEach(row => {
                map.set(row.id, {
                    reason: row.reason,
                    time: row.time,
                    originalNickname: row.original_nickname,
                    nicknameChanged: row.nickname_changed === 1,
                    userId: row.user_id,
                    guildId: row.guild_id,
                    username: row.username
                });
            });
            return map;
        } catch (error) {
            console.error('AFK kullanıcıları getirme hatası:', error);
            return new Map();
        }
    }

    setAfkUser(id, data) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO afk_users 
                (id, reason, time, original_nickname, nickname_changed, user_id, guild_id, username)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);
            stmt.run(id, data.reason, data.time, data.originalNickname, data.nicknameChanged ? 1 : 0, data.userId, data.guildId, data.username);
        } catch (error) {
            console.error('AFK ekleme hatası:', error);
        }
    }

    deleteAfkUser(id) {
        try {
            this.db.prepare(`DELETE FROM afk_users WHERE id = ?`).run(id);
        } catch (error) {
            console.error('AFK silme hatası:', error);
        }
    }

    // ======================= CUSTOM COMMANDS & PERMISSIONS =======================

    getCustomCommands() {
        try {
            const rows = this.db.prepare(`SELECT * FROM custom_commands`).all();
            const obj = {};
            rows.forEach(row => {
                if (!obj[row.guild_id]) obj[row.guild_id] = {};
                obj[row.guild_id][row.command_name] = {
                    roleId: row.role_id,
                    roleName: row.role_name,
                    usageCount: row.usage_count,
                    lastUsed: row.last_used,
                    lastAction: row.last_action
                };
            });
            return obj;
        } catch (error) {
            console.error('Özel komutları getirme hatası:', error);
            return {};
        }
    }

    setCustomCommands(data) {
        try {
            this.db.prepare('BEGIN').run();
            this.db.prepare('DELETE FROM custom_commands').run();
            const stmt = this.db.prepare(`
                INSERT INTO custom_commands 
                (guild_id, command_name, role_id, role_name, usage_count, last_used, last_action)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);
            for (const [guildId, commands] of Object.entries(data)) {
                for (const [cmdName, cmdData] of Object.entries(commands)) {
                    stmt.run(guildId, cmdName, cmdData.roleId, cmdData.roleName, cmdData.usageCount || 0, cmdData.lastUsed, cmdData.lastAction);
                }
            }
            this.db.prepare('COMMIT').run();
        } catch (error) {
            if (this.db.inTransaction) this.db.prepare('ROLLBACK').run();
            console.error('Özel komutları kaydetme hatası:', error);
        }
    }

    getCommandPermissions() {
        try {
            const rows = this.db.prepare(`SELECT * FROM command_permissions`).all();
            const obj = {};
            rows.forEach(row => {
                if (!obj[row.guild_id]) obj[row.guild_id] = {};
                if (!obj[row.guild_id][row.command_name]) obj[row.guild_id][row.command_name] = [];
                obj[row.guild_id][row.command_name].push(row.user_id);
            });
            return obj;
        } catch (error) {
            console.error('Komut izinlerini getirme hatası:', error);
            return {};
        }
    }

    setCommandPermissions(data) {
        try {
            this.db.prepare('BEGIN').run();
            this.db.prepare('DELETE FROM command_permissions').run();
            const stmt = this.db.prepare(`
                INSERT INTO command_permissions (guild_id, command_name, user_id)
                VALUES (?, ?, ?)
            `);
            for (const [guildId, commands] of Object.entries(data)) {
                for (const [cmdName, users] of Object.entries(commands)) {
                    for (const userId of users) {
                        stmt.run(guildId, cmdName, userId);
                    }
                }
            }
            this.db.prepare('COMMIT').run();
        } catch (error) {
            if (this.db.inTransaction) this.db.prepare('ROLLBACK').run();
            console.error('Komut izinlerini kaydetme hatası:', error);
        }
    }

    // ======================= MODERASYON LOG METODLARI =======================

    addBanLog(guildId, userId, userTag, moderatorId, moderatorTag, reason, duration = 'Süresiz') {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO ban_logs (guild_id, user_id, user_tag, moderator_id, moderator_tag, reason, duration, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'active')
            `);
            const result = stmt.run(guildId, userId, userTag, moderatorId, moderatorTag, reason, duration || 'Süresiz');
            return result.lastInsertRowid;
        } catch (error) {
            console.error('Ban log ekleme hatası:', error);
            return null;
        }
    }

    markBanLogUnbanned(guildId, userId, unbannedById = null, unbannedByTag = null) {
        try {
            const stmt = this.db.prepare(`
                UPDATE ban_logs 
                SET status = 'unbanned', unbanned_at = CURRENT_TIMESTAMP, unbanned_by_id = ?, unbanned_by_tag = ?
                WHERE guild_id = ? AND user_id = ? AND status = 'active'
            `);
            return stmt.run(unbannedById, unbannedByTag, guildId, userId);
        } catch (error) {
            console.error('Ban unban güncelleme hatası:', error);
            return null;
        }
    }

    markAllBansUnbanned(guildId, unbannedById = null, unbannedByTag = null) {
        try {
            const stmt = this.db.prepare(`
                UPDATE ban_logs 
                SET status = 'unbanned', unbanned_at = CURRENT_TIMESTAMP, unbanned_by_id = ?, unbanned_by_tag = ?
                WHERE guild_id = ? AND status = 'active'
            `);
            return stmt.run(unbannedById, unbannedByTag, guildId);
        } catch (error) {
            console.error('Ban affı güncelleme hatası:', error);
            return null;
        }
    }

    getUserBanHistory(guildId, userId) {
        try {
            return this.db.prepare(`
                SELECT * FROM ban_logs 
                WHERE guild_id = ? AND user_id = ?
                ORDER BY id DESC
            `).all(guildId, userId);
        } catch (error) {
            console.error('Kullanıcı ban geçmişi getirme hatası:', error);
            return [];
        }
    }

    getUserBanStats(guildId, userId) {
        try {
            const logs = this.getUserBanHistory(guildId, userId);
            const total = logs.length;
            const active = logs.filter(l => l.status === 'active').length;
            const unbanned = logs.filter(l => l.status === 'unbanned').length;
            const permanent = logs.filter(l => !l.duration || l.duration === 'Süresiz' || l.duration === 'Permanent').length;
            const temporary = total - permanent;
            const lastBan = logs.length > 0 ? logs[0].created_at : null;

            return {
                total,
                active,
                unbanned,
                permanent,
                temporary,
                lastBan,
                logs
            };
        } catch (error) {
            console.error('Kullanıcı ban istatistik hatası:', error);
            return { total: 0, active: 0, unbanned: 0, permanent: 0, temporary: 0, lastBan: null, logs: [] };
        }
    }

    getGuildBanHistory(guildId, query = '', page = 1, limit = 20) {
        try {
            const offset = (page - 1) * limit;
            let sql = `SELECT * FROM ban_logs WHERE guild_id = ?`;
            let countSql = `SELECT COUNT(*) as count FROM ban_logs WHERE guild_id = ?`;
            const params = [guildId];
            const countParams = [guildId];

            if (query && query.trim()) {
                const searchStr = `%${query.trim()}%`;
                sql += ` AND (user_id LIKE ? OR user_tag LIKE ? OR moderator_tag LIKE ? OR reason LIKE ?)`;
                countSql += ` AND (user_id LIKE ? OR user_tag LIKE ? OR moderator_tag LIKE ? OR reason LIKE ?)`;
                params.push(searchStr, searchStr, searchStr, searchStr);
                countParams.push(searchStr, searchStr, searchStr, searchStr);
            }

            sql += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
            params.push(limit, offset);

            const total = this.db.prepare(countSql).get(...countParams)?.count || 0;
            const logs = this.db.prepare(sql).all(...params);

            return { total, page, limit, totalPages: Math.ceil(total / limit) || 1, logs };
        } catch (error) {
            console.error('Sunucu ban geçmişi getirme hatası:', error);
            return { total: 0, page: 1, limit: 20, totalPages: 1, logs: [] };
        }
    }

    getBanLog(id) {
        try {
            return this.db.prepare(`SELECT * FROM ban_logs WHERE id = ?`).get(id) || null;
        } catch (error) {
            console.error('Ban log getirme hatası:', error);
            return null;
        }
    }

    // === BAN AYARLARI METODLARI ===

    getBanSettings(guildId) {
        try {
            let row = this.db.prepare('SELECT * FROM ban_settings WHERE guild_id = ?').get(guildId);
            if (!row) {
                this.db.prepare('INSERT OR IGNORE INTO ban_settings (guild_id) VALUES (?)').run(guildId);
                row = this.db.prepare('SELECT * FROM ban_settings WHERE guild_id = ?').get(guildId);
            }
            return row;
        } catch (error) {
            console.error('Ban ayarları getirme hatası:', error);
            return { guild_id: guildId, ban_limit: 0, ban_limit_duration: 3600, ban_role_id: null, ban_confirm: 1, ban_reason_required: 0, ban_gif_url: null };
        }
    }

    updateBanSetting(guildId, key, value) {
        try {
            // Önce satırın olduğundan emin ol
            this.db.prepare('INSERT OR IGNORE INTO ban_settings (guild_id) VALUES (?)').run(guildId);
            const allowed = ['ban_limit', 'ban_limit_duration', 'ban_role_id', 'ban_confirm', 'ban_reason_required', 'ban_gif_url'];
            if (!allowed.includes(key)) throw new Error('Geçersiz ayar: ' + key);
            this.db.prepare(`UPDATE ban_settings SET ${key} = ? WHERE guild_id = ?`).run(value, guildId);
            return true;
        } catch (error) {
            console.error('Ban ayarı güncelleme hatası:', error);
            return false;
        }
    }

    // --- KİCK SİSTEMİ AYARLARI ---
    
    getKickSettings(guildId) {
        try {
            let row = this.db.prepare('SELECT * FROM kick_settings WHERE guild_id = ?').get(guildId);
            if (!row) {
                this.db.prepare('INSERT OR IGNORE INTO kick_settings (guild_id) VALUES (?)').run(guildId);
                row = this.db.prepare('SELECT * FROM kick_settings WHERE guild_id = ?').get(guildId);
            }
            // Ayrıca log kanalını da getirmemiz gerekebilir (kick_log tablosundan)
            const logRow = this.db.prepare('SELECT * FROM kick_log WHERE guild_id = ?').get(guildId);
            if (logRow) {
                row.kick_log_channel = logRow.log_channel_id;
            } else {
                row.kick_log_channel = null;
            }
            return row;
        } catch (error) {
            console.error('Kick ayarları getirme hatası:', error);
            return { guild_id: guildId, kick_limit: 0, kick_limit_duration: 3600, kick_role_id: null, kick_gif_url: null, kick_log_channel: null };
        }
    }

    updateKickSetting(guildId, key, value) {
        try {
            // Eğer log kanalı güncelleniyorsa, eski yapı olan kick_log tablosunu kullanalım
            if (key === 'kick_log_channel') {
                if (value === null) {
                    this.deleteKickLogChannel(guildId);
                } else {
                    this.setKickLogChannel(guildId, value);
                }
                return true;
            }
            
            this.db.prepare('INSERT OR IGNORE INTO kick_settings (guild_id) VALUES (?)').run(guildId);
            const allowed = ['kick_limit', 'kick_limit_duration', 'kick_role_id', 'kick_gif_url'];
            if (!allowed.includes(key)) throw new Error('Geçersiz ayar: ' + key);
            this.db.prepare(`UPDATE kick_settings SET ${key} = ? WHERE guild_id = ?`).run(value, guildId);
            return true;
        } catch (error) {
            console.error('Kick ayarı güncelleme hatası:', error);
            return false;
        }
    }

    addKickLog(guildId, userId, userTag, moderatorId, moderatorTag, reason) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO kick_logs (guild_id, user_id, user_tag, moderator_id, moderator_tag, reason)
                VALUES (?, ?, ?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, userId, userTag, moderatorId, moderatorTag, reason);
            return result.lastInsertRowid;
        } catch (error) {
            console.error('Kick log ekleme hatası:', error);
            return null;
        }
    }

    getKickLog(id) {
        try {
            return this.db.prepare(`SELECT * FROM kick_logs WHERE id = ?`).get(id) || null;
        } catch (error) {
            console.error('Kick log getirme hatası:', error);
            return null;
        }
    }

    addJailLog(guildId, userId, userTag, moderatorId, moderatorTag, reason, duration) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO jail_logs (guild_id, user_id, user_tag, moderator_id, moderator_tag, reason, duration)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, userId, userTag, moderatorId, moderatorTag, reason, duration);
            return result.lastInsertRowid;
        } catch (error) {
            console.error('Jail log ekleme hatası:', error);
            return null;
        }
    }

    getJailLog(id) {
        try {
            return this.db.prepare(`SELECT * FROM jail_logs WHERE id = ?`).get(id) || null;
        } catch (error) {
            console.error('Jail log getirme hatası:', error);
            return null;
        }
    }

    addMuteLog(guildId, userId, userTag, moderatorId, moderatorTag, reason, duration) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO mute_logs (guild_id, user_id, user_tag, moderator_id, moderator_tag, reason, duration)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, userId, userTag, moderatorId, moderatorTag, reason, duration);
            return result.lastInsertRowid;
        } catch (error) {
            console.error('Mute log ekleme hatası:', error);
            return null;
        }
    }

    getMuteLog(id) {
        try {
            return this.db.prepare(`SELECT * FROM mute_logs WHERE id = ?`).get(id) || null;
        } catch (error) {
            console.error('Mute log getirme hatası:', error);
            return null;
        }
    }

    // ======================= AI MEMORY =======================
    setAIMemory(userId, memoryData) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO ai_memory (user_id, memory_data, last_updated)
                VALUES (?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(user_id) DO UPDATE SET 
                    memory_data = excluded.memory_data,
                    last_updated = CURRENT_TIMESTAMP
            `);
            stmt.run(userId, JSON.stringify(memoryData));
            return true;
        } catch (error) {
            console.error('AI Memory kaydetme hatası:', error.message);
            return false;
        }
    }

    getAIMemory(userId) {
        try {
            const stmt = this.db.prepare(`SELECT memory_data FROM ai_memory WHERE user_id = ?`);
            const row = stmt.get(userId);
            if (row && row.memory_data) {
                return JSON.parse(row.memory_data);
            }
            return {};
        } catch (error) {
            console.error('AI Memory alma hatası:', error.message);
            return {};
        }
    }
    // ======================= WEBHOOK METODLARI =======================

    /**
     * Webhook kaydet veya güncelle
     */
    setWebhook(guildId, channelId, webhookId, webhookToken, webhookUrl, logCategory) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO webhooks (guild_id, channel_id, webhook_id, webhook_token, webhook_url, log_category) 
                VALUES (?, ?, ?, ?, ?, ?)
            `);
            return stmt.run(guildId, channelId, webhookId, webhookToken, webhookUrl, logCategory);
        } catch (error) {
            console.error(`Webhook kaydetme hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Belirli bir kanal ve kategori için webhook'u getir
     */
    getWebhook(guildId, channelId, logCategory) {
        try {
            const stmt = this.db.prepare(
                `SELECT * FROM webhooks WHERE guild_id = ? AND channel_id = ? AND log_category = ?`
            );
            return stmt.get(guildId, channelId, logCategory) || null;
        } catch (error) {
            console.error(`Webhook alma hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Belirli bir kanal ve kategori için webhook'u sil
     */
    deleteWebhook(guildId, channelId, logCategory) {
        try {
            const stmt = this.db.prepare(
                `DELETE FROM webhooks WHERE guild_id = ? AND channel_id = ? AND log_category = ?`
            );
            return stmt.run(guildId, channelId, logCategory);
        } catch (error) {
            console.error(`Webhook silme hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Bir sunucunun tüm webhook kayıtlarını sil
     */
    deleteAllWebhooks(guildId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM webhooks WHERE guild_id = ?`);
            return stmt.run(guildId);
        } catch (error) {
            console.error(`Tüm webhook'ları silme hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Bir sunucunun tüm webhook kayıtlarını listele
     */
    getWebhooksByGuild(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM webhooks WHERE guild_id = ?`);
            return stmt.all(guildId) || [];
        } catch (error) {
            console.error(`Webhook listeleme hatası: ${error.message}`);
            return [];
        }
    }

    // ======================= KOMUT AYAR SİSTEMİ METODLARI =======================

    /**
     * Bir komutun sunucu ayarını getir
     */
    getCommandSetting(guildId, commandName) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM command_settings WHERE guild_id = ? AND command_name = ?`);
            const row = stmt.get(guildId, commandName);
            if (row) {
                row.allowed_roles = JSON.parse(row.allowed_roles || '[]');
                row.denied_roles = JSON.parse(row.denied_roles || '[]');
                row.allowed_channels = JSON.parse(row.allowed_channels || '[]');
                row.denied_channels = JSON.parse(row.denied_channels || '[]');
            }
            return row || null;
        } catch (error) {
            console.error(`Komut ayarı alma hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Bir komutun sunucu ayarını oluştur veya güncelle
     */
    upsertCommandSetting(guildId, commandName, data) {
        try {
            const existing = this.getCommandSetting(guildId, commandName);
            if (existing) {
                const updates = [];
                const values = [];
                if (data.enabled !== undefined) { updates.push('enabled = ?'); values.push(data.enabled ? 1 : 0); }
                if (data.allowed_roles !== undefined) { updates.push('allowed_roles = ?'); values.push(JSON.stringify(data.allowed_roles)); }
                if (data.denied_roles !== undefined) { updates.push('denied_roles = ?'); values.push(JSON.stringify(data.denied_roles)); }
                if (data.allowed_channels !== undefined) { updates.push('allowed_channels = ?'); values.push(JSON.stringify(data.allowed_channels)); }
                if (data.denied_channels !== undefined) { updates.push('denied_channels = ?'); values.push(JSON.stringify(data.denied_channels)); }
                if (data.cooldown_ms !== undefined) { updates.push('cooldown_ms = ?'); values.push(data.cooldown_ms); }
                if (data.updated_by) { updates.push('updated_by = ?'); values.push(data.updated_by); }
                updates.push('updated_at = ?'); values.push(Date.now());
                values.push(guildId, commandName);
                const stmt = this.db.prepare(`UPDATE command_settings SET ${updates.join(', ')} WHERE guild_id = ? AND command_name = ?`);
                return stmt.run(...values);
            } else {
                const stmt = this.db.prepare(`
                    INSERT INTO command_settings (guild_id, command_name, enabled, allowed_roles, denied_roles, allowed_channels, denied_channels, cooldown_ms, updated_by, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `);
                return stmt.run(
                    guildId, commandName,
                    data.enabled !== undefined ? (data.enabled ? 1 : 0) : 1,
                    JSON.stringify(data.allowed_roles || []),
                    JSON.stringify(data.denied_roles || []),
                    JSON.stringify(data.allowed_channels || []),
                    JSON.stringify(data.denied_channels || []),
                    data.cooldown_ms || null,
                    data.updated_by || null,
                    Date.now()
                );
            }
        } catch (error) {
            console.error(`Komut ayarı güncelleme hatası: ${error.message}`);
            throw error;
        }
    }

    /**
     * Bir komutun ayarlarını sıfırla
     */
    resetCommandSetting(guildId, commandName) {
        try {
            const stmt = this.db.prepare(`DELETE FROM command_settings WHERE guild_id = ? AND command_name = ?`);
            return stmt.run(guildId, commandName);
        } catch (error) {
            console.error(`Komut ayarı sıfırlama hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Sunucudaki tüm komut ayarlarını getir
     */
    getAllCommandSettings(guildId) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM command_settings WHERE guild_id = ?`);
            const rows = stmt.all(guildId);
            return rows.map(row => {
                row.allowed_roles = JSON.parse(row.allowed_roles || '[]');
                row.denied_roles = JSON.parse(row.denied_roles || '[]');
                row.allowed_channels = JSON.parse(row.allowed_channels || '[]');
                row.denied_channels = JSON.parse(row.denied_channels || '[]');
                return row;
            });
        } catch (error) {
            console.error(`Tüm komut ayarları alma hatası: ${error.message}`);
            return [];
        }
    }

    // ======================= SES AKTİVİTE METODLARI =======================

    /**
     * Ses süresini günlük olarak ekle (UPSERT)
     */
    addVoiceSeconds(guildId, userId, date, seconds) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO voice_activity (guild_id, user_id, date, seconds)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(guild_id, user_id, date) DO UPDATE SET seconds = seconds + ?
            `);
            return stmt.run(guildId, userId, date, seconds, seconds);
        } catch (error) {
            console.error(`Ses aktivitesi ekleme hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Kullanıcının ses aktivitesini zaman aralığına göre getir
     * @param {number|null} days - null ise tüm zamanlar
     */
    getVoiceActivity(guildId, userId, days) {
        try {
            if (days === null) {
                const stmt = this.db.prepare(`
                    SELECT COALESCE(SUM(seconds), 0) as total_seconds FROM voice_activity
                    WHERE guild_id = ? AND user_id = ?
                `);
                return stmt.get(guildId, userId);
            }
            const startDate = new Date();
            startDate.setUTCDate(startDate.getUTCDate() - days);
            const dateStr = startDate.toISOString().split('T')[0];
            const stmt = this.db.prepare(`
                SELECT COALESCE(SUM(seconds), 0) as total_seconds FROM voice_activity
                WHERE guild_id = ? AND user_id = ? AND date >= ?
            `);
            return stmt.get(guildId, userId, dateStr);
        } catch (error) {
            console.error(`Ses aktivitesi alma hatası: ${error.message}`);
            return { total_seconds: 0 };
        }
    }

    /**
     * Ses liderlik tablosu
     */
    getVoiceLeaderboard(guildId, days, limit = 10, offset = 0) {
        try {
            let query, params;
            if (days === null) {
                query = `
                    SELECT user_id, SUM(seconds) as total_seconds FROM voice_activity
                    WHERE guild_id = ?
                    GROUP BY user_id ORDER BY total_seconds DESC LIMIT ? OFFSET ?
                `;
                params = [guildId, limit, offset];
            } else {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                const dateStr = startDate.toISOString().split('T')[0];
                query = `
                    SELECT user_id, SUM(seconds) as total_seconds FROM voice_activity
                    WHERE guild_id = ? AND date >= ?
                    GROUP BY user_id ORDER BY total_seconds DESC LIMIT ? OFFSET ?
                `;
                params = [guildId, dateStr, limit, offset];
            }
            return this.db.prepare(query).all(...params);
        } catch (error) {
            console.error(`Ses liderlik tablosu hatası: ${error.message}`);
            return [];
        }
    }

    /**
     * Ses liderlik tablosundaki toplam kullanıcı sayısı
     */
    getVoiceLeaderboardCount(guildId, days) {
        try {
            let query, params;
            if (days === null) {
                query = `SELECT COUNT(DISTINCT user_id) as count FROM voice_activity WHERE guild_id = ?`;
                params = [guildId];
            } else {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                const dateStr = startDate.toISOString().split('T')[0];
                query = `SELECT COUNT(DISTINCT user_id) as count FROM voice_activity WHERE guild_id = ? AND date >= ?`;
                params = [guildId, dateStr];
            }
            return this.db.prepare(query).get(...params)?.count || 0;
        } catch (error) {
            return 0;
        }
    }

    // ======================= MESAJ AKTİVİTE METODLARI =======================

    /**
     * Mesaj sayısını günlük olarak artır (UPSERT)
     */
    incrementMessageCount(guildId, userId, channelId, date) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO message_activity (guild_id, user_id, channel_id, date, count)
                VALUES (?, ?, ?, ?, 1)
                ON CONFLICT(guild_id, user_id, date) DO UPDATE SET count = count + 1
            `);
            return stmt.run(guildId, userId, channelId, date);
        } catch (error) {
            console.error(`Mesaj aktivitesi ekleme hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Kullanıcının mesaj aktivitesini zaman aralığına göre getir
     */
    getMessageActivity(guildId, userId, days) {
        try {
            if (days === null) {
                const stmt = this.db.prepare(`
                    SELECT COALESCE(SUM(count), 0) as total_count FROM message_activity
                    WHERE guild_id = ? AND user_id = ?
                `);
                return stmt.get(guildId, userId);
            }
            const startDate = new Date();
            startDate.setUTCDate(startDate.getUTCDate() - days);
            const dateStr = startDate.toISOString().split('T')[0];
            const stmt = this.db.prepare(`
                SELECT COALESCE(SUM(count), 0) as total_count FROM message_activity
                WHERE guild_id = ? AND user_id = ? AND date >= ?
            `);
            return stmt.get(guildId, userId, dateStr);
        } catch (error) {
            console.error(`Mesaj aktivitesi alma hatası: ${error.message}`);
            return { total_count: 0 };
        }
    }

    /**
     * Mesaj liderlik tablosu
     */
    getMessageLeaderboard(guildId, days, limit = 10, offset = 0) {
        try {
            let query, params;
            if (days === null) {
                query = `
                    SELECT user_id, SUM(count) as total_count FROM message_activity
                    WHERE guild_id = ?
                    GROUP BY user_id ORDER BY total_count DESC LIMIT ? OFFSET ?
                `;
                params = [guildId, limit, offset];
            } else {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                const dateStr = startDate.toISOString().split('T')[0];
                query = `
                    SELECT user_id, SUM(count) as total_count FROM message_activity
                    WHERE guild_id = ? AND date >= ?
                    GROUP BY user_id ORDER BY total_count DESC LIMIT ? OFFSET ?
                `;
                params = [guildId, dateStr, limit, offset];
            }
            return this.db.prepare(query).all(...params);
        } catch (error) {
            console.error(`Mesaj liderlik tablosu hatası: ${error.message}`);
            return [];
        }
    }

    /**
     * Mesaj liderlik tablosundaki toplam kullanıcı sayısı
     */
    getMessageLeaderboardCount(guildId, days) {
        try {
            let query, params;
            if (days === null) {
                query = `SELECT COUNT(DISTINCT user_id) as count FROM message_activity WHERE guild_id = ?`;
                params = [guildId];
            } else {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                const dateStr = startDate.toISOString().split('T')[0];
                query = `SELECT COUNT(DISTINCT user_id) as count FROM message_activity WHERE guild_id = ? AND date >= ?`;
                params = [guildId, dateStr];
            }
            return this.db.prepare(query).get(...params)?.count || 0;
        } catch (error) {
            return 0;
        }
    }

    /**
     * Kullanıcının mesaj sıralamasını döndürür
     * @returns {{ rank: number, total: number }}
     */
    getMessageRank(guildId, userId, days) {
        try {
            let dateFilter = '';
            const params = [guildId];
            if (days !== null) {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                dateFilter = ' AND date >= ?';
                params.push(startDate.toISOString().split('T')[0]);
            }

            // Kullanıcının toplam mesajı
            const userTotal = this.db.prepare(`
                SELECT COALESCE(SUM(count), 0) as total FROM message_activity
                WHERE guild_id = ? AND user_id = ?${dateFilter}
            `).get(guildId, userId, ...(days !== null ? [params[1]] : []));

            // Ondan yüksek kaç kişi var
            const rankResult = this.db.prepare(`
                SELECT COUNT(*) as rank FROM (
                    SELECT user_id FROM message_activity
                    WHERE guild_id = ?${dateFilter}
                    GROUP BY user_id
                    HAVING SUM(count) > ?
                )
            `).get(...params, userTotal?.total || 0);

            const totalResult = this.db.prepare(`
                SELECT COUNT(DISTINCT user_id) as total FROM message_activity
                WHERE guild_id = ?${dateFilter}
            `).get(...params);

            return {
                rank: (rankResult?.rank || 0) + 1,
                total: totalResult?.total || 0
            };
        } catch (error) {
            console.error(`Mesaj rank alma hatası: ${error.message}`);
            return { rank: 0, total: 0 };
        }
    }

    /**
     * Kullanıcının ses sıralamasını döndürür
     * @returns {{ rank: number, total: number }}
     */
    getVoiceRank(guildId, userId, days) {
        try {
            let dateFilter = '';
            const params = [guildId];
            if (days !== null) {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                dateFilter = ' AND date >= ?';
                params.push(startDate.toISOString().split('T')[0]);
            }

            const userTotal = this.db.prepare(`
                SELECT COALESCE(SUM(seconds), 0) as total FROM voice_activity
                WHERE guild_id = ? AND user_id = ?${dateFilter}
            `).get(guildId, userId, ...(days !== null ? [params[1]] : []));

            const rankResult = this.db.prepare(`
                SELECT COUNT(*) as rank FROM (
                    SELECT user_id FROM voice_activity
                    WHERE guild_id = ?${dateFilter}
                    GROUP BY user_id
                    HAVING SUM(seconds) > ?
                )
            `).get(...params, userTotal?.total || 0);

            const totalResult = this.db.prepare(`
                SELECT COUNT(DISTINCT user_id) as total FROM voice_activity
                WHERE guild_id = ?${dateFilter}
            `).get(...params);

            return {
                rank: (rankResult?.rank || 0) + 1,
                total: totalResult?.total || 0
            };
        } catch (error) {
            console.error(`Ses rank alma hatası: ${error.message}`);
            return { rank: 0, total: 0 };
        }
    }

    /**
     * Sunucunun toplam mesaj sayısını döndürür
     */
    getMessageTotal(guildId, days) {
        try {
            let query, params;
            if (days === null) {
                query = `SELECT COALESCE(SUM(count), 0) as total FROM message_activity WHERE guild_id = ?`;
                params = [guildId];
            } else {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                const dateStr = startDate.toISOString().split('T')[0];
                query = `SELECT COALESCE(SUM(count), 0) as total FROM message_activity WHERE guild_id = ? AND date >= ?`;
                params = [guildId, dateStr];
            }
            return this.db.prepare(query).get(...params)?.total || 0;
        } catch (error) {
            return 0;
        }
    }

    /**
     * Sunucunun toplam ses süresini döndürür (saniye)
     */
    getVoiceTotal(guildId, days) {
        try {
            let query, params;
            if (days === null) {
                query = `SELECT COALESCE(SUM(seconds), 0) as total FROM voice_activity WHERE guild_id = ?`;
                params = [guildId];
            } else {
                const startDate = new Date();
                startDate.setUTCDate(startDate.getUTCDate() - days);
                const dateStr = startDate.toISOString().split('T')[0];
                query = `SELECT COALESCE(SUM(seconds), 0) as total FROM voice_activity WHERE guild_id = ? AND date >= ?`;
                params = [guildId, dateStr];
            }
            return this.db.prepare(query).get(...params)?.total || 0;
        } catch (error) {
            return 0;
        }
    }

    // ======================= WARNINGS (DETAYLI UYARI) METODLARI =======================

    /**
     * Yeni uyarı ekle
     */
    addWarning(guildId, userId, moderatorId, reason) {
        try {
            const stmt = this.db.prepare(`
                INSERT INTO warnings (guild_id, user_id, moderator_id, reason, created_at)
                VALUES (?, ?, ?, ?, ?)
            `);
            const result = stmt.run(guildId, userId, moderatorId, reason, Date.now());
            return result.lastInsertRowid;
        } catch (error) {
            console.error(`Uyarı ekleme hatası: ${error.message}`);
            throw error;
        }
    }

    /**
     * Kullanıcının tüm uyarılarını getir
     */
    getWarnings(guildId, userId) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM warnings WHERE guild_id = ? AND user_id = ? ORDER BY created_at DESC
            `);
            return stmt.all(guildId, userId);
        } catch (error) {
            console.error(`Uyarıları alma hatası: ${error.message}`);
            return [];
        }
    }

    /**
     * ID'ye göre uyarı getir
     */
    getWarningById(id) {
        try {
            const stmt = this.db.prepare(`SELECT * FROM warnings WHERE id = ?`);
            return stmt.get(id) || null;
        } catch (error) {
            console.error(`Uyarı alma hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Belirli ID'lerdeki uyarıları sil
     */
    deleteWarnings(ids) {
        try {
            const placeholders = ids.map(() => '?').join(',');
            const stmt = this.db.prepare(`DELETE FROM warnings WHERE id IN (${placeholders})`);
            const result = stmt.run(...ids);
            return result.changes;
        } catch (error) {
            console.error(`Uyarı silme hatası: ${error.message}`);
            return 0;
        }
    }

    /**
     * Kullanıcının tüm uyarılarını sil
     */
    deleteAllWarnings(guildId, userId) {
        try {
            const stmt = this.db.prepare(`DELETE FROM warnings WHERE guild_id = ? AND user_id = ?`);
            const result = stmt.run(guildId, userId);
            return result.changes;
        } catch (error) {
            console.error(`Tüm uyarıları silme hatası: ${error.message}`);
            return 0;
        }
    }

    /**
     * Kullanıcının uyarı sayısını getir
     */
    getWarningCount(guildId, userId) {
        try {
            const stmt = this.db.prepare(`SELECT COUNT(*) as count FROM warnings WHERE guild_id = ? AND user_id = ?`);
            return stmt.get(guildId, userId)?.count || 0;
        } catch (error) {
            return 0;
        }
    }

    // ======================= PANEL SİSTEMİ METODLARI =======================

    /**
     * Sunucu ayarlarını getirir, yoksa varsayılanlarla oluşturur
     */
    getGuildSettings(guildId) {
        try {
            let row = this.db.prepare(`SELECT * FROM guild_settings WHERE guild_id = ?`).get(guildId);
            if (!row) {
                this.db.prepare(`INSERT OR IGNORE INTO guild_settings (guild_id) VALUES (?)`).run(guildId);
                row = this.db.prepare(`SELECT * FROM guild_settings WHERE guild_id = ?`).get(guildId);
            }
            return row;
        } catch (error) {
            console.error(`Guild settings alma hatası: ${error.message}`);
            return {
                guild_id: guildId, prefix_enabled: 1, prefix_value: '.', member_goal_enabled: 0,
                member_goal_value: 100, nickname_fix_enabled: 0, auto_role_enabled: 0, auto_role_id: null,
                suggestion_channel_enabled: 0, suggestion_channel_id: null, gallery_channels_enabled: 0,
                gallery_channel_ids: '[]', banned_channels_enabled: 0, banned_channel_ids: '[]',
                banned_channel_exempt_roles: '[]',
                banned_commands_enabled: 0, banned_command_names: '[]', updated_by: null, updated_at: null
            };
        }
    }

    /**
     * Sunucu ayarlarını günceller/oluşturur
     */
    upsertGuildSettings(guildId, data) {
        try {
            // Mevcut ayarları al
            const current = this.getGuildSettings(guildId);
            const merged = { ...current, ...data, guild_id: guildId, updated_at: Date.now() };

            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO guild_settings (
                    guild_id, prefix_enabled, prefix_value, member_goal_enabled, member_goal_value,
                    nickname_fix_enabled, auto_role_enabled, auto_role_id, suggestion_channel_enabled,
                    suggestion_channel_id, gallery_channels_enabled, gallery_channel_ids,
                    banned_channels_enabled, banned_channel_ids, banned_channel_exempt_roles, banned_commands_enabled,
                    banned_command_names, updated_by, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            return stmt.run(
                merged.guild_id, merged.prefix_enabled, merged.prefix_value,
                merged.member_goal_enabled, merged.member_goal_value, merged.nickname_fix_enabled,
                merged.auto_role_enabled, merged.auto_role_id, merged.suggestion_channel_enabled,
                merged.suggestion_channel_id, merged.gallery_channels_enabled, merged.gallery_channel_ids,
                merged.banned_channels_enabled, merged.banned_channel_ids, merged.banned_channel_exempt_roles, merged.banned_commands_enabled,
                merged.banned_command_names, merged.updated_by, merged.updated_at
            );
        } catch (error) {
            console.error(`Guild settings güncelleme hatası: ${error.message}`);
            return null;
        }
    }

    /**
     * Bir ayarın enabled değerini tersine çevirir
     */
    toggleGuildSetting(guildId, key, userId) {
        try {
            const current = this.getGuildSettings(guildId);
            if (!(key in current)) return false;
            const newVal = current[key] ? 0 : 1;
            this.db.prepare(`UPDATE guild_settings SET ${key} = ?, updated_by = ?, updated_at = ? WHERE guild_id = ?`)
                .run(newVal, userId, Date.now(), guildId);
            return true;
        } catch (error) {
            console.error(`Guild setting toggle hatası: ${error.message}`);
            return false;
        }
    }

    /**
     * Bir ayarın değer alanını günceller
     */
    updateGuildSettingValue(guildId, key, value, userId) {
        try {
            const current = this.getGuildSettings(guildId); // satır yoksa oluştur
            if (!current || !(key in current)) return false;
            this.db.prepare(`UPDATE guild_settings SET ${key} = ?, updated_by = ?, updated_at = ? WHERE guild_id = ?`)
                .run(value, userId, Date.now(), guildId);
            return true;
        } catch (error) {
            console.error(`Guild setting value güncelleme hatası: ${error.message}`);
            return false;
        }
    }

    // === LOG SETTINGS METODLARI ===

    /**
     * Tek bir log ayarını getirir
     */
    getLogSetting(guildId, logType) {
        try {
            return this.db.prepare(`SELECT * FROM log_settings WHERE guild_id = ? AND log_type = ?`).get(guildId, logType) || null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Sunucunun tüm log ayarlarını getirir
     */
    getAllLogSettings(guildId) {
        try {
            return this.db.prepare(`SELECT * FROM log_settings WHERE guild_id = ?`).all(guildId);
        } catch (error) {
            return [];
        }
    }

    /**
     * Log ayarını günceller/oluşturur
     */
    upsertLogSetting(guildId, logType, data) {
        try {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO log_settings (guild_id, log_type, channel_id, enabled, updated_by, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
            `);
            return stmt.run(guildId, logType, data.channel_id || null, data.enabled ? 1 : 0, data.updated_by || null, Date.now());
        } catch (error) {
            console.error(`Log setting güncelleme hatası: ${error.message}`);
            return null;
        }
    }

    // === MEMBER JOINS METODLARI ===

    /**
     * Üye girişi kaydeder
     */
    addMemberJoin(guildId, userId) {
        try {
            this.db.prepare(`INSERT INTO member_joins (guild_id, user_id, joined_at) VALUES (?, ?, ?)`)
                .run(guildId, userId, Date.now());
            return true;
        } catch (error) {
            console.error(`Member join kayıt hatası: ${error.message}`);
            return false;
        }
    }

    /**
     * Üye giriş istatistiklerini döndürür (son X günde katılan üye sayısı)
     */
    getMemberJoinStats(guildId) {
        try {
            const now = Date.now();
            const dayMs = 86400000;
            const periods = [
                { key: 'd1', days: 1 },
                { key: 'd7', days: 7 },
                { key: 'd14', days: 14 },
                { key: 'd30', days: 30 },
                { key: 'd90', days: 90 },
                { key: 'd150', days: 150 }
            ];

            const stats = {};
            const stmt = this.db.prepare(`SELECT COUNT(*) as count FROM member_joins WHERE guild_id = ? AND joined_at >= ?`);
            for (const { key, days } of periods) {
                const since = now - (days * dayMs);
                stats[key] = stmt.get(guildId, since)?.count || 0;
            }
            return stats;
        } catch (error) {
            return { d1: 0, d7: 0, d14: 0, d30: 0, d90: 0, d150: 0 };
        }
    }

    /**
     * Son katılan üyeleri sayfalanmış liste halinde getirir
     */
    getRecentMemberJoins(guildId, page = 0, perPage = 10) {
        try {
            const offset = page * perPage;
            const rows = this.db.prepare(`
                SELECT * FROM member_joins WHERE guild_id = ? ORDER BY joined_at DESC LIMIT ? OFFSET ?
            `).all(guildId, perPage, offset);
            const total = this.db.prepare(`SELECT COUNT(*) as count FROM member_joins WHERE guild_id = ?`).get(guildId)?.count || 0;
            return { rows, total, page, perPage, totalPages: Math.ceil(total / perPage) };
        } catch (error) {
            return { rows: [], total: 0, page: 0, perPage, totalPages: 0 };
        }
    }

    // === SIFIRLAMA (RESET) İŞLEMLERİ ===

    resetUserMessageStats(guildId, userId = null) {
        try {
            if (userId) {
                this.db.prepare('DELETE FROM message_activity WHERE guild_id = ? AND user_id = ?').run(guildId, userId);
            } else {
                this.db.prepare('DELETE FROM message_activity WHERE guild_id = ?').run(guildId);
            }
            return true;
        } catch (error) {
            console.error('Mesaj verisi sıfırlama hatası:', error);
            return false;
        }
    }

    resetUserVoiceStats(guildId, userId = null) {
        try {
            if (userId) {
                this.db.prepare('DELETE FROM voice_activity WHERE guild_id = ? AND user_id = ?').run(guildId, userId);
            } else {
                this.db.prepare('DELETE FROM voice_activity WHERE guild_id = ?').run(guildId);
            }
            return true;
        } catch (error) {
            console.error('Ses verisi sıfırlama hatası:', error);
            return false;
        }
    }

    resetUserRank(guildId, userId = null) {
        try {
            if (userId) {
                this.db.prepare('DELETE FROM levels WHERE guild_id = ? AND user_id = ?').run(guildId, userId);
            } else {
                this.db.prepare('DELETE FROM levels WHERE guild_id = ?').run(guildId);
            }
            return true;
        } catch (error) {
            console.error('Level verisi sıfırlama hatası:', error);
            return false;
        }
    }

    // === MODERASYON LOG İŞLEMLERİ ===
    
    addBanLog(guildId, userId, userTag, moderatorId, moderatorTag, reason) {
        try {
            this.db.prepare(`
                INSERT INTO ban_logs (guild_id, user_id, user_tag, moderator_id, moderator_tag, reason)
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(guildId, userId, userTag, moderatorId, moderatorTag, reason);
            return true;
        } catch (error) {
            console.error('Ban log ekleme hatası:', error);
            return false;
        }
    }

    // === SİSTEM BAZLI BAKIM MODU İŞLEMLERİ ===
    getSystemMaintenance(systemKey) {
        try {
            return this.db.prepare('SELECT * FROM system_maintenance WHERE system_key = ? AND enabled = 1').get(systemKey);
        } catch (e) {
            return null;
        }
    }

    getAllSystemMaintenances() {
        try {
            return this.db.prepare('SELECT * FROM system_maintenance').all();
        } catch (e) {
            return [];
        }
    }

    setSystemMaintenance(systemKey, enabled, reason = 'Bu sistemde bakım çalışması yapılmaktadır.') {
        try {
            this.db.prepare(`
                INSERT INTO system_maintenance (system_key, enabled, reason, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(system_key) DO UPDATE SET
                    enabled = excluded.enabled,
                    reason = excluded.reason,
                    updated_at = excluded.updated_at
            `).run(systemKey, enabled ? 1 : 0, reason, Date.now());
            return true;
        } catch (error) {
            console.error('setSystemMaintenance hatası:', error);
            return false;
        }
    }

    // === DAVET TAKİP SİSTEMİ İŞLEMLERİ ===
    getInviteSettings(guildId) {
        try {
            return this.db.prepare('SELECT * FROM invite_settings WHERE guild_id = ?').get(guildId);
        } catch (e) {
            return null;
        }
    }

    setInviteChannel(guildId, channelId) {
        try {
            this.db.prepare(`
                INSERT INTO invite_settings (guild_id, log_channel_id)
                VALUES (?, ?)
                ON CONFLICT(guild_id) DO UPDATE SET log_channel_id = excluded.log_channel_id
            `).run(guildId, channelId);
            return true;
        } catch (e) {
            console.error('setInviteChannel hatası:', e);
            return false;
        }
    }

    recordInviteJoin(guildId, userId, inviterId, code, isVanity = false, isFake = false) {
        try {
            // Davet kaydını ekle
            this.db.prepare(`
                INSERT INTO invite_records (guild_id, user_id, inviter_id, code, is_vanity, is_fake, is_left, joined_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?)
            `).run(guildId, userId, inviterId || null, code || null, isVanity ? 1 : 0, isFake ? 1 : 0, Date.now());

            // Davet eden kullanıcının sayılarını güncelle (kullanıcı kendi davetiyle katılmadıysa ve vanity değilse)
            if (inviterId && inviterId !== userId && !isVanity) {
                const column = isFake ? 'fake' : 'regular';
                this.db.prepare(`
                    INSERT INTO invite_counts (guild_id, user_id, ${column})
                    VALUES (?, ?, 1)
                    ON CONFLICT(guild_id, user_id) DO UPDATE SET ${column} = ${column} + 1
                `).run(guildId, inviterId);
            }
            return true;
        } catch (e) {
            console.error('recordInviteJoin hatası:', e);
            return false;
        }
    }

    recordInviteLeave(guildId, userId) {
        try {
            // Son katılım kaydını bul
            const record = this.db.prepare(`
                SELECT * FROM invite_records WHERE guild_id = ? AND user_id = ? AND is_left = 0
                ORDER BY joined_at DESC LIMIT 1
            `).get(guildId, userId);

            if (record) {
                // Kaydı ayrıldı olarak işaretle
                this.db.prepare('UPDATE invite_records SET is_left = 1 WHERE id = ?').run(record.id);

                // Eğer bir davet eden varsa, leave sayısını artır
                if (record.inviter_id && !record.is_vanity) {
                    this.db.prepare(`
                        INSERT INTO invite_counts (guild_id, user_id, leave)
                        VALUES (?, ?, 1)
                        ON CONFLICT(guild_id, user_id) DO UPDATE SET leave = leave + 1
                    `).run(guildId, record.inviter_id);
                }
                return record;
            }
            return null;
        } catch (e) {
            console.error('recordInviteLeave hatası:', e);
            return null;
        }
    }

    getUserInvites(guildId, userId) {
        try {
            const row = this.db.prepare('SELECT * FROM invite_counts WHERE guild_id = ? AND user_id = ?').get(guildId, userId);
            if (!row) return { regular: 0, fake: 0, leave: 0, total: 0 };
            const total = (row.regular || 0) - (row.leave || 0);
            return {
                regular: row.regular || 0,
                fake: row.fake || 0,
                leave: row.leave || 0,
                total: total < 0 ? 0 : total
            };
        } catch (e) {
            return { regular: 0, fake: 0, leave: 0, total: 0 };
        }
    }

    getInviteLeaderboard(guildId, limit = 10) {
        try {
            return this.db.prepare(`
                SELECT user_id, regular, fake, leave, (regular - leave) as total
                FROM invite_counts
                WHERE guild_id = ? AND regular > 0
                ORDER BY total DESC, regular DESC
                LIMIT ?
            `).all(guildId, limit);
        } catch (e) {
            return [];
        }
    }

    resetInvites(guildId, userId = null) {
        try {
            if (userId) {
                this.db.prepare('DELETE FROM invite_counts WHERE guild_id = ? AND user_id = ?').run(guildId, userId);
                this.db.prepare('DELETE FROM invite_records WHERE guild_id = ? AND inviter_id = ?').run(guildId, userId);
            } else {
                this.db.prepare('DELETE FROM invite_counts WHERE guild_id = ?').run(guildId);
                this.db.prepare('DELETE FROM invite_records WHERE guild_id = ?').run(guildId);
            }
            return true;
        } catch (e) {
            console.error('resetInvites hatası:', e);
            return false;
        }
    }
}

module.exports = new DatabaseHandler();
