import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase, getTicketsDatabase } from '@/lib/database';
import { getDiscordUser, getGuildChannels } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    const ticketsDb = getTicketsDatabase();
    
    // Ticket setup/config (from bot.db guild_settings)
    let ticketConfig = {};
    try {
      const settings = db.prepare('SELECT ticket_config FROM guild_settings WHERE guild_id = ?').get(guildId);
      if (settings?.ticket_config) {
        ticketConfig = JSON.parse(settings.ticket_config);
      }
    } catch (e) {}
    
    // Discord kanallarını çek ve Map'e al
    const channels = await getGuildChannels(guildId);
    let channelsMap = new Map();
    channels.forEach(c => channelsMap.set(c.id, c.name));

    // Ticket setup from tickets.db (ticket_panels)
    let ticketPanels = [];
    try {
      const rawPanels = ticketsDb.prepare('SELECT * FROM ticket_panels WHERE guild_id = ? ORDER BY created_at DESC').all(guildId);
      for (const p of rawPanels) {
        if (channelsMap.has(p.channel_id)) {
          ticketPanels.push(p);
        } else {
          // Panel kanalı Discord'dan silinmişse stale kaydı temizle
          try {
            ticketsDb.prepare('DELETE FROM ticket_panels WHERE id = ?').run(p.id);
          } catch(e) {}
        }
      }
    } catch (e) {}
    
    // Active tickets from tickets.db
    let tickets = [];
    try {
      tickets = ticketsDb.prepare(`
        SELECT * FROM tickets WHERE guild_id = ? ORDER BY created_at DESC LIMIT 50
      `).all(guildId);
      
      // Enrich ticket data with user info and channel name, sync deleted channels
      for (let i = 0; i < tickets.length; i++) {
        const t = tickets[i];

        // Eğer ticket DB'de 'open' ama Discord'da kanalı yoksa, status'ü 'closed' yap
        if (t.status === 'open' && !channelsMap.has(t.channel_id)) {
          t.status = 'closed';
          t.close_reason = 'Kanal Discord üzerinden silindi';
          try {
            ticketsDb.prepare("UPDATE tickets SET status = 'closed', close_reason = 'Kanal silindi' WHERE id = ?").run(t.id);
          } catch(e) {}
        }

        const user = await getDiscordUser(t.user_id);
        if (user) {
          t.user_name = user.username;
          t.user_avatar = user.avatar;
        }
        if (channelsMap.has(t.channel_id)) {
          t.channel_name = channelsMap.get(t.channel_id);
        }
      }
    } catch (e) {}
    
    return NextResponse.json({
      config: ticketConfig,
      panels: ticketPanels,
      tickets
    });
  } catch (error) {
    console.error('Tickets fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch tickets data' }, { status: 500 });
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
    const db = getDatabase();
    
    if (body.config) {
      db.prepare(`
        INSERT INTO guild_settings (guild_id, ticket_config, updated_by, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(guild_id) DO UPDATE SET
          ticket_config = excluded.ticket_config,
          updated_by = excluded.updated_by,
          updated_at = excluded.updated_at
      `).run(guildId, JSON.stringify(body.config), access.user.id, Date.now());
    }
    
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    
    logDashboardAction(guildId, access.user.id, 'tickets_update', {
      fields: Object.keys(body)
    });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Tickets update error:', error);
    return NextResponse.json({ error: 'Failed to update tickets' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const { searchParams } = new URL(request.url);
    const panelId = searchParams.get('panelId');

    if (!panelId) return NextResponse.json({ error: 'Panel ID gerekli' }, { status: 400 });

    const ticketsDb = getTicketsDatabase();
    ticketsDb.prepare('DELETE FROM ticket_panels WHERE id = ? AND guild_id = ?').run(panelId, guildId);

    logDashboardAction(guildId, access.user.id, 'ticket_panel_delete', { panelId });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Ticket panel delete error:', error);
    return NextResponse.json({ error: 'Failed to delete panel' }, { status: 500 });
  }
}
