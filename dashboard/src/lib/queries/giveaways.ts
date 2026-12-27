import { getGiveawaysDatabase } from '../database';
import { buildSecureUpdateSet } from '../security/dbSecurity';

export function getGiveawayStats(guildId) {
  const db = getGiveawaysDatabase();

  const total = db.prepare('SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ?').get(guildId)?.c || 0;
  const active = db.prepare('SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND ended = 0 AND cancelled = 0').get(guildId)?.c || 0;
  const ended = db.prepare('SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND ended = 1 AND cancelled = 0').get(guildId)?.c || 0;
  const cancelled = db.prepare('SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND cancelled = 1').get(guildId)?.c || 0;
  const totalEntries = db.prepare(`
    SELECT COUNT(*) as c FROM giveaway_entries ge 
    JOIN giveaways g ON ge.giveaway_id = g.id 
    WHERE g.guild_id = ?
  `).get(guildId)?.c || 0;

  return { total, active, ended, cancelled, totalEntries };
}

export function getActiveGiveaways(guildId) {
  const db = getGiveawaysDatabase();

  const giveaways = db.prepare(`
    SELECT * FROM giveaways 
    WHERE guild_id = ? AND ended = 0 AND cancelled = 0 
    ORDER BY end_time ASC
  `).all(guildId);

  return giveaways.map(gw => ({
    ...gw,
    entry_count: getEntryCount(gw.id),
  }));
}

export function getEndedGiveaways(guildId, page = 1, limit = 10) {
  const db = getGiveawaysDatabase();
  const offset = (page - 1) * limit;

  const giveaways = db.prepare(`
    SELECT * FROM giveaways 
    WHERE guild_id = ? AND ended = 1 
    ORDER BY end_time DESC 
    LIMIT ? OFFSET ?
  `).all(guildId, limit, offset);

  const totalCount = db.prepare(
    'SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND ended = 1'
  ).get(guildId)?.c || 0;

  return {
    giveaways: giveaways.map(gw => ({
      ...gw,
      entry_count: getEntryCount(gw.id),
      winners: gw.winners ? JSON.parse(gw.winners) : [],
    })),
    totalCount,
    totalPages: Math.ceil(totalCount / limit),
    page,
  };
}

export function getGiveaway(giveawayId) {
  const db = getGiveawaysDatabase();
  const gw = db.prepare('SELECT * FROM giveaways WHERE id = ?').get(giveawayId);
  if (!gw) return null;
  return {
    ...gw,
    entry_count: getEntryCount(gw.id),
    winners: gw.winners ? JSON.parse(gw.winners) : [],
  };
}

export function getGiveawayEntries(giveawayId) {
  const db = getGiveawaysDatabase();
  return db.prepare(`
    SELECT * FROM giveaway_entries 
    WHERE giveaway_id = ? 
    ORDER BY entered_at DESC
  `).all(giveawayId);
}

export function getEntryCount(giveawayId) {
  const db = getGiveawaysDatabase();
  return db.prepare('SELECT COUNT(*) as c FROM giveaway_entries WHERE giveaway_id = ?').get(giveawayId)?.c || 0;
}

export function cancelGiveaway(giveawayId) {
  const db = getGiveawaysDatabase();
  return db.prepare('UPDATE giveaways SET cancelled = 1, ended = 1 WHERE id = ? AND ended = 0').run(giveawayId);
}

export function deleteGiveaway(giveawayId) {
  const db = getGiveawaysDatabase();
  // Delete entries first, then the giveaway
  db.prepare('DELETE FROM giveaway_entries WHERE giveaway_id = ?').run(giveawayId);
  return db.prepare('DELETE FROM giveaways WHERE id = ?').run(giveawayId);
}

export function createGiveaway(guildId, channelId, hostId, prize, endTime, options : any = {}) {
  const db = getGiveawaysDatabase();
  const stmt = db.prepare(`
    INSERT INTO giveaways 
    (guild_id, channel_id, host_id, prize, description, winner_count, start_time, end_time,
     required_role_id, required_server_age_days, required_account_age_days,
     bonus_role_id, bonus_entries, bypass_role_id, winners_role_id, winners_dm_message,
     create_message, color, end_color, image_url, thumbnail_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    guildId, channelId, hostId, prize,
    options.description || null,
    options.winnerCount || 1,
    Date.now(), endTime,
    options.requiredRoleId || null,
    0, // server_age_days
    0, // account_age_days
    options.bonusRoleId || null,
    options.bonusEntries || 1,
    options.bypassRoleId || null,
    options.winnersRoleId || null,
    options.winnersDmMessage || null,
    options.createMessage || null,
    options.color || '#2B2D31',
    options.endColor || '#2B2D31',
    options.imageUrl || null,
    options.thumbnailUrl || null
  );

  return result.lastInsertRowid;
}

export function setGiveawayMessageId(giveawayId, messageId) {
  const db = getGiveawaysDatabase();
  return db.prepare('UPDATE giveaways SET message_id = ? WHERE id = ?').run(messageId, giveawayId);
}

// İzin verilen giveaway kolonları whitelist'i
const ALLOWED_GIVEAWAY_COLUMNS = [
  'channel_id', 'prize', 'description', 'winner_count', 'end_time',
  'required_role_id', 'required_server_age_days', 'required_account_age_days',
  'bonus_role_id', 'bonus_entries', 'bypass_role_id', 'winners_role_id',
  'winners_dm_message', 'create_message', 'color', 'end_color',
  'image_url', 'thumbnail_url', 'cancelled', 'ended', 'winners', 'message_id'
];

export function updateGiveaway(giveawayId, updates, ipAddress = '0.0.0.0') {
  const db = getGiveawaysDatabase();

  const { setClause, values, hasValidFields } = buildSecureUpdateSet(
    updates,
    ALLOWED_GIVEAWAY_COLUMNS,
    ipAddress
  );

  if (!hasValidFields) return null;

  values.push(giveawayId);
  return db.prepare(`UPDATE giveaways SET ${setClause} WHERE id = ?`).run(...values);
}

export function removeEntry(giveawayId, userId) {
  const db = getGiveawaysDatabase();
  return db.prepare('DELETE FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?').run(giveawayId, userId).changes > 0;
}

export function endGiveaway(giveawayId, winners) {
  const db = getGiveawaysDatabase();
  return db.prepare('UPDATE giveaways SET ended = 1, winners = ? WHERE id = ?').run(JSON.stringify(winners), giveawayId);
}

export function selectWinners(giveawayId, count) {
  const db = getGiveawaysDatabase();
  const entries = db.prepare('SELECT user_id, entries FROM giveaway_entries WHERE giveaway_id = ?').all(giveawayId);
  if (entries.length === 0) return [];

  const pool = [];
  for (const entry of entries) {
    for (let i = 0; i < entry.entries; i++) pool.push(entry.user_id);
  }

  const winners = [];
  const maxWinners = Math.min(count, [...new Set(pool)].length);
  const shuffled = pool.sort(() => Math.random() - 0.5);
  const selected = new Set();

  for (const userId of shuffled) {
    if (selected.size >= maxWinners) break;
    if (!selected.has(userId)) { selected.add(userId); winners.push(userId); }
  }
  return winners;
}

export function updateWinners(giveawayId, winners) {
  const db = getGiveawaysDatabase();
  return db.prepare('UPDATE giveaways SET winners = ? WHERE id = ?').run(JSON.stringify(winners), giveawayId);
}
