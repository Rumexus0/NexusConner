import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildRoles, getGuildMembers } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    let menus = [];
    
    try {
      menus = db.prepare('SELECT * FROM rol_menu WHERE guild_id = ?').all(guildId);
    } catch (e) {
      // Table might not exist
    }
    
    const serverRoles = await getGuildRoles(guildId);
    const membersMap = await getGuildMembers(guildId);
    const members = Array.from(membersMap.values());
    
    return NextResponse.json({ menus, serverRoles, members });
  } catch (error) {
    console.error('Roles fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch roles' }, { status: 500 });
  }
}
