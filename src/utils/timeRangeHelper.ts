import EMOJIS = require('./emojis');
/**
 * Zaman aralığı yardımcı fonksiyonları
 * Tüm hesaplamalar UTC üzerinden yapılır
 */

const TIME_RANGES = {
    '24h': { days: 1, label: '24 Saat', emoji: '<:nc_clock:1586389429524631724>' },
    '7d':  { days: 7, label: '7 Gün', emoji: `${EMOJIS.CALENDAR}` },
    '14d': { days: 14, label: '14 Gün', emoji: '<:nc_calendar:1586389420800745574>' },
    '30d': { days: 30, label: '30 Gün', emoji: '<:nc_calendar:1586389420800745574>' },
    'all': { days: null, label: 'Tüm Zamanlar', emoji: '♾️' }
};

/**
 * Bugünün UTC tarihini YYYY-MM-DD formatında döndürür
 */
function getTodayUTC(): string {
    return new Date().toISOString().split('T')[0];
}

/**
 * Belirli gün sayısına göre başlangıç ve bitiş tarihlerini döndürür
 * @param {number|null} days - null ise tüm zamanlar
 */
function getDateRange(days: number | null): { startDate: string | null; endDate: string } {
    const endDate = getTodayUTC();
    if (days === null) {
        return { startDate: null, endDate };
    }
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - days);
    return { startDate: start.toISOString().split('T')[0], endDate };
}

/**
 * Saniyeyi okunabilir formata çevirir
 * @param {number} totalSeconds
 * @returns {string} - Ör: "2g 15s 30dk 45sn"
 */
function formatDuration(totalSeconds: number): string {
    if (!totalSeconds || totalSeconds <= 0) return '0 saniye';

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const parts = [];
    if (days > 0) parts.push(`${days}g`);
    if (hours > 0) parts.push(`${hours}s`);
    if (minutes > 0) parts.push(`${minutes}dk`);
    if (seconds > 0 && days === 0) parts.push(`${seconds}sn`);

    return parts.join(' ') || '0 saniye';
}

/**
 * Sayıyı kısaltılmış formata çevirir (1.2K, 3.5M)
 */
function formatNumber(num: number): string {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

export = {
    TIME_RANGES,
    getTodayUTC,
    getDateRange,
    formatDuration,
    formatNumber
};
