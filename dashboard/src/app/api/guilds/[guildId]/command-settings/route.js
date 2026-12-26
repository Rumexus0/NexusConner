import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildChannels, getGuildRoles } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    
    // Fetch all commands dynamically from bot directory
    const availableCommands = [];
    const commandsPath = path.join(process.cwd(), '../src/commands');
    
    // Read both slash and message commands
    ['slash', 'message'].forEach(type => {
      const typePath = path.join(commandsPath, type);
      if (fs.existsSync(typePath)) {
        const categories = fs.readdirSync(typePath);
        for (const category of categories) {
          const categoryPath = path.join(typePath, category);
          if (fs.statSync(categoryPath).isDirectory()) {
            const commandFiles = fs.readdirSync(categoryPath).filter(file => file.endsWith('.js'));
            for (const file of commandFiles) {
              const cmdName = file.replace('.js', '');
              // Avoid duplicates if same command exists in both slash and message
              if (!availableCommands.find(c => c.id === cmdName)) {
                availableCommands.push({
                  id: cmdName,
                  name: cmdName,
                  category: category
                });
              }
            }
          }
        }
      }
    });
    
    // Fetch channels and roles for dropdowns
    const channels = await getGuildChannels(guildId);
    const roles = await getGuildRoles(guildId);
    const textChannels = channels.filter(c => c.type === 0);

    // Fetch guild_settings for global banned channels
    let guildSettings = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId);
    if (!guildSettings) {
      db.prepare('INSERT OR IGNORE INTO guild_settings (guild_id) VALUES (?)').run(guildId);
      guildSettings = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId);
    }

    // Fetch individual command settings
    const commandSettings = db.prepare('SELECT * FROM command_settings WHERE guild_id = ?').all(guildId);
    
    // Format command settings
    const formattedCommandSettings = commandSettings.map(row => ({
      commandName: row.command_name,
      enabled: !!row.enabled,
      allowedRoles: JSON.parse(row.allowed_roles || '[]'),
      deniedRoles: JSON.parse(row.denied_roles || '[]'),
      allowedChannels: JSON.parse(row.allowed_channels || '[]'),
      deniedChannels: JSON.parse(row.denied_channels || '[]'),
    }));

    return NextResponse.json({
      bannedChannels: {
        enabled: !!guildSettings.banned_channels_enabled,
        channelIds: JSON.parse(guildSettings.banned_channel_ids || '[]'),
        exemptRoles: JSON.parse(guildSettings.banned_channel_exempt_roles || '[]'),
      },
      commandSettings: formattedCommandSettings,
      availableCommands,
      channels: textChannels,
      roles: roles
    });
  } catch (error) {
    console.error('Command settings fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch command settings' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const db = getDatabase();

    db.prepare('BEGIN').run();

    try {
      // 1. Update Global Banned Channels
      if (body.bannedChannels) {
        db.prepare(`
          UPDATE guild_settings 
          SET 
            banned_channels_enabled = ?,
            banned_channel_ids = ?,
            banned_channel_exempt_roles = ?,
            updated_at = ?
          WHERE guild_id = ?
        `).run(
          body.bannedChannels.enabled ? 1 : 0,
          JSON.stringify(body.bannedChannels.channelIds || []),
          JSON.stringify(body.bannedChannels.exemptRoles || []),
          Date.now(),
          guildId
        );
      }

      // 2. Update Individual Command Settings
      if (body.commandSettings && Array.isArray(body.commandSettings)) {
        const checkStmt = db.prepare('SELECT id FROM command_settings WHERE guild_id = ? AND command_name = ?');
        const updateStmt = db.prepare(`
          UPDATE command_settings SET 
            enabled = ?, allowed_roles = ?, denied_roles = ?, 
            allowed_channels = ?, denied_channels = ?, updated_by = ?, updated_at = ?
          WHERE guild_id = ? AND command_name = ?
        `);
        const insertStmt = db.prepare(`
          INSERT INTO command_settings (
            guild_id, command_name, enabled, allowed_roles, denied_roles, 
            allowed_channels, denied_channels, updated_by, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const cmd of body.commandSettings) {
          const exists = checkStmt.get(guildId, cmd.commandName);
          
          if (exists) {
            updateStmt.run(
              cmd.enabled ? 1 : 0,
              JSON.stringify(cmd.allowedRoles || []),
              JSON.stringify(cmd.deniedRoles || []),
              JSON.stringify(cmd.allowedChannels || []),
              JSON.stringify(cmd.deniedChannels || []),
              access.user.id,
              Date.now(),
              guildId,
              cmd.commandName
            );
          } else {
            insertStmt.run(
              guildId,
              cmd.commandName,
              cmd.enabled ? 1 : 0,
              JSON.stringify(cmd.allowedRoles || []),
              JSON.stringify(cmd.deniedRoles || []),
              JSON.stringify(cmd.allowedChannels || []),
              JSON.stringify(cmd.deniedChannels || []),
              access.user.id,
              Date.now()
            );
          }
        }
      }

      db.prepare('COMMIT').run();
    } catch (e) {
      db.prepare('ROLLBACK').run();
      throw e;
    }

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    logDashboardAction(guildId, access.user.id, 'command_settings_update', {});

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Command settings update error:', error);
    return NextResponse.json({ error: 'Failed to update command settings' }, { status: 500 });
  }
}
