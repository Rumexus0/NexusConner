/**
 * NexusConner — Merkezi Discord Components V2 Dönüştürücü
 *
 * Tüm klasik `content` / `embeds` çıktılarını modern Discord Components V2
 * (ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder,
 * MediaGalleryBuilder, ThumbnailBuilder) yapısına dönüştürür.
 *
 * - Halihazırda V2 olan mesajlara (rolePanel, buildSettingsPanelV2 vb.) dokunmaz.
 * - Collector bitişlerinde `edit({ components: [] })` çağrısında Container içeriğini korur.
 * - `update({ components: [newRow] })` ve `editReply({ embeds: [newEmbed] })` akışlarında
 *   mevcut metin veya butonları kaybetmeden akıllı birleştirme yapar.
 * - Discord V2 limitlerini (40 component / 4000 karakter) güvenli şekilde yönetir.
 */

import djs = require('discord.js');
const {
    MessageFlags,
    resolveColor,
    ComponentType,
} = djs;
import EMOJIS = require('./emojis');

const IS_V2 = MessageFlags.IsComponentsV2; // 1 << 15 (32768)
const EPHEMERAL = MessageFlags.Ephemeral;  // 1 << 6  (64)
const SUPPRESS_EMBEDS = MessageFlags.SuppressEmbeds; // 1 << 2 (4)

const V2_TYPES = new Set([
    ComponentType.Section,        // 9
    ComponentType.TextDisplay,    // 10
    ComponentType.Thumbnail,      // 11
    ComponentType.MediaGallery,   // 12
    ComponentType.File,           // 13
    ComponentType.Separator,      // 14
    ComponentType.Container,      // 17
]);

