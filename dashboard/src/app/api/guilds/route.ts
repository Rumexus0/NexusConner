import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getUserGuilds, getBotGuilds, hasAdminPermission } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = await getSession();
  
  if (!session.user || !session.tokens) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  try {
    // 1. Get user's guilds
    const userGuilds = await getUserGuilds(session.tokens.access_token);
    
    // 2. Filter for admin/manage_guild permissions
    const adminGuilds = userGuilds.filter(g => hasAdminPermission(g.permissions));
    
    // 3. Get bot's guilds to check where the bot is present
    // Note: In production with sharding, this might need to call a central API or read from DB
    // For now, we'll try to fetch from Discord API or fallback to assuming bot is everywhere
    let botGuildIds = new Set();
    
    try {
      // Check bot presence from Discord API using getBotGuilds
      const botGuilds = await getBotGuilds();
      botGuildIds = new Set(botGuilds.map(g => g.id));
    } catch (e) {
      console.error('Failed to fetch bot guilds from Discord API:', e);
    }
    
    // 4. Map user guilds with bot presence
    const mappedGuilds = adminGuilds.map(guild => ({
      ...guild,
      botPresent: botGuildIds.has(guild.id),
      iconUrl: guild.icon 
        ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png` 
        : null
    }));
    
    return NextResponse.json({ guilds: mappedGuilds });
  } catch (error) {
    console.error('Failed to fetch guilds:', error.message);
    if (error.message === '401_UNAUTHORIZED') {
      session.destroy();
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Failed to fetch guilds' }, { status: 500 });
  }
}
