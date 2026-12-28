const DISCORD_API = 'https://discord.com/api/v10';

export async function exchangeCode(code) {
  const body = new URLSearchParams({
    client_id: process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID,
    client_secret: process.env.DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: process.env.DISCORD_REDIRECT_URI,
  });

  const res = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!res.ok) {
    throw new Error('Failed to exchange code');
  }

  return res.json();
}

export async function refreshToken(refresh_token) {
  const body = new URLSearchParams({
    client_id: process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID,
    client_secret: process.env.DISCORD_CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: refresh_token,
  });

  const res = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!res.ok) {
    throw new Error('Failed to refresh token');
  }

  return res.json();
}

export async function getUserInfo(accessToken) {
  const res = await fetch(`${DISCORD_API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store'
  });

  if (!res.ok) {
    throw new Error('Failed to fetch user info');
  }

  return res.json();
}

const userGuildsCache = new Map();

export async function getUserGuilds(accessToken) {
  if (userGuildsCache.has(accessToken)) {
    const cached = userGuildsCache.get(accessToken);
    if (Date.now() < cached.expiresAt) return cached.data;
  }
  
  const maxRetries = 3;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const res = await fetch(`${DISCORD_API}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store'
    });

    if (res.ok) {
      const data = await res.json();
      // Cache for 2 minutes to prevent rate limits during heavy dashboard usage
      userGuildsCache.set(accessToken, { data, expiresAt: Date.now() + 120000 });
      return data;
    }

    if (res.status === 401) {
      throw new Error('401_UNAUTHORIZED');
    }

    // Rate limited - wait and retry
    if (res.status === 429) {
      const retryAfter = parseFloat(res.headers.get('retry-after') || '1') * 1000;
      await new Promise(resolve => setTimeout(resolve, retryAfter));
      continue;
    }

    // Other errors - backoff and retry
    if (attempt < maxRetries - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
      continue;
    }

    throw new Error('Failed to fetch user guilds');
  }

  throw new Error('Failed to fetch user guilds');
}

let botGuildsCache = null;
let botGuildsInflight = null;

export async function getBotGuilds() {
  if (botGuildsCache && Date.now() < botGuildsCache.expiresAt) {
    return botGuildsCache.data;
  }

  if (botGuildsInflight) {
    return botGuildsInflight;
  }

  botGuildsInflight = (async () => {
    const token = (process.env.DISCORD_TOKEN || '').trim();
    const maxRetries = 3;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const res = await fetch(`${DISCORD_API}/users/@me/guilds`, {
        headers: { Authorization: `Bot ${token}` },
        cache: 'no-store'
      });

      if (res.ok) {
        const data = await res.json();
        // Cache for 2 minutes to prevent rate limits during heavy dashboard usage
        botGuildsCache = { data, expiresAt: Date.now() + 120000 };
        return data;
      }

      if (res.status === 429 && attempt < maxRetries - 1) {
        const retryAfterHeader = parseFloat(res.headers.get('retry-after') || '1');
        const waitMs = Math.min(Math.max(retryAfterHeader * 1000, 300), 5000);
        await new Promise(resolve => setTimeout(resolve, waitMs));
        continue;
      }

      const errorText = await res.text();
      console.error(`getBotGuilds failed: ${res.status} ${res.statusText}`, errorText);
      return botGuildsCache ? botGuildsCache.data : []; // Return stale cache if available instead of empty array
    }

    return botGuildsCache ? botGuildsCache.data : [];
  })();

  try {
    return await botGuildsInflight;
  } finally {
    botGuildsInflight = null;
  }
}

export async function createGuildChannel(guildId, options) {
  const token = (process.env.DISCORD_TOKEN || '').trim();
  const res = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, {
    method: 'POST',
    headers: { 
      Authorization: `Bot ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(options),
    cache: 'no-store'
  });
  
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to create channel: ${res.status} ${res.statusText} - ${errorText}`);
  }
  
  return res.json();
}

export async function deleteChannel(channelId) {
  const token = (process.env.DISCORD_TOKEN || '').trim();
  const res = await fetch(`${DISCORD_API}/channels/${channelId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bot ${token}` },
    cache: 'no-store'
  });
  
  if (!res.ok && res.status !== 404) {
    const errorText = await res.text();
    throw new Error(`Failed to delete channel: ${res.status} ${res.statusText} - ${errorText}`);
  }
  
  return true;
}