// V2 TextDisplay içinde özel emojiler başlık/altbilgi dahil her yerde render edilir.
const HEADING_EMOJI_MAP: [string, string][] = [
    ['<:nc_error:1586389445400076321>', EMOJIS.ERROR], ['✖️', EMOJIS.ERROR],
    ['<:nc_success:1586389522743164950>', EMOJIS.SUCCESS],
    ['<:nc_warn:1586389557107101698>', EMOJIS.WARN], ['<:nc_warn:1586389557107101698>', EMOJIS.WARN],
    ['<:nc_info:1586389471149031575>', EMOJIS.INFO], ['<:nc_info:1586389471149031575>', EMOJIS.INFO],
    ['<:nc_block:1586817930530652272>', EMOJIS.BAN], ['<:nc_block:1586817930530652272>', EMOJIS.BAN],
    ['<:nc_hourglass:1586817943407431766>', EMOJIS.LOADING], ['<:nc_refresh:1586389506972712961>', EMOJIS.REFRESH],
    ['<:nc_sparkle:1586389519609892974>', EMOJIS.SPARKLE],
    ['<:nc_dot_green:1586389435451445310>', EMOJIS.DOT_GREEN], ['<:nc_dot_red:1586389438551040093>', EMOJIS.DOT_RED],
    ['<:nc_shield:1586389516501909554>', EMOJIS.SHIELD], ['<:nc_shield:1586389516501909554>', EMOJIS.SHIELD],
    ['<:nc_hammer:1586389462466961568>', EMOJIS.HAMMER],
    ['<:nc_lock:1586389487762677760>', EMOJIS.LOCK], ['<:nc_unlock:1586389545207988439>', EMOJIS.UNLOCK],
    ['<:nc_trash:1586389532234883193>', EMOJIS.TRASH], ['<:nc_trash:1586389532234883193>', EMOJIS.TRASH],
    ['<:nc_edit:1586389441751031899>', EMOJIS.EDIT], ['<:nc_edit:1586389441751031899>', EMOJIS.EDIT], ['<:nc_edit:1586389441751031899>', EMOJIS.EDIT],
    ['<:nc_bell:1586389411749302332>', EMOJIS.BELL],
    ['<:nc_mute:1586389498625916989>', EMOJIS.MUTE], ['<:nc_voice:1586389554548576348>', EMOJIS.VOICE],
    ['🆔', EMOJIS.ID],
    ['<:nc_user:1586389548668293280>', EMOJIS.USER], ['<:nc_users:1586389551587266581>', EMOJIS.USERS], ['<:nc_bot:1586389417709539438>', EMOJIS.BOT],
    ['<:nc_calendar:1586389420800745574>', EMOJIS.CALENDAR], ['<:nc_clock:1586389429524631724>', EMOJIS.CLOCK], ['<:nc_stopwatch:1586817920854528171>', EMOJIS.CLOCK], ['<:nc_stopwatch:1586817920854528171>', EMOJIS.CLOCK],
    ['<:nc_chat:1586389426311929938>', EMOJIS.CHAT], ['<:nc_inbox:1586817924109180988>', EMOJIS.CHAT],
    ['<:nc_link:1586389474366066759>', EMOJIS.LINK], ['<:nc_globe:1586389459601981472>', EMOJIS.GLOBE],
    ['<:nc_folder:1586389453486825543>', EMOJIS.FOLDER], ['<:nc_folder:1586389453486825543>', EMOJIS.FOLDER],
    ['<:nc_pin:1586389504510529657>', EMOJIS.PIN],
    ['<:nc_chart:1586389423766118411>', EMOJIS.CHART], ['<:nc_trend:1586389535267233973>', EMOJIS.TREND], ['<:nc_list:1586389478086541334>', EMOJIS.LIST],
    ['<:nc_settings:1586389513272295495>', EMOJIS.SETTINGS], ['<:nc_settings:1586389513272295495>', EMOJIS.SETTINGS], ['<:nc_tools:1586817907621494954>', EMOJIS.SETTINGS], ['<:nc_tools:1586817907621494954>', EMOJIS.SETTINGS], ['<:nc_tools:1586817907621494954>', EMOJIS.SETTINGS],
    ['<:nc_search:1586389509866786860>', EMOJIS.SEARCH], ['<:nc_idea:1586389468200308737>', EMOJIS.IDEA], ['<:nc_bolt:1586389414660018260>', EMOJIS.BOLT],
    ['<:nc_ticket:1586389528912863255>', EMOJIS.TICKET], ['<:nc_trophy:1586389542284558511>', EMOJIS.TROPHY], ['🏅', EMOJIS.TROPHY],
    ['<:nc_coin:1586389432070701179>', EMOJIS.COIN], ['<:nc_party:1586389501301756083>', EMOJIS.PARTY], ['<:nc_fire:1586389450316058788>', EMOJIS.FIRE],
    ['<:nc_game:1586389456552726688>', EMOJIS.GAME], ['<:nc_target:1586389526111330527>', EMOJIS.TARGET], ['<:nc_mask:1586389490996617317>', EMOJIS.MASK],
    ['<:nc_music:1586389495476125768>', EMOJIS.MUSIC], ['<:nc_music:1586389495476125768>', EMOJIS.MUSIC], ['🎹', EMOJIS.MUSIC],
    ['<:nc_image:1586395793990881430>', EMOJIS.IMAGE], ['<:nc_image:1586395793990881430>', EMOJIS.IMAGE], ['<:nc_camera:1586817904349806772>', EMOJIS.IMAGE], ['📷', EMOJIS.IMAGE], ['<:nc_palette:1586817900877189283>', EMOJIS.IMAGE],
    ['<:nc_mic:1586395797212233808>', EMOJIS.MIC],
    ['<:nc_tag:1586395800223613181>', EMOJIS.TAG], ['<:nc_tag:1586395800223613181>', EMOJIS.TAG],
    ['<:nc_back:1586395803289784362>', EMOJIS.BACK], ['<:nc_back:1586395803289784362>', EMOJIS.BACK], ['🔙', EMOJIS.BACK],
    ['<:nc_left:1586395806158684353>', EMOJIS.LEFT], ['<:nc_left:1586395806158684353>', EMOJIS.LEFT], ['<:nc_left:1586395806158684353>', EMOJIS.LEFT], ['<:nc_left:1586395806158684353>', EMOJIS.LEFT],
    ['<:nc_right:1586395808801095701>', EMOJIS.RIGHT], ['<:nc_right:1586395808801095701>', EMOJIS.RIGHT], ['<:nc_play:1586817916987506802>', EMOJIS.RIGHT], ['<:nc_play:1586817916987506802>', EMOJIS.RIGHT],
    ['<:nc_plus:1586395812118663310>', EMOJIS.PLUS], ['<:nc_download:1586817940295127092>', EMOJIS.PLUS],
    ['<:nc_minus:1586395815126245430>', EMOJIS.MINUS],
    ['<:nc_dot_yellow:1586395818120970260>', EMOJIS.DOT_YELLOW], ['🟠', EMOJIS.DOT_YELLOW],
    ['<:nc_home:1586395822856343613>', EMOJIS.HOME],
    ['<:nc_book:1586395825846624327>', EMOJIS.BOOK], ['<:nc_book:1586395825846624327>', EMOJIS.BOOK], ['📜', EMOJIS.BOOK], ['📄', EMOJIS.BOOK],
    ['<:nc_star:1586395828824834240>', EMOJIS.STAR], ['🌟', EMOJIS.STAR],
    ['<:nc_calendar:1586389420800745574>', EMOJIS.CALENDAR], ['<:nc_calendar:1586389420800745574>', EMOJIS.CALENDAR], ['<:nc_calendar:1586389420800745574>', EMOJIS.CALENDAR],
    ['<:nc_clock:1586389429524631724>', EMOJIS.CLOCK], ['<:nc_clock:1586389429524631724>', EMOJIS.CLOCK], ['🕰️', EMOJIS.CLOCK],
    ['<:nc_stop:1586817937052799201>', EMOJIS.BAN], ['✋', EMOJIS.BAN],
    ['👢', EMOJIS.HAMMER], ['⚔️', EMOJIS.HAMMER], ['⚔', EMOJIS.HAMMER], ['🏹', EMOJIS.TARGET],
    ['<:nc_skull:1586817927167086755>', EMOJIS.WARN],
    ['🤍', EMOJIS.SPARKLE],
    // Eski gri/mavi NexusConner custom emojilerini de yeni unified nc_* setine yükselt
    ['<:member:1521966645734543570>', EMOJIS.USER],
    ['<:staff:1521966612226248734>', EMOJIS.SHIELD],
    ['<:timer:1521966586091667646>', EMOJIS.CLOCK],
    ['<:date:1521967740913713282>', EMOJIS.CALENDAR],
    ['<:questionmark:1521967179543875594>', EMOJIS.INFO],
    ['<:board:1521969761037062355>', EMOJIS.LIST],
    ['<:info:1521969761037062355>', EMOJIS.INFO],
    ['<:gomessage:1521968143373828107>', EMOJIS.CHAT],
    ['<:id:1521972266534043779>', EMOJIS.ID],
    ['<:ban:1522219130625982584>', EMOJIS.BAN],
    ['<:unban:1521972799663636480>', EMOJIS.UNLOCK],
    ['<:timeout:1521968717368397894>', EMOJIS.MUTE],
    ['<:jail:1521975973325574214>', EMOJIS.LOCK],
    ['<:checkmark:1522836350255104020>', EMOJIS.SUCCESS],
    ['<:online:1522213448765935766>', EMOJIS.DOT_GREEN],
    ['<:offline:1522216383033774130>', EMOJIS.DOT_RED],
    ['<:idle:1522216093119283261>', EMOJIS.DOT_YELLOW],
    ['<:busy:1522216204792758505>', EMOJIS.DOT_RED],
    ['<:bots:1522216455725387837>', EMOJIS.BOT],
    ['<:ses:1522213507314225152>', EMOJIS.VOICE],
    ['<:ses_kanallari:1522213285913428039>', EMOJIS.VOICE],
    ['<:metin_kanallari:1522213242338934916>', EMOJIS.CHAT],
    ['<:kategoriler:1522213364552564856>', EMOJIS.FOLDER],
    ['<:duyuru_kanallari:1522213410987704360>', EMOJIS.BELL],
    ['<:toplam_rol:1522214370862694453>', EMOJIS.TAG],
    ['<:emojiler:1522214856478953602>', EMOJIS.SPARKLE],
    ['<:kral:1522213023266246666>', EMOJIS.TROPHY],
    ['<:nexuscoin:1523468238217019432>', EMOJIS.COIN],
    ['<:totalonline:1522216312481386546>', EMOJIS.USERS],
];

