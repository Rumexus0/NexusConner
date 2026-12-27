/**
 * NexusMusic — Merkezi Discord Components V2 Dönüştürücü
 *
 * Tüm klasik `content` / `embeds` çıktılarını modern Discord Components V2
 * (ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder,
 * MediaGalleryBuilder, ThumbnailBuilder) yapısına dönüştürür.
 *
 * - Collector bitişlerinde `edit({ components: [] })` çağrısında Container içeriğini korur.
 * - Canlı şarkı sözleri (`editReply({ embeds: [updatedEmbed] })`) sırasında mevcut
 *   kontrol/seek butonlarını koruyarak günceller.
 * - `update({ components: [newRow] })` çağrılarında butonları Container içinde günceller.
 */

import djs = require('discord.js');
const {
    MessageFlags,
    resolveColor,
    ComponentType,
} = djs;
import EMOJIS = require('./emojis');

const IS_V2 = MessageFlags.IsComponentsV2;
const EPHEMERAL = MessageFlags.Ephemeral;
const SUPPRESS_EMBEDS = MessageFlags.SuppressEmbeds;

const V2_TYPES = new Set([
    ComponentType.Section,
    ComponentType.TextDisplay,
    ComponentType.Thumbnail,
    ComponentType.MediaGallery,
    ComponentType.File,
    ComponentType.Separator,
    ComponentType.Container,
]);

// V2 TextDisplay içinde özel emojiler başlık/altbilgi dahil her yerde render edilir.
const HEADING_EMOJI_MAP = [
    ['<a:loading:1571932101974950069>', EMOJIS.LOADING],
    ['❌', EMOJIS.ERROR], ['✖️', EMOJIS.ERROR],
    ['✅', EMOJIS.SUCCESS],
    ['⚠️', EMOJIS.WARN], ['⚠', EMOJIS.WARN],
    ['ℹ️', EMOJIS.INFO], ['ℹ', EMOJIS.INFO],
    ['▶️', EMOJIS.PLAY], ['▶', EMOJIS.PLAY],
    ['⏸️', EMOJIS.PAUSE], ['⏸', EMOJIS.PAUSE],
    ['⏭️', EMOJIS.SKIP], ['⏭', EMOJIS.SKIP],
    ['⏹️', EMOJIS.STOP], ['⏹', EMOJIS.STOP],
    ['🔀', EMOJIS.SHUFFLE],
    ['🔁', EMOJIS.LOOP], ['🔂', EMOJIS.LOOP],
    ['💚', EMOJIS.HEART], ['💔', EMOJIS.UNHEART],
    ['👤', EMOJIS.USER],
    ['⏱️', EMOJIS.TIME], ['⏱', EMOJIS.TIME],
    ['📜', EMOJIS.LYRICS],
    ['💾', EMOJIS.SAVE],
    ['🗑️', EMOJIS.TRASH], ['🗑', EMOJIS.TRASH], ['🧹', EMOJIS.TRASH],
    ['✨', EMOJIS.SPARKLE],
    ['🔊', EMOJIS.VOICE], ['🎧', EMOJIS.VOICE],
    ['📋', EMOJIS.QUEUE],
    ['🎵', EMOJIS.MUSIC], ['🎶', EMOJIS.PLAYING],
    ['📭', EMOJIS.INFO],
    ['⏮️', EMOJIS.PREV], ['⏮', EMOJIS.PREV],
    ['⏪', EMOJIS.REWIND],
    ['⏩', EMOJIS.FORWARD],
    ['🎤', EMOJIS.MIC],
    ['✏️', EMOJIS.EDIT], ['✏', EMOJIS.EDIT],
    ['➕', EMOJIS.PLUS],
    ['➖', EMOJIS.MINUS],
    ['⭐', EMOJIS.STAR],
    ['📌', EMOJIS.PIN],
    ['🔍', EMOJIS.SEARCH],
    ['📁', EMOJIS.FOLDER], ['📂', EMOJIS.FOLDER],
    ['📚', EMOJIS.QUEUE], ['📖', EMOJIS.QUEUE],
    ['🎛️', EMOJIS.PLAY], ['🎛', EMOJIS.PLAY],
    ['🎬', EMOJIS.PLAYING],
    ['💚', EMOJIS.HEART], ['🤍', EMOJIS.HEART],
    ['🟢', EMOJIS.SUCCESS],
    ['⚡', EMOJIS.SPARKLE],
    ['🔗', EMOJIS.PLAY],
    ['💡', EMOJIS.SPARKLE],
    ['📡', EMOJIS.VOICE],
    ['💓', EMOJIS.HEART],
    ['🤖', EMOJIS.MUSIC],
    ['⏳', EMOJIS.LOADING],
    ['1️⃣', EMOJIS.NUM_1], ['1⃣', EMOJIS.NUM_1],
    ['2️⃣', EMOJIS.NUM_2], ['2⃣', EMOJIS.NUM_2],
    ['3️⃣', EMOJIS.NUM_3], ['3⃣', EMOJIS.NUM_3],
    ['4️⃣', EMOJIS.NUM_4], ['4⃣', EMOJIS.NUM_4],
    ['5️⃣', EMOJIS.NUM_5], ['5⃣', EMOJIS.NUM_5],
];

