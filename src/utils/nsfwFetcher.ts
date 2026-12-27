/**
 * High-Performance Ultra-Fast NSFW & Aesthetic Image Fetcher v3
 * Multi-Provider Architecture with PARALLEL Multi-Subreddit Fetching
 * Max Variety: Fetches from ALL subreddits at once, not just one random pick
 * Pre-fetching, In-Memory 0ms Queues & 500-Item Anti-Duplicate Protection
 */

import axios = require('axios');

const CACHE_TARGET_SIZE = 80;
const TIMEOUT_MS = 3000;
const MAX_HISTORY_SIZE = 1500;

// Anti-duplicate memory history (persisted in global so hot-reload doesn't reset)
global.__nsfwRecentlyUsed = global.__nsfwRecentlyUsed || new Set();
const recentlyUsed = global.__nsfwRecentlyUsed;

function markAsUsed(url: string | null | undefined): void {
    if (!url) return;
    recentlyUsed.add(url);
    if (recentlyUsed.size > MAX_HISTORY_SIZE) {
        const first = recentlyUsed.values().next().value;
        if (first !== undefined) recentlyUsed.delete(first);
    }
}

function isRecentlyUsed(url: string | null | undefined): boolean {
    return Boolean(url && recentlyUsed.has(url));
}

function isValidImageUrl(url: unknown): url is string {
    if (!url || typeof url !== 'string') return false;
    if (url.includes('redgifs.com/watch') || url.includes('/gallery/')) return false;
    return /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || /nekobot\.xyz/i.test(url) || /i\.redd\.it/i.test(url) || /i\.imgur\.com/i.test(url);
}

function isGifUrl(url: unknown): url is string {
    if (!url || typeof url !== 'string') return false;
    if (url.includes('redgifs.com/watch') || url.includes('/gallery/')) return false;
    return /\.gif(\?.*)?$/i.test(url);
}

// In-memory queues for instant 0ms responses (persisted in global)
global.__nsfwCaches = global.__nsfwCaches || {
    ass: [],
    feet: [],
    boobs: [],
    asian: []
};
const imageCaches = global.__nsfwCaches;

