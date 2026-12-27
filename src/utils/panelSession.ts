// ═══════════════════════════════════════════════════════
// Panel Oturum Yönetimi (Session Manager)
// Kullanıcı başına açık panel verilerini tutar.
// ═══════════════════════════════════════════════════════

interface PanelSession {
    guildId: string;
    ownerId: string;
    channelId: string;
    view: string;
    statsPage: number;
    currentPage: number;
    filter: string;
    sort: string;
    selectedRoleId: string | null;
    messageIds: string[];
    expiresAt: number;
    timeoutId: NodeJS.Timeout | null;
}

const sessions = new Map<string, PanelSession>();

const SESSION_TIMEOUT = 10 * 60 * 1000; // 10 dakika

/**
 * Yeni bir panel oturumu oluşturur.
 */
function createSession(guildId: string, ownerId: string, channelId: string): PanelSession {
    const key = `${guildId}:${ownerId}`;

    // Eski oturum varsa temizle
    if (sessions.has(key)) {
        clearSession(key);
    }

    const session: PanelSession = {
        guildId,
        ownerId,
        channelId,
        view: 'roles', // 'roles' veya 'stats'
        statsPage: 0,
        currentPage: 0,
        filter: 'all',
        sort: 'position_desc',
        selectedRoleId: null,
        messageIds: [],
        expiresAt: Date.now() + SESSION_TIMEOUT,
        timeoutId: null,
    };

    // Otomatik kapanma zamanlayıcısı
    session.timeoutId = setTimeout(() => {
        sessions.delete(key);
    }, SESSION_TIMEOUT);

    sessions.set(key, session);
    return session;
}

/**
 * Oturumu getirir. Süresi dolmuşsa null döner.
 */
function getSession(guildId: string, userId: string): PanelSession | null {
    const key = `${guildId}:${userId}`;
    const session = sessions.get(key);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
        clearSession(key);
        return null;
    }
    return session;
}

/**
 * Oturumu günceller.
 */
function updateSession(guildId: string, userId: string, updates: Partial<PanelSession>): PanelSession | null {
    const session = getSession(guildId, userId);
    if (!session) return null;
    Object.assign(session, updates);
    return session;
}

/**
 * Oturumu temizler ve zamanlayıcıyı iptal eder.
 */
function clearSession(key: string): void {
    const session = sessions.get(key);
    if (session && session.timeoutId) {
        clearTimeout(session.timeoutId);
    }
    sessions.delete(key);
}

/**
 * Oturumu kullanıcı bilgisiyle siler.
 */
function deleteSession(guildId: string, userId: string): void {
    clearSession(`${guildId}:${userId}`);
}

export = {
    createSession,
    getSession,
    updateSession,
    deleteSession,
    sessions,
};
