import { getDatabase } from '../database';

export function logDashboardAction(guildId, userId, action, details = null, ipAddress = null) {
  const db = getDatabase();
  
  db.prepare(`
    INSERT INTO dashboard_logs (guild_id, user_id, action, details, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    guildId,
    userId,
    action,
    details ? JSON.stringify(details) : null,
    ipAddress,
    Date.now()
  );
}

export function getDashboardLogs(guildId, limit = 50, offset = 0) {
  const db = getDatabase();
  
  const logs = db.prepare(`
    SELECT * FROM dashboard_logs 
    WHERE guild_id = ? 
    ORDER BY created_at DESC 
    LIMIT ? OFFSET ?
  `).all(guildId, limit, offset);
  
  const totalCount = db.prepare('SELECT COUNT(*) as count FROM dashboard_logs WHERE guild_id = ?').get(guildId).count;
  
  return {
    logs: logs.map(log => ({
      ...log,
      details: log.details ? JSON.parse(log.details) : null
    })),
    totalCount,
    hasMore: offset + limit < totalCount
  };
}
