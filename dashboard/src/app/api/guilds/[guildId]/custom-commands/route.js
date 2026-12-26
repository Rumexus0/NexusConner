import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/database';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildRoles } from '@/lib/discord';

export async function GET(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const db = getDatabase();
    
    // Get all custom commands for this guild
    let commands = [];
    try {
      commands = db.prepare('SELECT * FROM custom_commands WHERE guild_id = ?').all(guildId);
    } catch (e) {
      console.error('Error fetching custom commands:', e);
    }

    // Get roles for dropdowns
    const roles = await getGuildRoles(guildId);

    return NextResponse.json({
      commands,
      roles: roles.map(r => ({ id: r.id, name: r.name }))
    });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const body = await request.json();
    const db = getDatabase();

    if (!body.commandName || !body.roleId) {
      return NextResponse.json({ error: 'Komut adı ve verilecek rol gereklidir' }, { status: 400 });
    }

    // Remove prefix if user added it
    const cleanCommandName = body.commandName.toLowerCase().replace(/^[!.\/\\+]/, '');

    // Check if command already exists
    const existing = db.prepare('SELECT * FROM custom_commands WHERE guild_id = ? AND command_name = ?').get(guildId, cleanCommandName);
    if (existing) {
      return NextResponse.json({ error: 'Bu isimde bir komut zaten var' }, { status: 400 });
    }

    const roles = await getGuildRoles(guildId);
    const role = roles.find(r => r.id === body.roleId);
    const roleName = role ? role.name : 'Bilinmeyen Rol';

    db.prepare(`
      INSERT INTO custom_commands (guild_id, command_name, role_id, role_name)
      VALUES (?, ?, ?, ?)
    `).run(guildId, cleanCommandName, body.roleId, roleName);

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { guildId } = await params;
    const access = await checkGuildAccess(guildId, request);
    if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

    const url = new URL(request.url);
    const commandName = url.searchParams.get('commandName');

    if (!commandName) {
      return NextResponse.json({ error: 'Komut adı gereklidir' }, { status: 400 });
    }

    const db = getDatabase();

    db.prepare('DELETE FROM custom_commands WHERE guild_id = ? AND command_name = ?').run(guildId, commandName);
    db.prepare('DELETE FROM command_permissions WHERE guild_id = ? AND command_name = ?').run(guildId, commandName);

    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