// Verified Fallback Pools for Instant 0ms Fail-Safe Delivery (100% Curated Busty / NSFW Asian Models & Gifs)
const FALLBACKS: Record<string, string[]> = {
    asian: [
        "https://i.redd.it/3o3hycq5uivh1.png",
        "https://i.redd.it/cltb2q0qpc2i1.gif",
        "https://i.redd.it/2az0eulw8t1i1.gif",
        "https://i.redd.it/7a2r2b5lze2i1.gif",
        "https://i.redd.it/mi2jlmo95k1i1.gif",
        "https://i.redd.it/31clj6ehui2i1.gif",
        "https://i.redd.it/ctl2prq4rc2i1.gif",
        "https://i.redd.it/qo0qfyh32g2i1.png",
        "https://i.redd.it/volqopo5x12i1.gif",
        "https://i.redd.it/b2xshbce292i1.gif",
        "https://i.redd.it/ib0bxvsdoj1i1.gif",
        "https://i.redd.it/1lr7u9eox92i1.gif",
        "https://i.redd.it/jtk5mzwfew1i1.gif",
        "https://i.redd.it/6k5tql2pr92i1.gif",
        "https://i.redd.it/c9d850dii12i1.gif",
        "https://i.redd.it/03oiof1sz02i1.gif",
        "https://i.redd.it/mhjui5ee4s1i1.gif",
        "https://i.redd.it/stgxfz6dks1i1.png",
        "https://i.redd.it/6ormwxnh2d1i1.png",
        "https://i.redd.it/uumbgnflaivh1.gif",
        "https://i.redd.it/1un27qi25cvh1.gif",
        "https://i.redd.it/14pjcdx7ay1i1.gif",
        "https://i.redd.it/0jh5ukcmaszh1.gif",
        "https://i.redd.it/emwrmrc4e9zh1.gif",
        "https://i.redd.it/4favduidamzh1.gif",
        "https://i.redd.it/6eiygyqpj1yh1.gif"
    ],
    ass: [
        "https://i0.nekobot.xyz/1/7/3/1e7d535f570accb80afbbc8126f41.jpg",
        "https://cdn.nekobot.xyz/b/e/c/a595adcd6480facbff3a0c9091a4e.png",
        "https://cdn.nekobot.xyz/d/4/3/85dddc233e3e06aac135b685e38fa.jpg",
        "https://cdn.nekobot.xyz/d/e/d/b2d0806df542f402b31c45b2e55b0.gif",
        "https://i0.nekobot.xyz/5/0/e/010497c3113a3c3cb1c9bef0fcc5a54b15321.jpg",
        "https://cdn.nekobot.xyz/d/0/a/200123e55b0d1f6f4ba532878a493.jpg",
        "https://cdn.nekobot.xyz/d/9/f/e8f51904243cdc9fc0a417bca4621.jpg",
        "https://i0.nekobot.xyz/3/6/d/6a180164e24cd01e6d777654eee9c.gif",
        "https://i0.nekobot.xyz/0/4/f/49b716fdc2d83622226300502fa5a5da2bad8.jpg",
        "https://i0.nekobot.xyz/0/5/9/a0f8ab542dae62311ac524e1129b7.png",
        "https://i0.nekobot.xyz/5/e/2/c80de0ca1c0ef0f6e410065626968.jpg",
        "https://i0.nekobot.xyz/1/f/0/2e39958512990666d87f7f0fda4b9.gif",
        "https://cdn.nekobot.xyz/b/a/1/544aa01e232c39cbb15084c7f70ef.jpg",
        "https://i0.nekobot.xyz/3/3/0/bd36a6625e3f94bb4965641f96a8f.jpg",
        "https://i0.nekobot.xyz/7/e/d/37c7b7f8cadd0908eb13a718dc751.jpg",
        "https://cdn.nekobot.xyz/a/2/e/4abf7c0fa3373ad1fb112521cdeec.gif",
        "https://cdn.nekobot.xyz/b/6/3/556190b24ea2c57d997307634f721.jpg",
        "https://i0.nekobot.xyz/2/0/4/fccd6b13e1a848c99614b486a631e.png",
        "https://i0.nekobot.xyz/4/8/9/d0cf683380fdb598ec68730f93385.JPG",
        "https://i0.nekobot.xyz/2/9/d/bd87e767191bfa52684683b418018.gif",
        "https://cdn.nekobot.xyz/d/6/2/7f97233b4604975a304c8f6ae5644.jpg",
        "https://cdn.nekobot.xyz/b/d/4/eec2252268c13380af80928d46f79.jpg",
        "https://i.redd.it/53pmadm9q82i1.gif",
        "https://i.redd.it/vc2n8dmaw92i1.png"
    ],
    feet: [
        "https://i0.nekobot.xyz/8/e/e/1a8f7d33cb1755fa38408e75a1e3b.jpg",
        "https://cdn.nekobot.xyz/9/9/e/8995e070ffa4c71a8bd285ee81d0a.jpg",
        "https://i0.nekobot.xyz/0/6/6/bafbd07a8605d3bc3769cb4ee4a5d3e81fda3.jpg",
        "https://i0.nekobot.xyz/1/5/3/d9552e53ff5f8ff87d703394c7bd5.jpg",
        "https://cdn.nekobot.xyz/a/5/1/ca71c159f87254b187276b88de99d.jpg",
        "https://i0.nekobot.xyz/0/f/7/12c5accb5149aa8d1150cc152e4b2.jpg",
        "https://cdn.nekobot.xyz/9/7/8/8bc361e2bc9ccedfb4aae210f3082.jpg",
        "https://cdn.nekobot.xyz/f/b/e/f4d7a06e2e128242c765cd0cec5a74055f0a6.jpg",
        "https://i0.nekobot.xyz/7/2/6/8b8d8f5a08bfff90be5c493640d96bcfed699.jpg",
        "https://i0.nekobot.xyz/1/3/9/31b70600396d9e5b50ce85adf31d8.jpg",
        "https://i0.nekobot.xyz/5/3/d/f4ff1ed17161e5bd0d8c4f987e1455c225829.jpg",
        "https://cdn.nekobot.xyz/f/8/e/7da580c11f46248a651e38120620546bb5f22.jpg",
        "https://i.redd.it/nzcz4nd6s31i1.png"
    ],
    boobs: [
        "https://cdn.nekobot.xyz/b/f/3/925a2615666c52276f448e42717af8fa755e0.jpg",
        "https://i0.nekobot.xyz/4/3/f/576e5aa2e0c056915d362d1e29d01.png",
        "https://cdn.nekobot.xyz/e/e/8/235a2f93b268621708dd25ee384c5.png",
        "https://cdn.nekobot.xyz/e/5/c/2d14334c0af084034d0af3f3d3d60.gif",
        "https://i0.nekobot.xyz/6/d/d/a289d62fdbed770ef545fb6e34410.gif",
        "https://i0.nekobot.xyz/7/d/e/13c6f01e44a614cfc0fb57ae2cebd.jpg",
        "https://i0.nekobot.xyz/1/f/3/869511357c603917e6cb21b5466c1.jpg",
        "https://cdn.nekobot.xyz/e/7/a/ea5569e77e314cc897cc6fbe76abc.jpg",
        "https://cdn.nekobot.xyz/f/7/2/d8bcd3186ffef189ea5a5a30a328b3d5b946a.png",
        "https://i0.nekobot.xyz/2/f/c/ef108ad5a67ccdbe7abe8e5e9f405.jpg",
        "https://cdn.nekobot.xyz/d/4/b/4cac45a2e15d80b6f9235ee5fd5d0.jpg",
        "https://i0.nekobot.xyz/2/9/d/4b1ad9d70904bf7cf609cd9a6ea3b.jpg",
        "https://i.redd.it/4awdo7b1hk2i1.png",
        "https://i.redd.it/8orje0eldb2i1.png"
    ]
};