function parseCustomEmojiObj(tag: string): { id: string; name: string; animated: boolean } | null {
    const m = /^<(a)?:([a-zA-Z0-9_]+):(\d+)>$/.exec(tag);
    if (!m) return null;
    return { id: m[3], name: m[2], animated: Boolean(m[1]) };
}

const EMOJI_OBJ_LOOKUP = new Map<string, { id: string; name: string; animated: boolean }>();
for (const [key, tag] of HEADING_EMOJI_MAP) {
    const obj = parseCustomEmojiObj(tag);
    if (!obj) continue;
    EMOJI_OBJ_LOOKUP.set(key, obj);
    const oldM = /^<a?:[a-zA-Z0-9_]+:(\d+)>$/.exec(key);
    if (oldM) EMOJI_OBJ_LOOKUP.set(oldM[1], obj);
}

function upgradeEmojiField(emoji: any): any {
    if (!emoji) return emoji;
    if (typeof emoji === 'string') {
        const hit = EMOJI_OBJ_LOOKUP.get(emoji);
        return hit ? { ...hit } : emoji;
    }
    if (typeof emoji === 'object') {
        if (emoji.id && EMOJI_OBJ_LOOKUP.has(emoji.id)) {
            return { ...EMOJI_OBJ_LOOKUP.get(emoji.id) };
        }
        if (!emoji.id && emoji.name) {
            const hit = EMOJI_OBJ_LOOKUP.get(emoji.name)
                || EMOJI_OBJ_LOOKUP.get(emoji.name.replace(/\uFE0F/g, ''))
                || EMOJI_OBJ_LOOKUP.get(emoji.name + '\uFE0F');
            if (hit) return { ...hit };
        }
    }
    return emoji;
}

