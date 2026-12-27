import EMOJIS = require('./emojis');

interface EmojiEntry {
    id: string | null;
    fallback: string;
}

const EMOJI_CONFIG: Record<string, EmojiEntry> = {
    stat_clock:     { id: null, fallback: EMOJIS.CLOCK },
    stat_calendar:  { id: null, fallback: EMOJIS.CALENDAR },
    stat_calendar2: { id: null, fallback: EMOJIS.CALENDAR },
    stat_month:     { id: null, fallback: EMOJIS.CALENDAR },
    stat_infinity:  { id: null, fallback: EMOJIS.SPARKLE },
    stat_crown:     { id: null, fallback: EMOJIS.CROWN },
    stat_silver:    { id: null, fallback: EMOJIS.TROPHY },
    stat_bronze:    { id: null, fallback: EMOJIS.STAR },
    stat_dot:       { id: null, fallback: '▸' },
    stat_arrow_up:  { id: null, fallback: EMOJIS.TREND },
    stat_line:      { id: null, fallback: '─' },

    stat_msg:       { id: null, fallback: EMOJIS.CHAT },
    stat_msg_fire:  { id: null, fallback: EMOJIS.FIRE },

    stat_mic:       { id: null, fallback: EMOJIS.MIC },
    stat_mic_fire:  { id: null, fallback: EMOJIS.FIRE },
    stat_headphone: { id: null, fallback: EMOJIS.MUSIC },
};

function getEmoji(name: string): string {
    const config = EMOJI_CONFIG[name];
    if (!config) return '❓';
    if (config.id) return `<:${name}:${config.id}>`;
    return config.fallback;
}

function buildProgressBar(current: number, max: number, segments = 10): string {
    if (!max || max <= 0) return `${'▱'.repeat(segments)} 0%`;

    const percentage = Math.min(100, Math.round((current / max) * 100));
    const filled = Math.round((current / max) * segments);
    const empty = segments - filled;

    const bar = '▰'.repeat(Math.min(filled, segments)) + '▱'.repeat(Math.max(empty, 0));
    return `${bar} **${percentage}%**`;
}

function buildDivider(): string {
    return `${getEmoji('stat_line')}${'━'.repeat(28)}`;
}

function getRankEmoji(rank: number): string {
    switch (rank) {
        case 1: return getEmoji('stat_crown');
        case 2: return getEmoji('stat_silver');
        case 3: return getEmoji('stat_bronze');
        default: return getEmoji('stat_dot');
    }
}

function getTimeEmoji(rangeKey: string): string {
    const map: Record<string, string> = {
        '24h': 'stat_clock',
        '7d':  'stat_calendar',
        '14d': 'stat_calendar2',
        '30d': 'stat_month',
        'all': 'stat_infinity',
    };
    return getEmoji(map[rangeKey] || 'stat_clock');
}

export = {
    EMOJI_CONFIG,
    getEmoji,
    buildProgressBar,
    buildDivider,
    getRankEmoji,
    getTimeEmoji,
};
