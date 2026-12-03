// iOS / Android: everything stays on the device, in SQLite. Nothing is sent to a server.
import { openDatabaseSync } from 'expo-sqlite';
import type { Repo } from './repo.ts';

const db = openDatabaseSync('unsaid.db');
db.execSync(`
  CREATE TABLE IF NOT EXISTS unsaid (id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL, updated_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY NOT NULL, v TEXT NOT NULL);
`);

export const repo: Repo = {
  async all() {
    return db.getAllSync<{ body: string }>('SELECT body FROM unsaid', []).map(r => JSON.parse(r.body))
      .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  },
  async put(u) { db.runSync('INSERT OR REPLACE INTO unsaid (id, body, updated_at) VALUES (?, ?, ?)', [u.id, JSON.stringify(u), u.updatedAt]); },
  async remove(id) { db.runSync('DELETE FROM unsaid WHERE id = ?', [id]); },
  async getApp() { const r = db.getFirstSync<{ v: string }>('SELECT v FROM kv WHERE k = ?', ['app']); return r ? JSON.parse(r.v) : null; },
  async putApp(a) { db.runSync('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', ['app', JSON.stringify(a)]); },
  async clear() { db.execSync('DELETE FROM unsaid; DELETE FROM kv;'); },
  async getKV(k) { const r = db.getFirstSync<{ v: string }>('SELECT v FROM kv WHERE k = ?', ['x.' + k]); return r ? JSON.parse(r.v) : null; },
  async putKV(k, v) { db.runSync('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', ['x.' + k, JSON.stringify(v)]); },
};