function upgradeComponentTree(list: any): any {
    if (!Array.isArray(list)) return list;
    return list.map((raw) => {
        const c = toJson(raw);
        if (!c) return raw;
        if (c.type === ComponentType.TextDisplay && typeof c.content === 'string') {
            c.content = upgradeEmojis(c.content);
        }
        if (c.type === ComponentType.Button && c.emoji) {
            c.emoji = upgradeEmojiField(c.emoji);
        }
        if (c.type === ComponentType.StringSelect && Array.isArray(c.options)) {
            c.options = c.options.map((opt: any) => (opt?.emoji ? { ...opt, emoji: upgradeEmojiField(opt.emoji) } : opt));
        }
        if (Array.isArray(c.components)) {
            c.components = upgradeComponentTree(c.components);
        }
        return c;
    });
}

const DEFAULT_ACCENT = 0x5865F2;
const MAX_TOTAL_COMPONENTS = 40;
const MAX_TOTAL_TEXT = 3950;

// Son gönderilen V2 component dizilerini interaction.token ile saklar (0ms editReply için)
const _replyCache = new Map<string, { components: any[]; ts: number }>();
const CACHE_TTL_MS = 15 * 60 * 1000;

function cacheComponents(key: string | undefined, components: any[]): void {
    if (!key || !Array.isArray(components)) return;
    _replyCache.set(key, { components: cloneJson(components), ts: Date.now() });
    if (_replyCache.size > 400) {
        const now = Date.now();
        for (const [k, v] of _replyCache) {
            if (now - v.ts > CACHE_TTL_MS) _replyCache.delete(k);
        }
    }
}

function getCachedComponents(key: string | undefined): any[] | null {
    if (!key) return null;
    const entry = _replyCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > CACHE_TTL_MS) {
        _replyCache.delete(key);
        return null;
    }
    return cloneJson(entry.components);
}

function cloneJson<T>(obj: T): T {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return obj.toISOString() as unknown as T;
    if (typeof (obj as { toJSON?: unknown }).toJSON === 'function') {
        return cloneJson((obj as unknown as { toJSON: () => T }).toJSON());
    }
    if (Array.isArray(obj)) {
        const out = new Array(obj.length);
        for (let i = 0; i < obj.length; i++) {
            const item = obj[i];
            out[i] = (item === undefined || typeof item === 'function') ? null : cloneJson(item);
        }
        return out as unknown as T;
    }
    const out: Record<string, unknown> = {};
    for (const k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) {
            const x = (obj as Record<string, unknown>)[k];
            if (x !== undefined && typeof x !== 'function') {
                out[k] = cloneJson(x);
            }
        }
    }
    return out as T;
}

function toJson(comp: any): any {
    if (!comp) return null;
    return typeof comp.toJSON === 'function' ? cloneJson(comp.toJSON()) : cloneJson(comp);
}

function upgradeEmojis(text: string): string {
    if (typeof text !== 'string' || !text) return text;
    let out = text;
    for (const [uni, custom] of HEADING_EMOJI_MAP) {
        if (out.includes(uni)) out = out.split(uni).join(custom);
    }
    return out;
}

function safeColor(color: any): number | null {
    if (color === undefined || color === null) return null;
    if (typeof color === 'number' && Number.isFinite(color)) return color & 0xFFFFFF;
    try {
        return resolveColor(color);
    } catch {
        return null;
    }
}

function inferAccentFromText(text: string): number {
    if (!text) return DEFAULT_ACCENT;
    if (text.includes(EMOJIS.ERROR) || text.includes(EMOJIS.BAN) || text.startsWith('<:nc_error:1586389445400076321>') || text.startsWith('<:nc_block:1586817930530652272>')) return 0xED4245;
    if (text.includes(EMOJIS.SUCCESS) || text.startsWith('<:nc_success:1586389522743164950>')) return 0x22C55E;
    if (text.includes(EMOJIS.WARN) || text.startsWith('<:nc_warn:1586389557107101698>')) return 0xF59E0B;
    if (text.includes(EMOJIS.LOADING) || text.startsWith('<:nc_hourglass:1586817943407431766>')) return 0x6366F1;
    if (text.includes(EMOJIS.INFO) || text.startsWith('<:nc_info:1586389471149031575>')) return 0x38BDF8;
    return DEFAULT_ACCENT;
}

function isValidMediaUrl(url: unknown): url is string {
    if (typeof url !== 'string' || !url) return false;
    return /^https?:\/\//i.test(url) || url.startsWith('attachment://');
}

function parseFlagsBitfield(flags: any, ephemeral?: boolean): number {
    let bits = 0;
    if (Array.isArray(flags)) {
        for (const f of flags) {
            if (typeof f === 'number') bits |= f;
            else if (typeof f === 'string' && (MessageFlags as Record<string, any>)[f]) bits |= (MessageFlags as Record<string, any>)[f];
        }
    } else if (typeof flags === 'number') {
        bits = flags;
    } else if (typeof flags === 'bigint') {
        bits = Number(flags);
    } else if (typeof flags === 'string' && (MessageFlags as Record<string, any>)[flags]) {
        bits = (MessageFlags as Record<string, any>)[flags];
    }
    if (ephemeral) bits |= EPHEMERAL;
    bits &= ~SUPPRESS_EMBEDS;
    return bits;
}