// Strict, accurate endpoints for each category (NO non-Asian mixup in asian)
const NEKOBOT_TYPES: Record<string, string[]> = {
    ass: ['ass', 'hass'],
    feet: ['feet'],
    boobs: ['boobs', 'hboobs']
};

const REDDIT_SUBREDDITS: Record<string, string[]> = {
    asian: [
        'AsianGifs',        // Dedicated Asian GIFs
        'AsianNSFW',        // Asian NSFW GIFs & media
        'bustyasians',      // Busty Asian women
        'juicyasians',      // Curvy busty Asian glamour
        'AsiansGoneWild',   // Asian women gone wild
        'AsianBlowjobs',    // Explicit Asian GIFs
        'AsianCumsluts',    // Explicit Asian GIFs
        'asiancuties'       // Asian cuties
    ],
    boobs: ['boobs', 'hugeboobs', 'BigBoobsGonewild', 'tittydrop', 'boobgifs'],
    ass: ['ass', 'pawg', 'asstastic', 'assgifs', 'booty_gifs'],
    feet: ['feet', 'FeetLoversHeaven', 'FootFetishGIFs']
};

// Massive Multi-Query HD Image Database (Over 38,000+ indexed galleries, infinite variety)
const EPORNER_QUERIES: Record<string, string[]> = {
    asian: [
        'asian+busty',
        'japanese+busty',
        'korean+busty',
        'asian+big+tits',
        'gravure+idol',
        'asian+huge+boobs',
        'jav+busty',
        'asian+curvy+busty',
        'korean+big+boobs',
        'japanese+gravure'
    ],
    boobs: [
        'big+tits',
        'huge+boobs',
        'busty',
        'natural+big+tits',
        'massive+breasts'
    ],
    ass: [
        'big+ass',
        'pawg+ass',
        'bubble+butt',
        'booty',
        'curvy+ass'
    ]
};

/**
 * Fetch from Eporner API (38,000+ video galleries with 15 HD stills per video)
 * Provides tens of thousands of completely unique photos across randomized pages
 */
