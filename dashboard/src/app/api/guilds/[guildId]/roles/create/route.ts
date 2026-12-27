import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { logDashboardAction } from '@/lib/queries/logs';

const DISCORD_API = 'https://discord.com/api/v10';

// Create a new role
export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const body = await request.json();
    const { name, color } = body;
    
    if (!name || name.trim().length === 0) {
      return NextResponse.json({ error: 'Rol adı gereklidir' }, { status: 400 });
    }
    
    if (name.length > 100) {
      return NextResponse.json({ error: 'Rol adı 100 karakterden uzun olamaz' }, { status: 400 });
    }
    
    // Convert hex color to integer
    let colorInt = 0;
    if (color) {
      const hex = color.replace('#', '');
      colorInt = parseInt(hex, 16);
      if (isNaN(colorInt)) colorInt = 0;
    }
    
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, {
      method: 'POST',
      headers: { 
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: name.trim(),
        color: colorInt,
        mentionable: false,
        hoist: false
      })
    });
    
    if (!res.ok) {
      const errorText = await res.text();
      console.error('Create role failed:', res.status, errorText);
      return NextResponse.json({ error: 'Rol oluşturulurken hata oluştu' }, { status: res.status });
    }
    
    const newRole = await res.json();
    
    logDashboardAction(guildId, access.user.id, 'role_create', { name, color });
    return NextResponse.json({ success: true, role: newRole });
  } catch (error) {
    console.error('Role create error:', error);
    return NextResponse.json({ error: 'Failed to create role' }, { status: 500 });
  }
}