function isAlreadyV2(options: any): boolean {
    if (!options || typeof options !== 'object') return false;
    const bits = parseFlagsBitfield(options.flags, options.ephemeral);
    if ((bits & IS_V2) === IS_V2) return true;
    if (Array.isArray(options.components)) {
        for (const c of options.components) {
            const j = toJson(c);
            if (j && V2_TYPES.has(j.type)) return true;
        }
    }
    return false;
}

function isMessageV2(msg: any): boolean {
    if (!msg) return false;
    if (typeof msg.flags?.has === 'function' && msg.flags.has(IS_V2)) return true;
    if (Array.isArray(msg.components)) {
        for (const c of msg.components) {
            const t = c?.type ?? c?.data?.type;
            if (V2_TYPES.has(t)) return true;
        }
    }
    return false;
}

function extractActionRows(components: any): any[] {
    const rows: any[] = [];
    if (!Array.isArray(components)) return rows;
    for (const c of components) {
        const j = toJson(c);
        if (!j) continue;
        if (j.type === ComponentType.ActionRow) {
            rows.push(j);
        } else if (j.type === ComponentType.Container && Array.isArray(j.components)) {
            for (const inner of j.components) {
                if (inner?.type === ComponentType.ActionRow) rows.push(inner);
            }
        }
    }
    return rows;
}

function stripActionRows(components: any): any[] {
    const out: any[] = [];
    if (!Array.isArray(components)) return out;
    for (const c of components) {
        const j = toJson(c);
        if (!j) continue;
        if (j.type === ComponentType.ActionRow) continue;
        if (j.type === ComponentType.Container && Array.isArray(j.components)) {
            const kept = j.components.filter((inner: any) => inner?.type !== ComponentType.ActionRow);
            // Trailing separator temizle
            while (kept.length > 0 && kept[kept.length - 1]?.type === ComponentType.Separator) {
                kept.pop();
            }
            if (kept.length > 0) {
                out.push({ ...j, components: kept });
            }
        } else {
            out.push(j);
        }
    }
    return out;
}

function replaceActionRows(existingV2: any[], newActionRows: any[]): any[] {
    const base = stripActionRows(existingV2);
    const rows = (newActionRows || []).map(toJson).filter((j) => j && j.type === ComponentType.ActionRow);
    if (base.length === 0) return rows;
    if (rows.length === 0) return base;

    const last = base[base.length - 1];
    if (last?.type === ComponentType.Container) {
        const nextChildren = [...last.components];
        const testTotal = countComponents(base) + countComponents(rows) + 1;
        if (testTotal <= MAX_TOTAL_COMPONENTS) {
            if (nextChildren.length > 0 && nextChildren[nextChildren.length - 1]?.type !== ComponentType.Separator) {
                nextChildren.push({ type: ComponentType.Separator, divider: true, spacing: 1 });
            }
            nextChildren.push(...rows);
            base[base.length - 1] = { ...last, components: nextChildren };
            return base;
        }
    }
    return [...base, ...rows];
}

function countComponents(list: any): number {
    let n = 0;
    if (!Array.isArray(list)) return 0;
    for (const c of list) {
        if (!c) continue;
        n += 1;
        if (Array.isArray(c.components)) n += countComponents(c.components);
        if (c.accessory) n += 1;
        if (Array.isArray(c.items)) n += 0; // MediaGallery counts as 1
    }
    return n;
}

function countTextLength(list: any): number {
    let n = 0;
    if (!Array.isArray(list)) return 0;
    for (const c of list) {
        if (!c) continue;
        if (c.type === ComponentType.TextDisplay && typeof c.content === 'string') {
            n += c.content.length;
        }
        if (Array.isArray(c.components)) n += countTextLength(c.components);
    }
    return n;
}

function clampText(text: string, budget: number): string {
    if (typeof text !== 'string') return '';
    if (budget <= 0) return '';
    if (text.length <= budget) return text;
    return budget > 3 ? text.slice(0, budget - 3) + '...' : text.slice(0, budget);
}

function formatFields(fields: any): string[] {
    if (!Array.isArray(fields) || fields.length === 0) return [];
    const blocks: string[] = [];
    let inlineGroup: any[] = [];

    const flushInline = () => {
        if (inlineGroup.length === 0) return;
        const text = inlineGroup
            .map((f) => `**${upgradeEmojis(String(f.name || ''))}**\n${upgradeEmojis(String(f.value || ''))}`)
            .join('\n\n');
        blocks.push(text);
        inlineGroup = [];
    };

    for (const f of fields) {
        if (!f || (!f.name && !f.value)) continue;
        if (f.inline) {
            inlineGroup.push(f);
            if (inlineGroup.length >= 3) flushInline();
        } else {
            flushInline();
            blocks.push(`**${upgradeEmojis(String(f.name || ''))}**\n${upgradeEmojis(String(f.value || ''))}`);
        }
    }
    flushInline();
    return blocks;
}

