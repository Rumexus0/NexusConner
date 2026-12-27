import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { logDashboardAction } from '@/lib/queries/logs';
import { getGiveaway, getGiveawayEntries, cancelGiveaway, updateGiveaway, removeEntry, endGiveaway, selectWinners, updateWinners } from '@/lib/queries/giveaways';
import { getDiscordUser, getChannelMessage, editChannelMessage, sendChannelMessage } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId, giveawayId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const giveaway = getGiveaway(giveawayId);
    
    if (!giveaway || giveaway.guild_id !== guildId) {
      return NextResponse.json({ error: 'Giveaway not found' }, { status: 404 });
    }
    
    const entries = getGiveawayEntries(giveawayId);
    
    // Fetch profile info for each participant (up to 50 for performance, just for display)
    const limitedEntries = entries.slice(0, 50);
    const entriesWithProfiles = await Promise.all(limitedEntries.map(async (e) => {
      let profile = null;
      try {
        profile = await getDiscordUser(e.user_id);
      } catch (err) {}
      return { ...e, profile };
    }));
    
    return NextResponse.json({
      giveaway,
      entries: entriesWithProfiles,
      totalEntries: entries.length,
      hasMoreEntries: entries.length > 50,
    });
  } catch (error) {
    console.error('Giveaway detail fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch giveaway details' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  const { guildId, giveawayId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const body = await request.json();
    const { action } = body;
    
    if (action === 'cancel') {
      const giveaway = getGiveaway(giveawayId);
      if (!giveaway || giveaway.guild_id !== guildId) {
        return NextResponse.json({ error: 'Giveaway not found' }, { status: 404 });
      }
      
      if (giveaway.ended || giveaway.cancelled) {
        return NextResponse.json({ error: 'Giveaway is already ended or cancelled' }, { status: 400 });
      }
      
      cancelGiveaway(giveawayId);
      
      // Discord mesajını güncelle
      if (giveaway.channel_id && giveaway.message_id) {
        const msg = await getChannelMessage(giveaway.channel_id, giveaway.message_id);
        if (msg && msg.embeds && msg.embeds.length > 0) {
          const embed = msg.embeds[0];
          embed.color = 0xED4245; // Kırmızı
          embed.title = `İPTAL EDİLDİ: ${giveaway.prize}`;
          embed.description = `~~${embed.description}~~`;
          
          const components = [{
            type: 1, // ActionRow
            components: [
              { type: 2, custom_id: 'cancelled', label: 'İptal Edildi', style: 4, disabled: true }
            ]
          }];
          
          await editChannelMessage(giveaway.channel_id, giveaway.message_id, { embeds: [embed], components });
        }
      }
      
      logDashboardAction(guildId, access.user.id, 'giveaway_cancel', {
        giveawayId,
        prize: giveaway.prize,
      });
      
      return NextResponse.json({ success: true });
    }
    
    if (action === 'remove_participant') {
      const { userId } = body;
      if (!userId) return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
      
      const giveaway = getGiveaway(giveawayId);
      if (!giveaway || giveaway.guild_id !== guildId) {
        return NextResponse.json({ error: 'Giveaway not found' }, { status: 404 });
      }
      
      if (giveaway.ended || giveaway.cancelled) {
        return NextResponse.json({ error: 'Cannot remove participants from ended giveaway' }, { status: 400 });
      }
      
      const removed = removeEntry(giveawayId, userId);
      if (!removed) {
        return NextResponse.json({ error: 'Participant not found' }, { status: 404 });
      }
      
      // Update discord message (just update the embed's participants count visually if possible, but actually bot might do it or we can leave it since it's hard to parse exact text. Actually, bot edits embed on next update anyway!)
      // Wait, bot doesn't update the active embed unless the end time changes or an interval fires. The bot has a 10s interval for active giveaways!
      // So the bot will automatically update the entry count on the Discord message within 10-60 seconds.
      // So we don't need to manually edit the message here for remove_participant.
      
      logDashboardAction(guildId, access.user.id, 'giveaway_remove_participant', {
        giveawayId, userId, prize: giveaway.prize
      });
      
      return NextResponse.json({ success: true });
    }
    
    if (action === 'edit') {
      const { prize, durationMs, winnerCount, imageUrl, thumbnailUrl, color, createMessage, winnersDmMessage, winnersRoleId, bonusRoleId, bonusEntries } = body;
      
      const giveaway = getGiveaway(giveawayId);
      if (!giveaway || giveaway.guild_id !== guildId) {
        return NextResponse.json({ error: 'Giveaway not found' }, { status: 404 });
      }
      if (giveaway.ended || giveaway.cancelled) {
        return NextResponse.json({ error: 'Cannot edit ended giveaway' }, { status: 400 });
      }
      
      const updates: any = {};
      if (prize) updates.prize = prize;
      if (winnerCount) updates.winner_count = winnerCount;
      if (imageUrl !== undefined) updates.image_url = imageUrl;
      if (thumbnailUrl !== undefined) updates.thumbnail_url = thumbnailUrl;
      if (color) updates.color = color;
      if (createMessage !== undefined) updates.create_message = createMessage;
      if (winnersDmMessage !== undefined) updates.winners_dm_message = winnersDmMessage;
      if (winnersRoleId !== undefined) updates.winners_role_id = winnersRoleId;
      if (bonusRoleId !== undefined) updates.bonus_role_id = bonusRoleId;
      if (bonusEntries !== undefined) updates.bonus_entries = bonusEntries;
      
      if (durationMs && durationMs > 0) {
        updates.end_time = Date.now() + durationMs;
      }
      
      if (Object.keys(updates).length > 0) {
        updateGiveaway(giveawayId, updates);
      }
      
      // Fetch and update the discord message
      if (giveaway.channel_id && giveaway.message_id) {
        const msg = await getChannelMessage(giveaway.channel_id, giveaway.message_id);
        if (msg && msg.embeds && msg.embeds.length > 0) {
          const embed = msg.embeds[0];
          
          if (updates.prize) embed.title = updates.prize;
          if (updates.color) embed.color = parseInt(updates.color.replace('#', ''), 16);
          if (updates.image_url !== undefined) {
             if (updates.image_url) embed.image = { url: updates.image_url };
             else delete embed.image;
          }
          if (updates.thumbnail_url !== undefined) {
             if (updates.thumbnail_url) embed.thumbnail = { url: updates.thumbnail_url };
             else delete embed.thumbnail;
          }
          
          // Note: description time update is handled by Discord timestamp formatting so it's auto-updating if we don't change the description's raw text.
          // Wait, the bot's description has <t:endTime:R>. If we change endTime, we should update the description.
          if (updates.end_time) {
            const dateStr = `<t:${Math.floor(updates.end_time / 1000)}:R>`;
            // regex replace old timestamp with new
            embed.description = embed.description.replace(/<t:\d+:R>/, dateStr);
          }
          
          await editChannelMessage(giveaway.channel_id, giveaway.message_id, { embeds: [embed] });
        }
      }
      
      logDashboardAction(guildId, access.user.id, 'giveaway_edit', {
        giveawayId, updates
      });
      
      return NextResponse.json({ success: true });
    }
    if (action === 'end') {
      const giveaway = getGiveaway(giveawayId);
      if (!giveaway || giveaway.guild_id !== guildId) {
        return NextResponse.json({ error: 'Giveaway not found' }, { status: 404 });
      }
      if (giveaway.ended || giveaway.cancelled) {
        return NextResponse.json({ error: 'Giveaway is already ended' }, { status: 400 });
      }
      
      // Kazananları seç ve çekilişi bitir
      const winners = selectWinners(giveawayId, giveaway.winner_count);
      endGiveaway(giveawayId, winners);
      
      // Discord mesajını güncelle
      if (giveaway.channel_id && giveaway.message_id) {
        const endColor = giveaway.end_color ? parseInt(giveaway.end_color.replace('#', ''), 16) : 0x2b2d31;
        
        const endEmbed: any = {
          color: endColor,
          title: giveaway.prize,
        };
        if (giveaway.thumbnail_url) endEmbed.thumbnail = { url: giveaway.thumbnail_url };
        if (giveaway.image_url) endEmbed.image = { url: giveaway.image_url };
        
        const disabledComponents = [{
          type: 1,
          components: [
            { type: 2, custom_id: `giveaway_enter_${giveawayId}`, label: `${giveaway.entry_count}`, style: 2, emoji: { name: '🎉' }, disabled: true },
            { type: 2, custom_id: `giveaway_participants_${giveawayId}`, label: 'Katılımcılar', style: 2, emoji: { name: '👤' }, disabled: true }
          ]
        }];
        
        if (winners.length === 0) {
          endEmbed.description = 'Yeterli katılımcı olmadığı için kazanan belirlenemedi.';
          await editChannelMessage(giveaway.channel_id, giveaway.message_id, { 
            content: '🎊 **ÇEKİLİŞ BİTTİ** 🎊', embeds: [endEmbed], components: disabledComponents 
          });
          await sendChannelMessage(giveaway.channel_id, { 
            content: `🎉 **${giveaway.prize}** çekilişi sona erdi!\n😔 Yeterli katılımcı bulunamadı.` 
          });
        } else {
          const winnerMentions = winners.map(w => `<@${w}>`).join(', ');
          endEmbed.description = `Kazanan${winners.length > 1 ? 'lar' : ''}: ${winnerMentions}`;
          
          await editChannelMessage(giveaway.channel_id, giveaway.message_id, { 
            content: '🎊 **ÇEKİLİŞ BİTTİ** 🎊', embeds: [endEmbed], components: disabledComponents 
          });
          
          const messageLink = `https://discord.com/channels/${giveaway.guild_id}/${giveaway.channel_id}/${giveaway.message_id}`;
          const announceEmbed = {
            color: 0x2b2d31,
            description: `${winnerMentions}, **${giveaway.prize}** çekilişini kazandı!\n\n• Çekiliş Sahibi: <@${giveaway.host_id}>\n• Yeniden Çekme Komutu: \`/giveaway reroll ${giveaway.message_id}\``
          };
          
          await sendChannelMessage(giveaway.channel_id, {
            content: 'Tebrikler! 🎉',
            embeds: [announceEmbed],
            components: [{
              type: 1,
              components: [{ type: 2, style: 5, label: 'Çekiliş Mesajı', url: messageLink, emoji: { name: '🔗' } }]
            }]
          });
        }
      }
      
      logDashboardAction(guildId, access.user.id, 'giveaway_end', {
        giveawayId, prize: giveaway.prize, winners
      });
      
      return NextResponse.json({ success: true, winners });
    }
    
    if (action === 'reroll') {
      const { winnerCount } = body;
      const giveaway = getGiveaway(giveawayId);
      if (!giveaway || giveaway.guild_id !== guildId) {
        return NextResponse.json({ error: 'Giveaway not found' }, { status: 404 });
      }
      if (!giveaway.ended) {
        return NextResponse.json({ error: 'Giveaway is not ended yet' }, { status: 400 });
      }
      if (giveaway.cancelled) {
        return NextResponse.json({ error: 'Cannot reroll a cancelled giveaway' }, { status: 400 });
      }
      
      const count = winnerCount || giveaway.winner_count;
      const newWinners = selectWinners(giveawayId, count);
      updateWinners(giveawayId, newWinners);
      
      // Discord'a yeni kazanan mesajı at
      if (newWinners.length > 0 && giveaway.channel_id) {
        const winnerMentions = newWinners.map(w => `<@${w}>`).join(', ');
        
        const rerollEmbed = {
          color: 0x2b2d31,
          description: `🔄 **${giveaway.prize}** çekilişi yeniden çekildi!\n\nYeni Kazanan${newWinners.length > 1 ? 'lar' : ''}: ${winnerMentions}\n\n• Çekiliş Sahibi: <@${giveaway.host_id}>`
        };
        
        const payload: any = { content: 'Tebrikler! 🎉', embeds: [rerollEmbed] };
        
        if (giveaway.message_id) {
          const messageLink = `https://discord.com/channels/${giveaway.guild_id}/${giveaway.channel_id}/${giveaway.message_id}`;
          payload.components = [{
            type: 1,
            components: [{ type: 2, style: 5, label: 'Çekiliş Mesajı', url: messageLink, emoji: { name: '🔗' } }]
          }];
        }
        
        await sendChannelMessage(giveaway.channel_id, payload);
      }
      
      logDashboardAction(guildId, access.user.id, 'giveaway_reroll', {
        giveawayId, prize: giveaway.prize, newWinners
      });
      
      return NextResponse.json({ success: true, winners: newWinners });
    }
    
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Giveaway update error:', error);
    return NextResponse.json({ error: 'Failed to update giveaway' }, { status: 500 });
  }
}
