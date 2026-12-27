import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/database';
import { getSession } from '@/lib/session';

function ensureTable() {
  const db = getDatabase();
  db.prepare(`
    CREATE TABLE IF NOT EXISTS user_rpc_presets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      config_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `).run();
  db.prepare(`
    CREATE INDEX IF NOT EXISTS idx_user_rpc_presets_user
    ON user_rpc_presets (user_id)
  `).run();
  return db;
}

export async function GET() {
  try {
    const session = await getSession();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ authenticated: false, presets: [] });
    }

    const db = ensureTable();
    const rows = db
      .prepare('SELECT id, name, config_json, created_at, updated_at FROM user_rpc_presets WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId);

    const presets = rows.map((r: any) => {
      let config = {};
      try { config = JSON.parse(r.config_json); } catch {}
      return {
        id: r.id,
        name: r.name,
        config,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });

    return NextResponse.json({ authenticated: true, presets });
  } catch (error) {
    console.error('RPC presets GET error:', error);
    return NextResponse.json({ error: 'Presetler yüklenemedi' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: 'Preset kaydetmek için giriş yapmalısınız' }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body?.name || '').trim().slice(0, 60);
    const config = body?.config;
    const id = body?.id ? Number(body.id) : null;

    if (!name) {
      return NextResponse.json({ error: 'Preset adı gerekli' }, { status: 400 });
    }
    if (!config || typeof config !== 'object') {
      return NextResponse.json({ error: 'Geçersiz RPC ayarı' }, { status: 400 });
    }

    const db = ensureTable();
    const now = Date.now();
    const serialized = JSON.stringify(config);

    if (id) {
      const result = db
        .prepare('UPDATE user_rpc_presets SET name = ?, config_json = ?, updated_at = ? WHERE id = ? AND user_id = ?')
        .run(name, serialized, now, id, userId);
      if (result.changes === 0) {
        return NextResponse.json({ error: 'Preset bulunamadı' }, { status: 404 });
      }
      return NextResponse.json({ success: true, id, updatedAt: now });
    }

    const info = db
      .prepare('INSERT INTO user_rpc_presets (user_id, name, config_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(userId, name, serialized, now, now);

    return NextResponse.json({ success: true, id: Number(info.lastInsertRowid), createdAt: now, updatedAt: now });
  } catch (error) {
    console.error('RPC presets POST error:', error);
    return NextResponse.json({ error: 'Preset kaydedilemedi' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: 'Giriş yapmalısınız' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'Geçersiz preset ID' }, { status: 400 });
    }

    const db = ensureTable();
    db.prepare('DELETE FROM user_rpc_presets WHERE id = ? AND user_id = ?').run(id, userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('RPC presets DELETE error:', error);
    return NextResponse.json({ error: 'Preset silinemedi' }, { status: 500 });
  }
}