// Bitwise permission check for ADMINISTRATOR or MANAGE_GUILD
export function hasAdminPermission(permissions) {
  const perms = BigInt(permissions || 0);
  const ADMINISTRATOR = 8n;
  const MANAGE_GUILD = 32n;
  
  return (perms & ADMINISTRATOR) === ADMINISTRATOR || (perms & MANAGE_GUILD) === MANAGE_GUILD;
}

const userCache = new Map();
const guildMembersCache = new Map();
const guildChannelsCache = new Map();
const guildRolesCache = new Map();
const guildEmojisCache = new Map();
const guildStickersCache = new Map();
const guildInfoCache = new Map();
const guildBansCache = new Map();

// Cache süresi: 2 dakika (120000ms)
const CACHE_TTL = 120000;

export async function getGuildMembers(guildId) {
  if (guildMembersCache.has(guildId)) return guildMembersCache.get(guildId);
  
  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members?limit=1000`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    
    if (!res.ok) {
      console.error('getGuildMembers failed:', res.status, await res.text());
      return new Map();
    }
    
    const members = await res.json();
    const membersMap = new Map();
    
    for (const member of members) {
      if (member.user) {
        const simplified = {
          id: member.user.id,
          username: member.user.username,
          global_name: member.user.global_name,
          avatar: member.user.avatar ? `https://cdn.discordapp.com/avatars/${member.user.id}/${member.user.avatar}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
          roles: member.roles || []
        };
        membersMap.set(member.user.id, simplified);
        userCache.set(member.user.id, simplified); // Tekil cache'i de doldur
      }
    }
    
    guildMembersCache.set(guildId, membersMap);
    // Remove after 5 minutes
    setTimeout(() => guildMembersCache.delete(guildId), 300000);
    return membersMap;
  } catch (e) {
    console.error('getGuildMembers error:', e);
    return new Map();
  }
}

export async function getGuildMemberLive(guildId, userId) {
  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${userId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    
    if (res.status === 404) return null; // Kullanıcı sunucuda değil (banlı, kicklenmiş veya çıkmış)
    if (!res.ok) return null;
    
    return await res.json();
  } catch (e) {
    console.error('getGuildMemberLive error:', e);
    return null;
  }
}

export async function getDiscordUser(userId) {
  if (!userId || !/^\d{17,20}$/.test(String(userId).trim())) return null;
  const cleanId = String(userId).trim();
  if (userCache.has(cleanId)) return userCache.get(cleanId);
  
  try {
    const res = await fetch(`${DISCORD_API}/users/${cleanId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    
    if (!res.ok) return null;
    const data = await res.json();
    
    const defaultIdx = /^\d+$/.test(data.id) ? Number(BigInt(data.id) % 5n) : 0;
    const fullAvatarUrl = data.avatar 
      ? `https://cdn.discordapp.com/avatars/${data.id}/${data.avatar}.png` 
      : `https://cdn.discordapp.com/embed/avatars/${defaultIdx}.png`;

    const simplified = {
      id: data.id,
      username: data.username,
      global_name: data.global_name,
      avatar: fullAvatarUrl,
      avatarUrl: fullAvatarUrl,
      rawAvatar: data.avatar || null
    };
    
    userCache.set(cleanId, simplified);
    // Remove after 1 hour
    setTimeout(() => userCache.delete(cleanId), 3600000);
    return simplified;
  } catch (e) {
    return null;
  }
}

export async function getGuildRoles(guildId) {
  const cached = guildRolesCache.get(guildId);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    
    if (!res.ok) {
      console.error('getGuildRoles failed:', res.status);
      return cached ? cached.data : [];
    }
    
    const roles = await res.json();
    const sorted = roles.sort((a, b) => b.position - a.position);
    guildRolesCache.set(guildId, { data: sorted, expiresAt: Date.now() + CACHE_TTL });
    return sorted;
  } catch (e) {
    console.error('getGuildRoles error:', e);
    return cached ? cached.data : [];
  }
}

export async function getGuildChannels(guildId) {
  const cached = guildChannelsCache.get(guildId);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    
    if (!res.ok) {
      console.error('getGuildChannels failed:', res.status);
      return cached ? cached.data : [];
    }
    
    const channels = await res.json();
    const sorted = channels.sort((a, b) => a.position - b.position);
    guildChannelsCache.set(guildId, { data: sorted, expiresAt: Date.now() + CACHE_TTL });
    return sorted;
  } catch (e) {
    console.error('getGuildChannels error:', e);
    return cached ? cached.data : [];
  }
}

