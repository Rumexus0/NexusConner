import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    
    // Ensure table exists
    try {
      db.prepare(`CREATE TABLE IF NOT EXISTS nsfw_settings (
        guild_id TEXT NOT NULL,
        command_name TEXT NOT NULL,
        enabled INTEGER DEFAULT 1,
        allowed_channels TEXT DEFAULT '[]',
        exempt_channels TEXT DEFAULT '[]',
        PRIMARY KEY (guild_id, command_name)
      )`).run();
    } catch (e) {}

    let settings = [];
    try {
      settings = db.prepare('SELECT * FROM nsfw_settings WHERE guild_id = ?').all(guildId);
    } catch (e) {}

    // Default commands
    const commands = ['ass', 'boobs', 'feet'];
    const result = commands.map(cmd => {
      const found = settings.find(s => s.command_name === cmd);
      return {
        command_name: cmd,
        enabled: found ? found.enabled : 1,
        allowed_channels: found ? JSON.parse(found.allowed_channels || '[]') : [],
        exempt_channels: found ? JSON.parse(found.exempt_channels || '[]') : []
      };
    });

    const channels = await getGuildChannels(guildId);
    const textChannels = channels.filter(c => c.type === 0 || c.type === 5).map(c => ({ id: c.id, name: c.name }));

    let prefix = '.';
    try {
      const prefixData = db.prepare('SELECT prefix_value FROM guild_settings WHERE guild_id = ?').get(guildId);
      if (prefixData && prefixData.prefix_value) prefix = prefixData.prefix_value;
    } catch (e) {}

    return NextResponse.json({ settings: result, channels: textChannels, prefix });
  } catch (error) {
    console.error('NSFW settings fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { settings } = body;
    const db = getDatabase();

    // Ensure table exists
    try {
      db.prepare(`CREATE TABLE IF NOT EXISTS nsfw_settings (
        guild_id TEXT NOT NULL,
        command_name TEXT NOT NULL,
        enabled INTEGER DEFAULT 1,
        allowed_channels TEXT DEFAULT '[]',
        exempt_channels TEXT DEFAULT '[]',
        PRIMARY KEY (guild_id, command_name)
      )`).run();
    } catch (e) {}

    const stmt = db.prepare(`
      INSERT OR REPLACE INTO nsfw_settings (guild_id, command_name, enabled, allowed_channels, exempt_channels)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const s of settings) {
      stmt.run(guildId, s.command_name, s.enabled ? 1 : 0, JSON.stringify(s.allowed_channels || []), JSON.stringify(s.exempt_channels || []));
    }

    // Send cache signal
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());

    logDashboardAction(guildId, access.user.id, 'nsfw_settings_update', { commands: settings.map(s => s.command_name) });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('NSFW settings update error:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}
