/**
 * Stat Emoji & Progress Bar Yardımcı Modülü
 * 
 * Özel emoji ID'lerini buraya girin. Emoji yüklenmemişse Unicode fallback kullanılır.
 * Discord Developer Portal > Your App > Emojis sekmesinden yükleyin.
 */

// ══════════════════════════════════════════════
//  EMOJİ KONFİGÜRASYONU
//  Emoji yükledikten sonra ID'leri buraya yazın
// ══════════════════════════════════════════════

const EMOJI_CONFIG = {
    // ── Ortak ──
    stat_clock:     { id: null, fallback: '⏰' },
    stat_calendar:  { id: null, fallback: '📅' },
    stat_calendar2: { id: null, fallback: '📆' },
    stat_month:     { id: null, fallback: '🗓️' },
    stat_infinity:  { id: null, fallback: '♾️' },
    stat_crown:     { id: null, fallback: '👑' },
    stat_silver:    { id: null, fallback: '🥈' },
    stat_bronze:    { id: null, fallback: '🥉' },
    stat_dot:       { id: null, fallback: '▸' },
    stat_arrow_up:  { id: null, fallback: '📈' },
    stat_line:      { id: null, fallback: '─' },

    // ── Mesaj ──
    stat_msg:       { id: null, fallback: '💬' },
    stat_msg_fire:  { id: null, fallback: '🔥' },

    // ── Ses ──
    stat_mic:       { id: null, fallback: '🎙️' },
    stat_mic_fire:  { id: null, fallback: '🔥' },
    stat_headphone: { id: null, fallback: '🎧' },
};

/**
 * Emoji string'ini döndürür. ID varsa Discord custom emoji formatı, yoksa Unicode fallback.
 * @param {string} name - Emoji adı (EMOJI_CONFIG key'i)
 * @returns {string}
 */
function getEmoji(name) {
    const config = EMOJI_CONFIG[name];
    if (!config) return '❓';
    if (config.id) return `<:${name}:${config.id}>`;
    return config.fallback;
}

/**
 * Unicode progress bar oluşturur.
 * Discord embed'lerde çok şık görünür.
 * 
 * @param {number} current - Mevcut değer
 * @param {number} max - Maksimum değer
 * @param {number} [segments=10] - Bar segment sayısı
 * @returns {string} - Ör: "▰▰▰▰▰▰▰▱▱▱ 70%"
 */
function buildProgressBar(current, max, segments = 10) {
    if (!max || max <= 0) return `${'▱'.repeat(segments)} 0%`;
    
    const percentage = Math.min(100, Math.round((current / max) * 100));
    const filled = Math.round((current / max) * segments);
    const empty = segments - filled;

    const bar = '▰'.repeat(Math.min(filled, segments)) + '▱'.repeat(Math.max(empty, 0));
    return `${bar} **${percentage}%**`;
}

/**
 * Dekoratif ayırıcı çizgi oluşturur.
 * @returns {string}
 */
function buildDivider() {
    return `${getEmoji('stat_line')}${'━'.repeat(28)}`;
}

/**
 * Sıra numarasına göre uygun emoji döndürür (leaderboard).
 * @param {number} rank - Sıra (1-indexed)
 * @returns {string}
 */
function getRankEmoji(rank) {
    switch (rank) {
        case 1: return getEmoji('stat_crown');
        case 2: return getEmoji('stat_silver');
        case 3: return getEmoji('stat_bronze');
        default: return getEmoji('stat_dot');
    }
}

/**
 * Zaman aralığı key'ine göre uygun emoji döndürür.
 * @param {string} rangeKey - '24h', '7d', '14d', '30d', 'all'
 * @returns {string}
 */
function getTimeEmoji(rangeKey) {
    const map = {
        '24h': 'stat_clock',
        '7d':  'stat_calendar',
        '14d': 'stat_calendar2',
        '30d': 'stat_month',
        'all': 'stat_infinity'
    };
    return getEmoji(map[rangeKey] || 'stat_clock');
}

module.exports = {
    EMOJI_CONFIG,
    getEmoji,
    buildProgressBar,
    buildDivider,
    getRankEmoji,
    getTimeEmoji
};