export async function getGuildEmojis(guildId) {
  const cached = guildEmojisCache.get(guildId);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/emojis`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    
    if (!res.ok) {
      console.error('getGuildEmojis failed:', res.status);
      return cached ? cached.data : [];
    }
    
    const emojis = await res.json();
    guildEmojisCache.set(guildId, { data: emojis, expiresAt: Date.now() + CACHE_TTL });
    return emojis;
  } catch (e) {
    console.error('getGuildEmojis error:', e);
    return cached ? cached.data : [];
  }
}

export async function addMessageReaction(channelId, messageId, emoji) {
  try {
    const encodedEmoji = encodeURIComponent(emoji);
    const res = await fetch(`${DISCORD_API}/channels/${channelId}/messages/${messageId}/reactions/${encodedEmoji}/@me`, {
      method: 'PUT',
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }
    });
    return res.ok;
  } catch (e) {
    console.error("Reaction error:", e);
    return false;
  }
}

export async function sendChannelMessage(channelId, payload) {
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channelId}/messages`, {
      method: 'POST',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    if (!res.ok) {
      const errorText = await res.text();
      console.error(`sendChannelMessage failed: ${res.status}`, errorText);
      return null;
    }
    
    return res.json();
  } catch (e) {
    console.error("sendChannelMessage error:", e);
    return null;
  }
}

export async function getChannelMessage(channelId, messageId) {
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channelId}/messages/${messageId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    
    if (!res.ok) return null;
    return res.json();
  } catch (e) {
    console.error("getChannelMessage error:", e);
    return null;
  }
}

export async function editChannelMessage(channelId, messageId, payload) {
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channelId}/messages/${messageId}`, {
      method: 'PATCH',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    if (!res.ok) return null;
    return res.json();
  } catch (e) {
    console.error("editChannelMessage error:", e);
    return null;
  }
}

// === CHANNEL MANAGEMENT ===

export async function updateChannelPermissions(channelId, overwriteId, allow, deny, type = 0) {
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channelId}/permissions/${overwriteId}`, {
      method: 'PUT',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ allow: String(allow), deny: String(deny), type })
    });
    return res.ok;
  } catch (e) {
    console.error("updateChannelPermissions error:", e);
    return false;
  }
}

export async function setChannelSlowmode(channelId, rateLimitPerUser) {
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channelId}`, {
      method: 'PATCH',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ rate_limit_per_user: rateLimitPerUser })
    });
    if (!res.ok) return null;
    return res.json();
  } catch (e) {
    console.error("setChannelSlowmode error:", e);
    return null;
  }
}

export async function getChannelDetails(channelId) {
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channelId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    if (!res.ok) return null;
    return res.json();
  } catch (e) {
    console.error("getChannelDetails error:", e);
    return null;
  }
}

// === BAN MANAGEMENT ===

export async function getGuildBans(guildId) {
  const cached = guildBansCache.get(guildId);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/bans?limit=1000`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    if (!res.ok) {
      console.error('getGuildBans failed:', res.status);
      return cached ? cached.data : [];
    }
    const data = await res.json();
    guildBansCache.set(guildId, { data, expiresAt: Date.now() + CACHE_TTL });
    return data;
  } catch (e) {
    console.error('getGuildBans error:', e);
    return cached ? cached.data : [];
  }
}

export async function removeGuildBan(guildId, userId) {
  try {
    const cleanUserId = String(userId || '').trim();
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/bans/${cleanUserId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }
    });
    if (res.ok || res.status === 204) return { success: true };
    const errText = await res.text();
    console.error(`removeGuildBan failed (${res.status}):`, errText);
    return { success: false, error: `Ban kaldırılamadı (${res.status})` };
  } catch (e) {
    console.error('removeGuildBan error:', e);
    return { success: false, error: e.message };
  }
}