function parseCustomEmojiObj(tag: any) {
    const m = /^<(a)?:([a-zA-Z0-9_]+):(\d+)>$/.exec(tag);
    if (!m) return null;
    return { id: m[3], name: m[2], animated: Boolean(m[1]) };
}

const EMOJI_OBJ_LOOKUP = new Map();
for (const [key, tag] of HEADING_EMOJI_MAP) {
    const obj = parseCustomEmojiObj(tag);
    if (!obj) continue;
    EMOJI_OBJ_LOOKUP.set(key, obj);
}

function upgradeEmojiField(emoji: any) {
    if (!emoji) return emoji;
    if (typeof emoji === 'string') {
        const hit = EMOJI_OBJ_LOOKUP.get(emoji);
        return hit ? { ...hit } : emoji;
    }
    if (typeof emoji === 'object' && !emoji.id && emoji.name) {
        const hit = EMOJI_OBJ_LOOKUP.get(emoji.name)
            || EMOJI_OBJ_LOOKUP.get(emoji.name.replace(/\uFE0F/g, ''))
            || EMOJI_OBJ_LOOKUP.get(emoji.name + '\uFE0F');
        if (hit) return { ...hit };
    }
    return emoji;
}

function upgradeComponentTree(list: any) {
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

const DEFAULT_ACCENT = 0x1DB954; // Spotify / NexusMusic yeşili
const MAX_TOTAL_COMPONENTS = 40;
const MAX_TOTAL_TEXT = 3950;

const _replyCache = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;

function cacheComponents(key: any, components: any) {
    if (!key || !Array.isArray(components)) return;
    _replyCache.set(key, { components: cloneJson(components), ts: Date.now() });
    if (_replyCache.size > 400) {
        const now = Date.now();
        for (const [k, v] of _replyCache) {
            if (now - v.ts > CACHE_TTL_MS) _replyCache.delete(k);
        }
    }
}

function getCachedComponents(key: any) {
    if (!key) return null;
    const entry = _replyCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > CACHE_TTL_MS) {
        _replyCache.delete(key);
        return null;
    }
    return cloneJson(entry.components);
}

function cloneJson(obj: any): any {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return obj.toISOString();
    if (typeof obj.toJSON === 'function') return cloneJson(obj.toJSON());
    if (Array.isArray(obj)) {
        const out = new Array(obj.length);
        for (let i = 0; i < obj.length; i++) {
            const item = obj[i];
            out[i] = (item === undefined || typeof item === 'function') ? null : cloneJson(item);
        }
        return out;
    }
    const out: Record<string, any> = {};
    for (const k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) {
            const x = obj[k];
            if (x !== undefined && typeof x !== 'function') {
                out[k] = cloneJson(x);
            }
        }
    }
    return out;
}

function toJson(comp: any) {
    if (!comp) return null;
    return typeof comp.toJSON === 'function' ? cloneJson(comp.toJSON()) : cloneJson(comp);
}

function upgradeEmojis(text: any) {
    if (typeof text !== 'string' || !text) return text;
    let out = text;
    for (const [uni, custom] of HEADING_EMOJI_MAP) {
        if (out.includes(uni)) out = out.split(uni).join(custom);
    }
    return out;
}

/**
 * Discord markdown linkleri `[etiket](url)` içinde özel emoji (`<a?:ad:id>`)
 * render etmez; ham metin olarak basar. Özel emojileri link dışına taşır.
 */
function formatMarkdownLink(label: string, url: string) {
    const emojiPrefixMatch = label.match(/^((?:<a?:[a-zA-Z0-9_]+:\d+>\s*)+)([\s\S]*)$/);
    const prefix = emojiPrefixMatch ? emojiPrefixMatch[1].trim() + ' ' : '';
    const rest = (emojiPrefixMatch ? emojiPrefixMatch[2] : label)
        .replace(/<a?:[a-zA-Z0-9_]+:\d+>\s*/g, '')
        .trim();
    const safeLabel = rest || label.replace(/<a?:[a-zA-Z0-9_]+:\d+>/g, '').trim() || url;
    return `${prefix}[${safeLabel}](${url})`;
}

function safeColor(color: any) {
    if (color === undefined || color === null) return null;
    if (typeof color === 'number' && Number.isFinite(color)) return color & 0xFFFFFF;
    try {
        return resolveColor(color);
    } catch {
        return null;
    }
}