function embedToContainer(embedLike: any, remainingTextBudget: number, extraPrefixText: string | null = null): any {
    const raw = toJson(embedLike);
    if (!raw || typeof raw !== 'object') return null;

    let budget = remainingTextBudget;
    const takeText = (str: string): string => {
        const clean = clampText(str, budget);
        budget -= clean.length;
        return clean;
    };

    const children = [];
    const headerLines = [];

    if (extraPrefixText) {
        const t = takeText(upgradeEmojis(String(extraPrefixText)));
        if (t) headerLines.push(t);
    }

    if (raw.author?.name) {
        const authorTxt = upgradeEmojis(String(raw.author.name));
        const formatted = raw.author.url && /^https?:\/\//i.test(raw.author.url)
            ? `-# [${authorTxt}](${raw.author.url})`
            : `-# ${authorTxt}`;
        const t = takeText(formatted);
        if (t) headerLines.push(t);
    }

    if (raw.title) {
        const titleTxt = upgradeEmojis(String(raw.title));
        const formatted = raw.url && /^https?:\/\//i.test(raw.url)
            ? `## [${titleTxt}](${raw.url})`
            : `## ${titleTxt}`;
        const t = takeText(formatted);
        if (t) headerLines.push(t);
    }

    const descText = raw.description ? takeText(upgradeEmojis(String(raw.description))) : '';
    const thumbUrl = isValidMediaUrl(raw.thumbnail?.url) ? raw.thumbnail.url : null;

    // Thumbnail varsa SectionBuilder ile şık sağ üst görsel oluştur
    const sectionDisplays = [];
    if (headerLines.length > 0) {
        sectionDisplays.push({ type: ComponentType.TextDisplay, content: headerLines.join('\n') });
    }
    if (descText && thumbUrl && sectionDisplays.length < 3) {
        // Section içindeki toplam metin çok uzunsa açıklamayı aşağıya koy
        if (descText.length <= 1200) {
            sectionDisplays.push({ type: ComponentType.TextDisplay, content: descText });
        }
    }

    if (thumbUrl && sectionDisplays.length > 0) {
        children.push({
            type: ComponentType.Section,
            components: sectionDisplays,
            accessory: {
                type: ComponentType.Thumbnail,
                media: { url: thumbUrl },
            },
        });
        if (descText && sectionDisplays.length === 1 && headerLines.length > 0) {
            children.push({ type: ComponentType.TextDisplay, content: descText });
        } else if (descText && descText.length > 1200) {
            children.push({ type: ComponentType.TextDisplay, content: descText });
        }
    } else {
        if (headerLines.length > 0) {
            children.push({ type: ComponentType.TextDisplay, content: headerLines.join('\n') });
        }
        if (descText) {
            children.push({ type: ComponentType.TextDisplay, content: descText });
        }
    }

    // Fields
    const fieldBlocks = formatFields(raw.fields);
    if (fieldBlocks.length > 0 && budget > 10) {
        if (children.length > 0) {
            children.push({ type: ComponentType.Separator, divider: true, spacing: 1 });
        }
        const merged = takeText(fieldBlocks.join('\n\n'));
        if (merged) {
            children.push({ type: ComponentType.TextDisplay, content: merged });
        }
    }

    // Image (MediaGallery — GIF attachment:// dahil)
    if (isValidMediaUrl(raw.image?.url)) {
        children.push({
            type: ComponentType.MediaGallery,
            items: [{ media: { url: raw.image.url } }],
        });
    }

    // Footer + Timestamp
    const footerParts = [];
    if (raw.footer?.text) footerParts.push(upgradeEmojis(String(raw.footer.text)));
    if (raw.timestamp) {
        const ts = Math.floor(new Date(raw.timestamp).getTime() / 1000);
        if (Number.isFinite(ts) && ts > 0) footerParts.push(`<t:${ts}:R>`);
    }
    if (footerParts.length > 0 && budget > 5) {
        const footerTxt = takeText(`-# ${footerParts.join(' • ')}`);
        if (footerTxt) {
            children.push({ type: ComponentType.Separator, divider: true, spacing: 1 });
            children.push({ type: ComponentType.TextDisplay, content: footerTxt });
        }
    }

    if (children.length === 0) return null;

    const accent = safeColor(raw.color) ?? DEFAULT_ACCENT;
    return {
        type: ComponentType.Container,
        accent_color: accent,
        components: children,
    };
}

