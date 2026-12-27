import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase, getTicketsDatabase } from '@/lib/database';
import { sendChannelMessage, invalidateGuildCache } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';
import { PERMISSION_LEVELS } from '@/lib/security/config';

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request, PERMISSION_LEVELS.ADMIN);

  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = await request.json();
    const {
      channelId,
      panelName = 'Destek Paneli',
      panelDescription = 'Destek talebi oluşturmak için aşağıdaki menüden bir konu seçiniz.',
      panelColor = '#5865F2',
      panelImage = null,
      panelThumbnail = null,
      staffRoleId = null,
      logChannelId = null,
      transcriptChannelId = null,
      categoryId = null,
      maxOpenTickets = 1,
      namingScheme = 'ticket-{number}',
      welcomeMessage = 'Merhaba {user}! Destek talebiniz oluşturuldu. Lütfen sorununuzu detaylı bir şekilde açıklayın.',
      closeConfirmation = true,
      autoCloseHours = 0,
      categories = []
    } = body;

    if (!channelId) {
      return NextResponse.json({ error: 'Lütfen panelin gönderileceği kanalı seçin.' }, { status: 400 });
    }

    const defaultCategories = categories.length > 0 ? categories : [
      { name: 'Genel Destek', description: 'Genel sorularınız ve yardım için', emoji: '💬' },
      { name: 'Şikayet & Bildirim', description: 'Kullanıcı ve kural ihlali bildirimleri', emoji: '⚠️' },
      { name: 'Ödeme & Satın Alım', description: 'VIP ve destek işlemleri', emoji: '💳' }
    ];

    const ticketsDb = getTicketsDatabase();
    const db = getDatabase();

    // 1. Create full panel record in tickets.db
    const insertPanelStmt = ticketsDb.prepare(`
      INSERT INTO ticket_panels 
      (guild_id, channel_id, panel_name, panel_description, panel_color, panel_image, panel_thumbnail,
       category_id, log_channel_id, transcript_channel_id, staff_role_id, max_open_tickets,
       naming_scheme, welcome_message, close_confirmation, auto_close_hours)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const hexColor = panelColor.startsWith('#') ? panelColor : `#${panelColor}`;
    const result = insertPanelStmt.run(
      guildId,
      channelId,
      panelName,
      panelDescription,
      hexColor,
      panelImage || null,
      panelThumbnail || null,
      categoryId || null,
      logChannelId || null,
      transcriptChannelId || null,
      staffRoleId || null,
      parseInt(maxOpenTickets) || 1,
      namingScheme || 'ticket-{number}',
      welcomeMessage,
      closeConfirmation ? 1 : 0,
      parseInt(autoCloseHours) || 0
    );

    const panelId = result.lastInsertRowid;

    // 2. Add categories into ticket_categories
    const createdCatList = [];
    const insertCatStmt = ticketsDb.prepare(`
      INSERT INTO ticket_categories 
      (panel_id, guild_id, name, description, emoji, staff_role_id, category_channel_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const cat of defaultCategories) {
      if (!cat.name) continue;
      const catRes = insertCatStmt.run(
        panelId,
        guildId,
        cat.name,
        cat.description || '',
        cat.emoji || '🎫',
        cat.staffRoleId || staffRoleId || null,
        categoryId || null
      );
      createdCatList.push({
        id: catRes.lastInsertRowid,
        name: cat.name,
        description: cat.description || '',
        emoji: cat.emoji || '🎫'
      });
    }

    if (createdCatList.length === 0) {
      return NextResponse.json({ error: 'En az bir geçerli kategori eklenmelidir.' }, { status: 400 });
    }

    // 3. Build Discord Embed + String Select Menu Component
    const selectOptions = createdCatList.map(cat => {
      const opt: any = {
        label: cat.name,
        value: `cat_${cat.id}`,
        description: cat.description.substring(0, 100) || 'Destek talebi aç'
      };
      if (cat.emoji) {
        opt.emoji = { name: cat.emoji };
      }
      return opt;
    });

    const numColor = parseInt(hexColor.replace('#', ''), 16) || 0x5865F2;

    const embedObj: any = {
      title: `🎫 ${panelName}`,
      description: panelDescription,
      color: numColor,
      footer: { text: 'Destek Talebi Sistemi' },
      timestamp: new Date().toISOString()
    };

    if (panelImage && panelImage.startsWith('http')) {
      embedObj.image = { url: panelImage };
    }
    if (panelThumbnail && panelThumbnail.startsWith('http')) {
      embedObj.thumbnail = { url: panelThumbnail };
    }

    const messagePayload = {
      embeds: [embedObj],
      components: [
        {
          type: 1, // ActionRow
          components: [
            {
              type: 3, // StringSelect
              custom_id: `ticket_select_${panelId}`,
              placeholder: '📩 Destek konusu seçiniz...',
              options: selectOptions
            }
          ]
        }
      ]
    };

    // 4. Send message to Discord channel
    const sentMsg = await sendChannelMessage(channelId, messagePayload);

    if (sentMsg && sentMsg.id) {
      ticketsDb.prepare('UPDATE ticket_panels SET message_id = ? WHERE id = ?').run(sentMsg.id, panelId);
    }

    // Cache signal & channel cache invalidation
    db.prepare('INSERT OR REPLACE INTO cache_signals (guild_id, signal_time) VALUES (?, ?)').run(guildId, Date.now());
    invalidateGuildCache(guildId, 'channels');

    logDashboardAction(guildId, access.user.id, 'ticket_panel_create', {
      panelId,
      panelName,
      channelId,
      categoriesCount: createdCatList.length
    });

    return NextResponse.json({
      success: true,
      panelId,
      messageId: sentMsg?.id || null,
      categoriesCreated: createdCatList.length
    });
  } catch (error) {
    console.error('Ticket panel setup error:', error);
    return NextResponse.json({ error: 'Panel oluşturulurken hata oluştu: ' + error.message }, { status: 500 });
  }
}