function inferAccentFromText(text: any) {
    if (!text) return DEFAULT_ACCENT;
    if (text.includes(EMOJIS.ERROR) || text.startsWith('❌')) return 0xED4245;
    if (text.includes(EMOJIS.UNHEART) || text.includes(EMOJIS.STOP) || text.includes(EMOJIS.TRASH)) return 0xFF6B6B;
    if (text.includes(EMOJIS.WARN) || text.includes(EMOJIS.PAUSE)) return 0xF59E0B;
    if (text.includes(EMOJIS.INFO) || text.startsWith('ℹ')) return 0x38BDF8;
    return DEFAULT_ACCENT;
}

function isValidMediaUrl(url: any) {
    if (typeof url !== 'string' || !url) return false;
    return /^https?:\/\//i.test(url) || url.startsWith('attachment://');
}

function parseFlagsBitfield(flags: any, ephemeral?: any) {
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

function isAlreadyV2(options: any) {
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

function isMessageV2(msg: any) {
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

function extractActionRows(components: any) {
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

function stripActionRows(components: any) {
    const out: any[] = [];
    if (!Array.isArray(components)) return out;
    for (const c of components) {
        const j = toJson(c);
        if (!j) continue;
        if (j.type === ComponentType.ActionRow) continue;
        if (j.type === ComponentType.Container && Array.isArray(j.components)) {
            const kept = j.components.filter((inner: any) => inner?.type !== ComponentType.ActionRow);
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

function replaceActionRows(existingV2: any, newActionRows: any) {
    const base = stripActionRows(existingV2);
    const rows = (newActionRows || []).map(toJson).filter((j: any) => j && j.type === ComponentType.ActionRow);
    if (base.length === 0) return rows;
    if (rows.length === 0) return base;

    const last = base[base.length - 1];
    if (last?.type === ComponentType.Container) {
        const nextChildren = [...last.components];
        if (countComponents(base) + countComponents(rows) + 1 <= MAX_TOTAL_COMPONENTS) {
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

function countComponents(list: any) {
    let n = 0;
    if (!Array.isArray(list)) return 0;
    for (const c of list) {
        if (!c) continue;
        n += 1;
        if (Array.isArray(c.components)) n += countComponents(c.components);
        if (c.accessory) n += 1;
    }
    return n;
}

function countTextLength(list: any) {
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

function clampText(text: any, budget: any) {
    if (typeof text !== 'string' || budget <= 0) return '';
    if (text.length <= budget) return text;
    return budget > 3 ? text.slice(0, budget - 3) + '...' : text.slice(0, budget);
}

function formatFields(fields: any) {
    if (!Array.isArray(fields) || fields.length === 0) return [];
    const blocks = [];
    let inlineGroup: any[] = [];

    const flushInline = () => {
        if (inlineGroup.length === 0) return;
        blocks.push(inlineGroup
            .map((f) => `**${upgradeEmojis(String(f.name || ''))}**\n${upgradeEmojis(String(f.value || ''))}`)
            .join('\n\n'));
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

function embedToContainer(embedLike: any, remainingTextBudget: any, extraPrefixText = null) {
    const raw = toJson(embedLike);
    if (!raw || typeof raw !== 'object') return null;

    let budget = remainingTextBudget;
    const takeText = (str: any) => {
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
            ? `-# ${formatMarkdownLink(authorTxt, raw.author.url)}`
            : `-# ${authorTxt}`;
        const t = takeText(formatted);
        if (t) headerLines.push(t);
    }

    if (raw.title) {
        const titleTxt = upgradeEmojis(String(raw.title));
        const formatted = raw.url && /^https?:\/\//i.test(raw.url)
            ? `## ${formatMarkdownLink(titleTxt, raw.url)}`
            : `## ${titleTxt}`;
        const t = takeText(formatted);
        if (t) headerLines.push(t);
    }

    const descText = raw.description ? takeText(upgradeEmojis(String(raw.description))) : '';
    const thumbUrl = isValidMediaUrl(raw.thumbnail?.url) ? raw.thumbnail.url : null;

    const sectionDisplays = [];
    if (headerLines.length > 0) {
        sectionDisplays.push({ type: ComponentType.TextDisplay, content: headerLines.join('\n') });
    }
    const descInSection = Boolean(descText && thumbUrl && sectionDisplays.length < 3 && descText.length <= 1200);
    if (descInSection) {
        sectionDisplays.push({ type: ComponentType.TextDisplay, content: descText });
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
        if (descText && !descInSection) {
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

    if (isValidMediaUrl(raw.image?.url)) {
        children.push({
            type: ComponentType.MediaGallery,
            items: [{ media: { url: raw.image.url } }],
        });
    }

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

    return {
        type: ComponentType.Container,
        accent_color: safeColor(raw.color) ?? DEFAULT_ACCENT,
        components: children,
    };
}

function convertToV2(input: any, ctx: any = {}) {
    try {
        let options;
        if (typeof input === 'string') {
            options = { content: input };
        } else if (input && typeof input === 'object') {
            options = { ...input };
        } else {
            return input;
        }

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

        if (!hasContent && !hasEmbeds && !hasComponentsProp) {
            return input;
        }

        if (!hasContent && !hasEmbeds && hasComponentsProp) {
            if (!isEditingExistingV2) return input;
            const nextV2 = incomingRows.length === 0
                ? stripActionRows(existingV2)
                : replaceActionRows(existingV2, incomingRows);

            const flags = parseFlagsBitfield(options.flags, options.ephemeral) | IS_V2;
            const out = { ...options, components: nextV2, flags };
            delete out.content;
            delete out.embeds;
            delete out.ephemeral;
            return out;
        }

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

        if (containers.length === 0) return input;

        const rowsToAttach = hasComponentsProp
            ? incomingRows
            : (isEditingExistingV2 ? extractActionRows(existingV2) : []);

        const finalComponents = [...containers];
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
                for (const r of rowsToAttach) {
                    if (countComponents(finalComponents) + countComponents([r]) <= MAX_TOTAL_COMPONENTS) {
                        finalComponents.push(r);
                    }
                }
            }
        }

        if (countComponents(finalComponents) > MAX_TOTAL_COMPONENTS) return input;

        const out = { ...options };
        out.components = upgradeComponentTree(finalComponents);
        out.flags = parseFlagsBitfield(options.flags, options.ephemeral) | IS_V2;
        if (hasEmbeds && out.allowedMentions === undefined) {
            out.allowedMentions = { parse: [] };
        }
        delete out.content;
        delete out.embeds;
        delete out.ephemeral;

        return out;
    } catch (err: any) {
        console.warn('⚠️ [V2] Dönüştürme atlandı:', err.message);
        return input;
    }
}

let _installed = false;

function installV2Patch() {
    if (_installed) return;
    _installed = true;

    const wrapSendLike = (proto: any, methodName: any) => {
        if (!proto || typeof proto[methodName] !== 'function') return;
        const orig = proto[methodName];
        proto[methodName] = function (this: any, options: any, ...rest: any[]) {
            return orig.call(this, convertToV2(options, {}), ...rest);
        };
    };

    const wrapInteractionReply = (proto: any, methodName: any) => {
        if (!proto || typeof proto[methodName] !== 'function') return;
        const orig = proto[methodName];
        proto[methodName] = function (this: any, options: any, ...rest: any[]) {
            const converted = convertToV2(options, {});
            if (converted && converted.components && (parseFlagsBitfield(converted.flags) & IS_V2)) {
                cacheComponents(this.token, converted.components);
            }
            return orig.call(this, converted, ...rest);
        };
    };

    const wrapInteractionEditReply = (proto: any) => {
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

    const wrapInteractionUpdate = (proto: any) => {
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

    wrapSendLike(djs.BaseGuildTextChannel?.prototype, 'send');
    wrapSendLike(djs.BaseGuildVoiceChannel?.prototype, 'send');
    wrapSendLike(djs.ThreadChannel?.prototype, 'send');
    wrapSendLike(djs.DMChannel?.prototype, 'send');
    wrapSendLike(djs.User?.prototype, 'send');
    wrapSendLike(djs.GuildMember?.prototype, 'send');
    wrapSendLike(djs.Message?.prototype, 'reply');

    if (djs.Message?.prototype?.edit) {
        const origEdit = djs.Message.prototype.edit;
        djs.Message.prototype.edit = function (options, ...rest) {
            const existingV2 = isMessageV2(this)
                ? this.components.map(toJson).filter(Boolean)
                : null;
            return origEdit.call(this, convertToV2(options, { existingV2, clearLegacy: !existingV2 }), ...rest);
        };
    }

    // MessagePayload.resolveBody güvenliği: V2 flag varken boş content/embeds alanlarını asla gönderme
    if (djs.MessagePayload?.prototype?.resolveBody) {
        const origResolveBody = djs.MessagePayload.prototype.resolveBody;
        djs.MessagePayload.prototype.resolveBody = function (...args) {
            const payload = Reflect.apply(origResolveBody, this, args);
            const body = payload?.body as Record<string, any> | undefined;
            if (body && typeof body.flags === 'number' && (body.flags & IS_V2) === IS_V2) {
                if (!body.content) delete body.content;
                if (Array.isArray(body.embeds) && body.embeds.length === 0) delete body.embeds;
            }
            return payload;
        };
    }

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