async function fetchFromEporner(category: string): Promise<string[]> {
    const queries = (EPORNER_QUERIES as Record<string, string[]>)[category];
    if (!queries || queries.length === 0) return [];

    const picks: { q: string; page: number }[] = [];
    for (let i = 0; i < 3; i++) {
        picks.push({
            q: queries[Math.floor(Math.random() * queries.length)],
            page: Math.floor(Math.random() * 50) + 1
        });
    }

    const urls: string[] = [];
    const fetchPage = async ({ q, page }: { q: string; page: number }) => {
        try {
            const res = await axios.get(`https://www.eporner.com/api/v2/video/search/?query=${q}&per_page=15&page=${page}&thumbsize=big`, {
                timeout: TIMEOUT_MS
            });
            if (res.data && res.data.videos) {
                for (const v of res.data.videos) {
                    if (v.thumbs && v.thumbs.length > 0) {
                        const pick = v.thumbs[Math.floor(Math.random() * v.thumbs.length)];
                        if (pick && pick.src && isValidImageUrl(pick.src) && !isRecentlyUsed(pick.src)) {
                            urls.push(pick.src);
                        }
                    }
                }
            }
        } catch (e) {}
    };

    await Promise.allSettled(picks.map(p => fetchPage(p)));
    return urls;
}

/**
 * Fetch from NekoBot API - fires MULTIPLE parallel requests for variety
 */
async function fetchFromNekoBot(category: string): Promise<string[]> {
    const types = (NEKOBOT_TYPES as Record<string, string[]>)[category];
    if (!types || types.length === 0) return [];
    
    // Pick 3 random types and fire them in parallel for maximum variety
    const picks = [];
    for (let i = 0; i < 3; i++) {
        picks.push(types[Math.floor(Math.random() * types.length)]);
    }
    
    const promises = picks.map(async (selectedType) => {
        try {
            const res = await axios.get(`https://nekobot.xyz/api/image?type=${selectedType}`, {
                timeout: TIMEOUT_MS
            });
            if (res.data && res.data.message && isValidImageUrl(res.data.message)) {
                return res.data.message;
            }
        } catch (e) {}
        return null;
    });
    
    const results = await Promise.allSettled(promises);
    return results
        .filter((r): r is PromiseFulfilledResult<string> => r.status === 'fulfilled' && Boolean(r.value))
        .map(r => r.value);
}

/**
 * Fetch from a SINGLE subreddit - returns array of valid URLs
 */
async function fetchFromOneSub(sub: string): Promise<string[]> {
    try {
        const res = await axios.get(`https://meme-api.com/gimme/${sub}/50`, {
            timeout: TIMEOUT_MS
        });
        if (res.data) {
            const items = res.data.memes || (res.data.url ? [res.data] : []);
            return items
                .filter((item: any) => item.nsfw === true && item.url && isValidImageUrl(item.url))
                .map((item: any) => item.url);
        }
    } catch (e) {}
    return [];
}

/**
 * PARALLEL MULTI-SUBREDDIT FETCHER
 * Fires requests to ALL subreddits simultaneously, collects all unique URLs.
 * This is the key to variety - we don't pick one random sub, we query them ALL.
 */
async function fetchAllFromReddit(category: string): Promise<string[]> {
    const subs = (REDDIT_SUBREDDITS as Record<string, string[]>)[category];
    if (!subs || subs.length === 0) return [];

    // Fire ALL subreddits in parallel
    const promises = subs.map((sub: string) => fetchFromOneSub(sub));
    const results = await Promise.allSettled(promises);

    const allUrls = [];
    for (const res of results) {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
            allUrls.push(...res.value);
        }
    }

    // Deduplicate & filter already-used
    const unique = [...new Set(allUrls)].filter(u => !isRecentlyUsed(u));

    // Shuffle for randomness (Fisher-Yates)
    for (let i = unique.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [unique[i], unique[j]] = [unique[j], unique[i]];
    }

    return unique;
}

/**
 * Fetch one unique image (for live requests when cache is empty)
 */
