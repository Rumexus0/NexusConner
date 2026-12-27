import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';

test('legacy user_rpc_presets migration and rpc_profiles isolation work on SQLite', () => {
  const db = new Database(':memory:');
  try {
    // Simulate legacy pre-existing table without category column
    db.exec(`
      CREATE TABLE user_rpc_presets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        config_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      INSERT INTO user_rpc_presets (user_id, name, config_json, created_at, updated_at)
      VALUES ('user-1', 'Old Preset', '{"name":"Old"}', 1000, 1000);
    `);

    // Apply idempotent migration matching src/lib/rpc/schema.ts
    const cols = db.prepare('PRAGMA table_info(user_rpc_presets)').all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === 'category')) {
      db.exec("ALTER TABLE user_rpc_presets ADD COLUMN category TEXT NOT NULL DEFAULT 'Custom'");
    }
    db.exec(`
      CREATE TABLE IF NOT EXISTS rpc_profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);

    const migrated = db
      .prepare('SELECT user_id, name, category FROM user_rpc_presets WHERE id = 1')
      .get() as { user_id: string; name: string; category: string };
    assert.equal(migrated.category, 'Custom');
    assert.equal(migrated.name, 'Old Preset');

    // Insert profiles for two isolated users
    db.prepare('INSERT INTO rpc_profiles (user_id, name, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run('user-1', 'P1', 1, 1, 1);
    db.prepare('INSERT INTO rpc_profiles (user_id, name, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run('user-1', 'P2', 0, 2, 2);
    db.prepare('INSERT INTO rpc_profiles (user_id, name, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run('user-2', 'Other', 1, 3, 3);

    // Activate P2 for user-1 in transaction; user-2 must stay untouched
    const activate = db.transaction((targetId: number, userId: string) => {
      db.prepare('UPDATE rpc_profiles SET is_active = 0 WHERE user_id = ?').run(userId);
      db.prepare('UPDATE rpc_profiles SET is_active = 1 WHERE id = ? AND user_id = ?').run(targetId, userId);
    });
    activate(2, 'user-1');

    const u1Active = db.prepare('SELECT name FROM rpc_profiles WHERE user_id = ? AND is_active = 1').all('user-1') as Array<{ name: string }>;
    const u2Active = db.prepare('SELECT name FROM rpc_profiles WHERE user_id = ? AND is_active = 1').all('user-2') as Array<{ name: string }>;

    assert.deepEqual(u1Active.map((r) => r.name), ['P2']);
    assert.deepEqual(u2Active.map((r) => r.name), ['Other']);
  } finally {
    db.close();
  }
});