export async function createGuildBan(guildId, userId, reason = 'Dashboard ile yasaklandı') {
  try {
    const cleanUserId = String(userId || '').trim();
    if (!cleanUserId || !/^\d{17,20}$/.test(cleanUserId)) {
      return { success: false, error: 'Geçersiz Kullanıcı ID (17-20 haneli sayı olmalı)' };
    }

    const cleanReason = String(reason || 'Dashboard ile yasaklandı')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 500);

    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/bans/${cleanUserId}`, {
      method: 'PUT',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json',
        'X-Audit-Log-Reason': encodeURIComponent(cleanReason)
      },
      body: JSON.stringify({ delete_message_seconds: 0 })
    });

    if (res.ok || res.status === 204) {
      return { success: true };
    }

    const errText = await res.text();
    console.error(`createGuildBan failed (${res.status}):`, errText);

    let discordMsg = '';
    try {
      const jsonErr = JSON.parse(errText);
      if (jsonErr.message) discordMsg = jsonErr.message;
    } catch(e) {}

    if (res.status === 403) {
      return { 
        success: false, 
        error: `Bot bu kullanıcıyı yasaklayamadı (403): ${discordMsg || 'Yönetici yetkisi olsa bile Discord Rol Hiyerarşisi kuralı nedeniyle botun en yüksek rolü, banlanacak kullanıcının rolünden ÜSTTE olmalıdır. Ayrıca sunucu sahibi banlanamaz.'}` 
      };
    }
    if (res.status === 404) {
      return { success: false, error: 'Kullanıcı bulunamadı.' };
    }
    return { success: false, error: `Yasaklama başarısız: ${discordMsg || `Discord API hatası (${res.status})`}` };
  } catch (e) {
    console.error('createGuildBan error:', e);
    return { success: false, error: e.message || 'Sunucu hatası oluştu' };
  }
}

// === EMOJI MANAGEMENT ===

export async function deleteGuildEmoji(guildId, emojiId) {
  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/emojis/${emojiId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }
    });
    return res.ok || res.status === 204;
  } catch (e) {
    console.error('deleteGuildEmoji error:', e);
    return false;
  }
}

export async function updateGuildEmoji(guildId, emojiId, name) {
  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/emojis/${emojiId}`, {
      method: 'PATCH',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name })
    });
    if (!res.ok) {
      const err = await res.text();
      console.error('updateGuildEmoji failed:', res.status, err);
      return null;
    }
    return res.json();
  } catch (e) {
    console.error('updateGuildEmoji error:', e);
    return null;
  }
}

export async function createGuildEmoji(guildId, name, imageDataUri) {
  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/emojis`, {
      method: 'POST',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name, image: imageDataUri })
    });
    if (!res.ok) {
      const err = await res.text();
      console.error('createGuildEmoji failed:', res.status, err);
      return null;
    }
    return res.json();
  } catch (e) {
    console.error('createGuildEmoji error:', e);
    return null;
  }
}

export async function getGuildStickers(guildId) {
  const cached = guildStickersCache.get(guildId);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/stickers`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    if (!res.ok) return cached ? cached.data : [];
    const data = await res.json();
    guildStickersCache.set(guildId, { data, expiresAt: Date.now() + CACHE_TTL });
    return data;
  } catch (e) {
    console.error('getGuildStickers error:', e);
    return cached ? cached.data : [];
  }
}

export async function deleteGuildSticker(guildId, stickerId) {
  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/stickers/${stickerId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }
    });
    return res.ok || res.status === 204;
  } catch (e) {
    console.error('deleteGuildSticker error:', e);
    return false;
  }
}

export async function createGuildSticker(guildId, formData) {
  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/stickers`, {
      method: 'POST',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`
      },
      body: formData
    });
    if (!res.ok) {
      const err = await res.text();
      console.error('createGuildSticker failed:', res.status, err);
      return null;
    }
    return res.json();
  } catch (e) {
    console.error('createGuildSticker error:', e);
    return null;
  }
}

// === GUILD INFO ===

export async function getGuildInfo(guildId) {
  const cached = guildInfoCache.get(guildId);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}?with_counts=true`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store'
    });
    if (!res.ok) return cached ? cached.data : null;
    const data = await res.json();
    guildInfoCache.set(guildId, { data, expiresAt: Date.now() + CACHE_TTL });
    return data;
  } catch (e) {
    console.error('getGuildInfo error:', e);
    return cached ? cached.data : null;
  }
}

// Cache invalidation - Emoji/Sticker/Ban CRUD işlemlerinden sonra cache'i temizle
export function invalidateGuildCache(guildId, type) {
  switch(type) {
    case 'channels': guildChannelsCache.delete(guildId); break;
    case 'roles': guildRolesCache.delete(guildId); break;
    case 'emojis': guildEmojisCache.delete(guildId); break;
    case 'stickers': guildStickersCache.delete(guildId); break;
    case 'bans': guildBansCache.delete(guildId); break;
    case 'info': guildInfoCache.delete(guildId); break;
    case 'all':
      guildChannelsCache.delete(guildId);
      guildRolesCache.delete(guildId);
      guildEmojisCache.delete(guildId);
      guildStickersCache.delete(guildId);
      guildBansCache.delete(guildId);
      guildInfoCache.delete(guildId);
      break;
  }
}