async function fetchOneUnique(category: string): Promise<string | null> {
    const fetchers = [];
    if (EPORNER_QUERIES[category]) {
        fetchers.push(fetchFromEporner(category));
    }
    fetchers.push(fetchAllFromReddit(category));
    if (NEKOBOT_TYPES[category]) {
        fetchers.push(fetchFromNekoBot(category));
    }

    try {
        const results = await Promise.allSettled(fetchers);
        for (const res of results) {
            if (res.status === 'fulfilled' && Array.isArray(res.value) && res.value.length > 0) {
                const fresh = res.value.filter(u => !isRecentlyUsed(u));
                if (fresh.length > 0) return fresh[Math.floor(Math.random() * fresh.length)];
            }
        }
    } catch (e) {}
    return null;
}

/**
 * Background cache refiller - pulls from Multi-Reddit & Eporner simultaneously
 */
async function refillCache(category: string): Promise<void> {
    const queue = imageCaches[category];
    if (!queue) return;

    // Fetch from all available providers in parallel
    const promises = [fetchAllFromReddit(category)];
    if (EPORNER_QUERIES[category]) {
        promises.push(fetchFromEporner(category));
    }
    if (NEKOBOT_TYPES[category]) {
        promises.push(fetchFromNekoBot(category));
    }

    const settled = await Promise.allSettled(promises);
    const pooled = [];
    for (const r of settled) {
        if (r.status === 'fulfilled' && Array.isArray(r.value)) {
            pooled.push(...r.value);
        }
    }

    // Shuffle pooled results completely (Fisher-Yates) so no single source dominates
    for (let i = pooled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pooled[i], pooled[j]] = [pooled[j], pooled[i]];
    }

    for (const url of pooled) {
        if (queue.length >= CACHE_TARGET_SIZE) break;
        if (!isRecentlyUsed(url) && !queue.includes(url)) {
            queue.push(url);
        }
    }

    // Fill remaining spots from verified fallback pool if needed
    if (queue.length < 20) {
        const pool = FALLBACKS[category] || FALLBACKS.ass;
        const available = pool.filter(u => !isRecentlyUsed(u) && !queue.includes(u));
        for (const url of available) {
            if (queue.length >= CACHE_TARGET_SIZE) break;
            queue.push(url);
        }
    }

    // Final shuffle
    for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
    }
}

/**
 * Instant 0ms - 50ms image retrieval
 */
async function getFastImage(category: string): Promise<string> {
    const cat = imageCaches[category] ? category : 'ass';
    const queue = imageCaches[cat];

    let chosenUrl = null;

    // 1. Random pick from pre-fetched memory queue (0ms)
    while (queue.length > 0) {
        const randomIndex = Math.floor(Math.random() * queue.length);
        const url = queue.splice(randomIndex, 1)[0];
        if (!isRecentlyUsed(url)) {
            chosenUrl = url;
            break;
        }
    }

    // 2. If queue was empty, fetch live from Reddit & Eporner simultaneously
    if (!chosenUrl) {
        const fetchers = [fetchAllFromReddit(cat)];
        if (EPORNER_QUERIES[cat]) {
            fetchers.push(fetchFromEporner(cat));
        }
        const results = await Promise.allSettled(fetchers);
        const combined = [];
        for (const r of results) {
            if (r.status === 'fulfilled' && Array.isArray(r.value)) {
                combined.push(...r.value);
            }
        }

        const fresh = combined.filter(u => !isRecentlyUsed(u));
        if (fresh.length > 0) {
            // Tamamen karıştır ki Reddit ve Eporner eşit şansa sahip olsun
            for (let i = fresh.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
            }

            chosenUrl = fresh[0];
            for (let i = 1; i < fresh.length; i++) {
                if (!queue.includes(fresh[i])) {
                    queue.push(fresh[i]);
                }
            }
        }
    }

    // 3. Try NekoBot as secondary source for non-Asian categories
    if (!chosenUrl && NEKOBOT_TYPES[cat]) {
        const nekobotUrls = await fetchFromNekoBot(cat);
        if (nekobotUrls.length > 0 && !isRecentlyUsed(nekobotUrls[0])) {
            chosenUrl = nekobotUrls[0];
        }
    }

    // 4. Fallback to verified local pool if everything else failed
    if (!chosenUrl || isRecentlyUsed(chosenUrl)) {
        const pool = FALLBACKS[cat] || FALLBACKS.ass;
        const available = pool.filter(u => !isRecentlyUsed(u));
        chosenUrl = available.length > 0
            ? available[Math.floor(Math.random() * available.length)]
            : pool[Math.floor(Math.random() * pool.length)];
    }

    markAsUsed(chosenUrl);

    // Asynchronously refill the cache in background when running low
    if (queue.length < 35) {
        setImmediate(() => {
            refillCache(cat).catch(() => {});
        });
    }

    return chosenUrl;
}

