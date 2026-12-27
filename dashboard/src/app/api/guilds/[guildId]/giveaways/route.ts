import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { logDashboardAction } from '@/lib/queries/logs';
import { getGiveawayStats, getActiveGiveaways, getEndedGiveaways, deleteGiveaway, createGiveaway, setGiveawayMessageId } from '@/lib/queries/giveaways';
import { getGuildChannels, getGuildRoles, sendChannelMessage } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '10'), 50);
    
    const stats = getGiveawayStats(guildId);
    const active = getActiveGiveaways(guildId);
    const endedData = getEndedGiveaways(guildId, page, limit);
    
    const [channels, roles] = await Promise.all([
      getGuildChannels(guildId),
      getGuildRoles(guildId)
    ]);
    
    return NextResponse.json({
      stats,
      active,
      ended: endedData.giveaways,
      totalCount: endedData.totalCount,
      totalPages: endedData.totalPages,
      page: endedData.page,
      channels,
      roles,
    });
  } catch (error) {
    console.error('Giveaways fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch giveaways' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const { searchParams } = new URL(request.url);
    const giveawayId = searchParams.get('giveawayId');
    
    if (!giveawayId) {
      return NextResponse.json({ error: 'Giveaway ID is required' }, { status: 400 });
    }
    
    deleteGiveaway(giveawayId);
    
    logDashboardAction(guildId, access.user.id, 'giveaway_delete', {
      giveawayId,
    });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Giveaway delete error:', error);
    return NextResponse.json({ error: 'Failed to delete giveaway' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const body = await request.json();
    const { 
      prize, 
      winnerCount, 
      durationMs, 
      channelId,
      ...options
    } = body;
    
    if (!prize || !winnerCount || !durationMs || !channelId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    
    const endTime = Date.now() + durationMs;
    const hostId = access.user.id;
    
    // DB'ye ekle
    const giveawayId = createGiveaway(guildId, channelId, hostId, prize, endTime, {
      winnerCount,
      ...options
    });
    
    // Discord'a mesaj at
    const endDate = new Date(endTime);
    const now = new Date();
    let footerText = 'Bitiyor';
    const isToday = endDate.toDateString() === now.toDateString();
    const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
    const isTomorrow = endDate.toDateString() === tomorrow.toDateString();
    const timeStr = endDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (isToday) footerText = `Bitiyor • bugün saat ${timeStr}`;
    else if (isTomorrow) footerText = `Bitiyor • yarın saat ${timeStr}`;
    else footerText = `Bitiyor • ${endDate.toLocaleDateString('tr-TR')} saat ${timeStr}`;
    
    const embed: any = {
      color: options.color ? parseInt(options.color.replace('#', ''), 16) : 0x2b2d31,
      title: prize,
      description: [
        options.description ? `${options.description}\n` : '',
        `Katılmak için 🎉 butonuna tıkla!`,
        `Kazananlar: **${winnerCount}**`,
        `Çekiliş Sahibi: <@${hostId}>`,
        `Süre: <t:${Math.floor(endTime / 1000)}:R>`,
        options.requiredRoleId ? `\nŞu role sahip olmalı: <@&${options.requiredRoleId}>` : ''
      ].filter(Boolean).join('\n'),
      footer: { text: footerText }
    };
    
    if (options.thumbnailUrl) embed.thumbnail = { url: options.thumbnailUrl };
    if (options.imageUrl) embed.image = { url: options.imageUrl };
    
    const components = [{
      type: 1, // ActionRow
      components: [
        { type: 2, custom_id: `giveaway_enter_${giveawayId}`, label: '0', style: 1, emoji: { name: '🎉' } },
        { type: 2, custom_id: `giveaway_participants_${giveawayId}`, label: 'Katılımcılar', style: 2, emoji: { name: '👤' } }
      ]
    }];
    
    const payload: any = { embeds: [embed], components };
    if (options.createMessage) payload.content = options.createMessage;
    
    const discordRes = await sendChannelMessage(channelId, payload);
    
    if (discordRes && discordRes.id) {
      setGiveawayMessageId(giveawayId, discordRes.id);
    }
    
    logDashboardAction(guildId, access.user.id, 'giveaway_create', {
      giveawayId,
      prize,
      channelId
    });
    
    return NextResponse.json({ success: true, giveawayId });
  } catch (error) {
    console.error('Giveaway create error:', error);
    return NextResponse.json({ error: 'Failed to create giveaway' }, { status: 500 });
  }
}