function convertToV2(input: any, ctx: { existingV2?: any[] | null; clearLegacy?: boolean } = {}): any {
    try {
        // String girdiyi normalize et
        let options;
        if (typeof input === 'string') {
            options = { content: input };
        } else if (input && typeof input === 'object') {
            options = { ...input };
        } else {
            return input;
        }

        // Düz metin (embed/V2 kutusu olmadan) gönderilmesi istenen mesajlar (ör. AI sohbet)
        if (options.noV2) {
            delete options.noV2;
            return options;
        }

        // Halihazırda V2 ise yapısını koru ama temel/eski emojileri yine nc_* ile yükselt
        if (isAlreadyV2(options)) {
            if (options.ephemeral) {
                options.flags = parseFlagsBitfield(options.flags, true) | IS_V2;
                delete options.ephemeral;
            }
            if (Array.isArray(options.components)) {
                options.components = upgradeComponentTree(options.components);
            }
            return options;
        }

        const hasContent = typeof options.content === 'string' && options.content.trim().length > 0;
        const hasEmbeds = Array.isArray(options.embeds) && options.embeds.length > 0;
        const hasComponentsProp = Object.prototype.hasOwnProperty.call(options, 'components');
        const incomingRows = Array.isArray(options.components)
            ? options.components.map(toJson).filter((j: any) => j && j.type === ComponentType.ActionRow)
            : [];

        const existingV2 = ctx.existingV2 || null;
        const isEditingExistingV2 = Boolean(existingV2 && existingV2.length > 0);

        // Sadece dosya gönderiliyorsa (metin/embed/buton yok) dokunma
        if (!hasContent && !hasEmbeds && !hasComponentsProp) {
            return input;
        }

        // Mevcut V2 mesajında sadece `components` güncelleniyorsa (örn: collector bitişi `components: []` veya buton toggle!)
        if (!hasContent && !hasEmbeds && hasComponentsProp) {
            if (!isEditingExistingV2) {
                // Eski V2 olmayan mesaja dokunma
                return input;
            }
            const nextV2 = incomingRows.length === 0
                ? stripActionRows(existingV2!)
                : replaceActionRows(existingV2!, incomingRows);

            const flags = parseFlagsBitfield(options.flags, options.ephemeral) | IS_V2;
            const out = { ...options, components: nextV2, flags };
            delete out.content;
            delete out.embeds;
            delete out.ephemeral;
            return out;
        }

        // Yeni `content` / `embeds` → V2 Container dönüştürme
        const containers = [];
        let remainingText = MAX_TOTAL_TEXT;

        if (hasEmbeds) {
            for (let i = 0; i < options.embeds.length; i++) {
                const prefix = (i === 0 && hasContent) ? options.content : null;
                const container = embedToContainer(options.embeds[i], remainingText, prefix);
                if (container) {
                    remainingText -= countTextLength([container]);
                    containers.push(container);
                }
            }
        } else if (hasContent) {
            const cleanText = clampText(upgradeEmojis(options.content), remainingText);
            if (cleanText) {
                containers.push({
                    type: ComponentType.Container,
                    accent_color: inferAccentFromText(cleanText),
                    components: [
                        { type: ComponentType.TextDisplay, content: cleanText },
                    ],
                });
            }
        }

        if (containers.length === 0) {
            return input;
        }

        // Eğer editReply / edit sırasında `components` undefined geldiyse ve mevcut V2 mesajda butonlar varsa koru!
        const rowsToAttach = hasComponentsProp
            ? incomingRows
            : (isEditingExistingV2 ? extractActionRows(existingV2) : []);

        let finalComponents = [...containers];
        if (rowsToAttach.length > 0) {
            const last = finalComponents[finalComponents.length - 1];
            const projectedCount = countComponents(finalComponents) + countComponents(rowsToAttach) + 1;
            if (projectedCount <= MAX_TOTAL_COMPONENTS && last?.type === ComponentType.Container) {
                const children = [...last.components];
                if (children.length > 0 && children[children.length - 1]?.type !== ComponentType.Separator) {
                    children.push({ type: ComponentType.Separator, divider: true, spacing: 1 });
                }
                children.push(...rowsToAttach);
                finalComponents[finalComponents.length - 1] = { ...last, components: children };
            } else {
                // Component sayısı taşarsa dışarıya ekle (max 40 limitini aşmadan)
                for (const r of rowsToAttach) {
                    if (countComponents(finalComponents) + countComponents([r]) <= MAX_TOTAL_COMPONENTS) {
                        finalComponents.push(r);
                    }
                }
            }
        }

        // Sert Discord limiti kontrolü (40 component)
        if (countComponents(finalComponents) > MAX_TOTAL_COMPONENTS) {
            return input;
        }

        const out = { ...options };
        out.components = upgradeComponentTree(finalComponents);
        out.flags = parseFlagsBitfield(options.flags, options.ephemeral) | IS_V2;
        delete out.content;
        delete out.embeds;
        delete out.ephemeral;

        return out;
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('⚠️ [V2] Dönüştürme atlandı:', msg);
        return input;
    }
}