// Prefill all caches on startup (all subreddits queried in parallel)
setTimeout(() => {
    ['ass', 'feet', 'boobs', 'asian'].forEach(cat => {
        refillCache(cat).catch(() => {});
    });
}, 500);

/**
 * Fetch ONLY .gif URLs from a single subreddit
 */
async function fetchGifsFromOneSub(sub: string): Promise<string[]> {
    try {
        const res = await axios.get(`https://meme-api.com/gimme/${sub}/50`, {
            timeout: TIMEOUT_MS + 1500
        });
        if (res.data) {
            const items = res.data.memes || (res.data.url ? [res.data] : []);
            return items
                .filter((item: any) => item.nsfw === true && item.url && isGifUrl(item.url))
                .map((item: any) => item.url);
        }
    } catch (e) {}
    return [];
}

/**
 * Fetch GIF-only URLs in parallel across all category subreddits (NO Eporner JPG stills!)
 */
async function getFastGif(category: string): Promise<string> {
    const cat = imageCaches[category] ? category : 'asian';
    const subs = (REDDIT_SUBREDDITS as Record<string, string[]>)[cat] || REDDIT_SUBREDDITS.asian;
    const gifQueueKey = `${cat}_gif`;
    global.__nsfwGifCaches = global.__nsfwGifCaches || {};
    if (!global.__nsfwGifCaches[gifQueueKey]) global.__nsfwGifCaches[gifQueueKey] = [];
    const queue = global.__nsfwGifCaches[gifQueueKey];

    let chosenUrl = null;
    while (queue.length > 0) {
        const idx = Math.floor(Math.random() * queue.length);
        const url = queue.splice(idx, 1)[0];
        if (isGifUrl(url) && !isRecentlyUsed(url)) {
            chosenUrl = url;
            break;
        }
    }

    if (!chosenUrl) {
        const results = await Promise.allSettled(subs.map(s => fetchGifsFromOneSub(s)));
        const pooled = [];
        for (const r of results) {
            if (r.status === 'fulfilled' && Array.isArray(r.value)) {
                pooled.push(...r.value);
            }
        }
        const unique = [...new Set(pooled)].filter(u => isGifUrl(u) && !isRecentlyUsed(u));
        for (let i = unique.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [unique[i], unique[j]] = [unique[j], unique[i]];
        }
        if (unique.length > 0) {
            chosenUrl = unique[0];
            for (let i = 1; i < unique.length && queue.length < 60; i++) {
                if (!queue.includes(unique[i])) queue.push(unique[i]);
            }
        }
    }

    if (!chosenUrl) {
        const pool = (FALLBACKS[cat] || []).filter(isGifUrl);
        if (pool.length > 0) {
            const available = pool.filter(u => !isRecentlyUsed(u));
            chosenUrl = available.length > 0
                ? available[Math.floor(Math.random() * available.length)]
                : pool[Math.floor(Math.random() * pool.length)];
        } else {
            return getFastImage(cat);
        }
    }

    markAsUsed(chosenUrl);
    if (queue.length < 15) {
        setImmediate(() => {
            Promise.allSettled(subs.map(s => fetchGifsFromOneSub(s))).then(results => {
                for (const r of results) {
                    if (r.status === 'fulfilled' && Array.isArray(r.value)) {
                        for (const u of r.value) {
                            if (queue.length >= 60) break;
                            if (isGifUrl(u) && !isRecentlyUsed(u) && !queue.includes(u)) queue.push(u);
                        }
                    }
                }
            }).catch(() => {});
        });
    }
    return chosenUrl;
}

export = {
    getFastImage,
    getFastGif,
    refillCache
};
