import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getGuildMembers } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  
  try {
    const db = getDatabase();
    
    // Ekonomi istatistikleri kaldırıldı
    
    // Moderasyon istatistikleri
    let totalWarnings = 0;
    let activeJails = 0;
    try {
      totalWarnings = db.prepare('SELECT COUNT(*) as count FROM warnings WHERE guild_id = ?').get(guildId)?.count || 0;
      activeJails = db.prepare('SELECT COUNT(*) as count FROM jail WHERE guild_id = ? AND active = 1').get(guildId)?.count || 0;
    } catch(e) {}
    
    // Ticket istatistikleri
    let totalTickets = 0;
    let openTickets = 0;
    try {
      totalTickets = db.prepare('SELECT COUNT(*) as count FROM tickets WHERE guild_id = ?').get(guildId)?.count || 0;
      openTickets = db.prepare("SELECT COUNT(*) as count FROM tickets WHERE guild_id = ? AND status = 'open'").get(guildId)?.count || 0;
    } catch (e) {
      // tickets tablosu yoksa yoksay
    }
    
    // Level istatistikleri
    let levelUsers = 0;
    try {
      levelUsers = db.prepare('SELECT COUNT(*) as count FROM levels WHERE guild_id = ?').get(guildId)?.count || 0;
    } catch (e) {}
    
    // Member count
    let totalMembers = 0;
    try {
      const membersMap = await getGuildMembers(guildId);
      totalMembers = membersMap.size;
    } catch (e) {}
    
    // Son 7 günlük üye girişleri
    const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    let recentJoins = 0;
    try {
      recentJoins = db.prepare('SELECT COUNT(*) as count FROM member_joins WHERE guild_id = ? AND joined_at > ?').get(guildId, sevenDaysAgo)?.count || 0;
    } catch (e) {}
    
    // Son 7 günlük mesaj aktivitesi
    const today = new Date().toISOString().split('T')[0];
    let messageActivity = [];
    try {
      messageActivity = db.prepare(`
        SELECT date, SUM(count) as messages 
        FROM message_activity 
        WHERE guild_id = ? AND date >= date(?, '-7 days')
        GROUP BY date 
        ORDER BY date ASC
      `).all(guildId, today);
    } catch (e) {}
    
    // Son 7 günlük ses aktivitesi 
    let voiceActivity = [];
    try {
      voiceActivity = db.prepare(`
        SELECT date, SUM(seconds) as duration 
        FROM voice_activity 
        WHERE guild_id = ? AND date >= date(?, '-7 days')
        GROUP BY date 
        ORDER BY date ASC
      `).all(guildId, today);
    } catch (e) {}
    
    // Guild ayarları
    let settings = null;
    try {
      settings = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId);
    } catch(e) {}
    
    return NextResponse.json({
      stats: {
        totalMembers,
        totalWarnings,
        activeJails,
        totalTickets,
        openTickets,
        levelUsers,
        recentJoins,
      },
      charts: {
        messageActivity,
        voiceActivity,
      },
      settings: settings || null
    });
  } catch (error) {
    console.error('Overview fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch overview' }, { status: 500 });
  }
}
