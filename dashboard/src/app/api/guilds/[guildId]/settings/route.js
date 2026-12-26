import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildSettings, updateGuildSettings } from '@/lib/queries/guildSettings';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const settings = getGuildSettings(guildId);
    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Settings fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const body = await request.json();
    
    updateGuildSettings(guildId, body, access.user.id);
    
    // Log the action
    logDashboardAction(guildId, access.user.id, 'settings_update', {
      fields: Object.keys(body)
    });
    
    const updatedSettings = getGuildSettings(guildId);
    return NextResponse.json({ settings: updatedSettings, success: true });
  } catch (error) {
    console.error('Settings update error:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