let _installed = false;

function installV2Patch(): void {
    if (_installed) return;
    _installed = true;

    const wrapSendLike = (proto: any, methodName: string): void => {
        if (!proto || typeof proto[methodName] !== 'function') return;
        const orig = proto[methodName];
        proto[methodName] = function (this: any, options: any, ...rest: any[]) {
            const converted = convertToV2(options);
            return orig.call(this, converted, ...rest);
        };
    };

    const wrapInteractionReply = (proto: any, methodName: string): void => {
        if (!proto || typeof proto[methodName] !== 'function') return;
        const orig = proto[methodName];
        proto[methodName] = function (this: any, options: any, ...rest: any[]) {
            const converted = convertToV2(options);
            if (converted && converted.components && (parseFlagsBitfield(converted.flags) & IS_V2)) {
                cacheComponents(this.token, converted.components);
            }
            return orig.call(this, converted, ...rest);
        };
    };

    const wrapInteractionEditReply = (proto: any): void => {
        if (!proto || typeof proto.editReply !== 'function') return;
        const orig = proto.editReply;
        proto.editReply = function (this: any, options: any, ...rest: any[]) {
            const existingV2 = getCachedComponents(this.token);
            const converted = convertToV2(options, { existingV2, clearLegacy: !existingV2 });
            if (converted && converted.components && (parseFlagsBitfield(converted.flags) & IS_V2)) {
                cacheComponents(this.token, converted.components);
            }
            return orig.call(this, converted, ...rest);
        };
    };

    const wrapInteractionUpdate = (proto: any): void => {
        if (!proto || typeof proto.update !== 'function') return;
        const orig = proto.update;
        proto.update = function (this: any, options: any, ...rest: any[]) {
            const msg = this.message;
            const existingV2 = isMessageV2(msg)
                ? msg.components.map(toJson).filter(Boolean)
                : getCachedComponents(msg?.interaction?.token);
            const converted = convertToV2(options, { existingV2, clearLegacy: false });
            if (converted && converted.components && (parseFlagsBitfield(converted.flags) & IS_V2)) {
                cacheComponents(this.token, converted.components);
            }
            return orig.call(this, converted, ...rest);
        };
    };

    // Kanallar & Mesajlar
    wrapSendLike(djs.BaseGuildTextChannel?.prototype, 'send');
    wrapSendLike(djs.BaseGuildVoiceChannel?.prototype, 'send');
    wrapSendLike(djs.ThreadChannel?.prototype, 'send');
    wrapSendLike(djs.DMChannel?.prototype, 'send');
    wrapSendLike(djs.User?.prototype, 'send');
    wrapSendLike(djs.GuildMember?.prototype, 'send');
    wrapSendLike(djs.Message?.prototype, 'reply');

    // Message.edit (collector bitişlerinde components: [] güvenliği + canlı güncelleme)
    if (djs.Message?.prototype?.edit) {
        const origEdit = djs.Message.prototype.edit;
        (djs.Message.prototype as any).edit = function (this: any, options: any, ...rest: any[]) {
            const existingV2 = isMessageV2(this)
                ? this.components.map(toJson).filter(Boolean)
                : null;
            const converted = convertToV2(options, { existingV2, clearLegacy: !existingV2 });
            return Reflect.apply(origEdit, this, [converted, ...rest]);
        };
    }

    // MessagePayload.resolveBody güvenliği: V2 flag varken boş content/embeds alanlarını asla gönderme
    if (djs.MessagePayload?.prototype?.resolveBody) {
        const origResolveBody = djs.MessagePayload.prototype.resolveBody;
        djs.MessagePayload.prototype.resolveBody = function (this: any, ...args: any[]) {
            const payload = Reflect.apply(origResolveBody, this, args);
            const body = payload?.body as Record<string, any> | undefined;
            if (body && typeof body.flags === 'number' && (body.flags & IS_V2) === IS_V2) {
                if (!body.content) delete body.content;
                if (Array.isArray(body.embeds) && body.embeds.length === 0) delete body.embeds;
            }
            return payload;
        };
    }

    // Etkileşimler (Slash, Buton, Select Menu, Modal)
    for (const proto of [
        djs.CommandInteraction?.prototype,
        djs.MessageComponentInteraction?.prototype,
        djs.ModalSubmitInteraction?.prototype,
    ]) {
        wrapInteractionReply(proto, 'reply');
        wrapInteractionReply(proto, 'followUp');
        wrapInteractionEditReply(proto);
    }
    wrapInteractionUpdate(djs.MessageComponentInteraction?.prototype);
    wrapInteractionUpdate(djs.ModalSubmitInteraction?.prototype);
}

export = {
    installV2Patch,
    convertToV2,
    stripActionRows,
    replaceActionRows,
};
