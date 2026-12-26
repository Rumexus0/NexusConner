// ═══════════════════════════════════════════════════════
// Panel Oturum Yönetimi (Session Manager)
// Kullanıcı başına açık panel verilerini tutar.
// ═══════════════════════════════════════════════════════

const sessions = new Map();

const SESSION_TIMEOUT = 10 * 60 * 1000; // 10 dakika

/**
 * Yeni bir panel oturumu oluşturur.
 */
function createSession(guildId, ownerId, channelId) {
    const key = `${guildId}:${ownerId}`;

    // Eski oturum varsa temizle
    if (sessions.has(key)) {
        clearSession(key);
    }

    const session = {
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
function getSession(guildId, userId) {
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
function updateSession(guildId, userId, updates) {
    const session = getSession(guildId, userId);
    if (!session) return null;
    Object.assign(session, updates);
    return session;
}

/**
 * Oturumu temizler ve zamanlayıcıyı iptal eder.
 */
function clearSession(key) {
    const session = sessions.get(key);
    if (session && session.timeoutId) {
        clearTimeout(session.timeoutId);
    }
    sessions.delete(key);
}

/**
 * Oturumu kullanıcı bilgisiyle siler.
 */
function deleteSession(guildId, userId) {
    clearSession(`${guildId}:${userId}`);
}

module.exports = {
    createSession,
    getSession,
    updateSession,
    deleteSession,
    sessions,
};
