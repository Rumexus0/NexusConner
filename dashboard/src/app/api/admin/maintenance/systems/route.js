import { NextResponse } from 'next/server';
import { checkAdminAccess } from '@/lib/adminAccess';
import { getDatabase } from '@/lib/database';

// Sistem tanımları (bot tarafındaki systemDefinitions.js ile aynı)
const SYSTEMS = {
  level: { name: 'Level Sistemi', icon: '📊', description: 'XP kazanma, level atlama, sıralama ve level komutları' },
  ekonomi: { name: 'Ekonomi Sistemi', icon: '💰', description: 'Para kazanma, bahis, market ve ekonomi komutları' },
  moderasyon: { name: 'Moderasyon Sistemi', icon: '🛡️', description: 'Ban, kick, mute, warn ve moderasyon komutları' },
  kayit: { name: 'Kayıt Sistemi', icon: '📝', description: 'Üye kayıt, isim güncelleme ve kayıt komutları' },
  ticket: { name: 'Ticket Sistemi', icon: '🎫', description: 'Destek talebi açma, kapatma ve ticket yönetimi' },
  muzik: { name: 'Müzik Sistemi', icon: '🎵', description: 'Müzik çalma, sıra yönetimi ve müzik komutları' },
  oyun: { name: 'Oyun Sistemi', icon: '🎮', description: 'Kelime türetmece, İngilizce kelime oyunu ve mini oyunlar' },
  log: { name: 'Log Sistemi', icon: '📋', description: 'Sunucu log ayarları ve log komutları' },
  rol: { name: 'Rol Sistemi', icon: '🏷️', description: 'Rol yönetimi, otorol ve rol komutları' },
  sosyal: { name: 'Sosyal Komutlar', icon: '👥', description: 'Profil, sosyal etkileşim komutları' },
  ai_sohbet: { name: 'AI Sohbet Sistemi', icon: '🤖', description: 'Yapay zeka sohbet ve etiket yanıtlama sistemi' },
  istatistik: { name: 'İstatistik Sistemi', icon: '📈', description: 'Sunucu istatistikleri ve analiz komutları' },
  davet: { name: 'Davet Takip Sistemi', icon: '📩', description: 'Davet takibi, davet log kanalı ve davet sıralaması' },
};

function ensureTable(db) {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS system_maintenance (
      system_key TEXT PRIMARY KEY,
      enabled BOOLEAN DEFAULT false,
      reason TEXT DEFAULT 'Bu sistemde bakım çalışması yapılmaktadır.',
      updated_at INTEGER
    )
  `).run();
}

export async function GET() {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    ensureTable(db);

    const rows = db.prepare('SELECT * FROM system_maintenance').all();
    const systemsMap = {};
    for (const row of rows) {
      systemsMap[row.system_key] = {
        enabled: !!row.enabled,
        reason: row.reason || '',
        updatedAt: row.updated_at
      };
    }

    // Tüm sistemleri döndür (DB'de olmayanlar kapalı olarak)
    const result = {};
    for (const [key, sys] of Object.entries(SYSTEMS)) {
      result[key] = {
        ...sys,
        enabled: systemsMap[key]?.enabled || false,
        reason: systemsMap[key]?.reason || '',
        updatedAt: systemsMap[key]?.updatedAt || null
      };
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('System maintenance GET error:', error);
    return NextResponse.json({ error: 'Sistem bakım bilgisi alınamadı' }, { status: 500 });
  }
}

export async function PUT(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { systemKey, enabled, reason } = body;

    if (!systemKey || !SYSTEMS[systemKey]) {
      return NextResponse.json({ error: 'Geçersiz sistem anahtarı' }, { status: 400 });
    }

    const db = getDatabase();
    ensureTable(db);

    db.prepare(`
      INSERT INTO system_maintenance (system_key, enabled, reason, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(system_key) DO UPDATE SET
        enabled = excluded.enabled,
        reason = excluded.reason,
        updated_at = excluded.updated_at
    `).run(systemKey, enabled ? 1 : 0, reason || 'Bu sistemde bakım çalışması yapılmaktadır.', Date.now());

    return NextResponse.json({
      success: true,
      systemKey,
      enabled: !!enabled,
      reason: reason || ''
    });
  } catch (error) {
    console.error('System maintenance PUT error:', error);
    return NextResponse.json({ error: 'Sistem bakım modu güncellenemedi' }, { status: 500 });
  }
}
