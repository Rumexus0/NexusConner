import { getDatabase } from '../database';
import { buildSecureUpdateSet } from '../security/dbSecurity';

export function getGuildSettings(guildId) {
  const db = getDatabase();
  
  // Ensure the settings exist
  let settings = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId);
  
  if (!settings) {
    db.prepare('INSERT INTO guild_settings (guild_id) VALUES (?)').run(guildId);
    settings = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId);
  }
  
  return settings;
}

export function updateGuildSettings(guildId, data, userId, ipAddress = '0.0.0.0') {
  const db = getDatabase();
  
  const allowedFields = [
    'prefix_enabled', 'prefix_value', 'language', 'embed_color', 
    'welcome_message', 'goodbye_message', 'footer_text',
    'moderation_config', 'ticket_config', 'level_config',
    'ai_system_enabled'
  ];

  const { setClause, values, hasValidFields } = buildSecureUpdateSet(
    data, 
    allowedFields,
    ipAddress
  );

  if (!hasValidFields) return false;

  // Ek kolonları manuel ekle
  const finalSetClause = `${setClause}, updated_by = ?, updated_at = ?`;
  values.push(userId);
  values.push(Date.now());
  values.push(guildId); // WHERE guild_id = ?

  const query = `UPDATE guild_settings SET ${finalSetClause} WHERE guild_id = ?`;
  db.prepare(query).run(...values);
  
  // Sinyal gönder ki bot cache'i temizlesin
  db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
  
  return true;
}
