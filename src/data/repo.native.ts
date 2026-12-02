// iOS / Android: everything stays on the device, in SQLite. Nothing is sent to a server.
import { openDatabaseSync } from 'expo-sqlite';
import type { Unsaid } from '../domain/types.ts';
import type { Repo } from './repo.ts';

const db = openDatabaseSync('unsaid.db');
db.execSync('CREATE TABLE IF NOT EXISTS unsaid (id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL, updated_at INTEGER NOT NULL);');

export const repo: Repo = {
  async all() { return db.getAllSync<{ body: string }>('SELECT body FROM unsaid ORDER BY updated_at DESC', []).map(r => JSON.parse(r.body) as Unsaid); },
  async put(u) { db.runSync('INSERT OR REPLACE INTO unsaid (id, body, updated_at) VALUES (?, ?, ?)', [u.id, JSON.stringify(u), u.updatedAt]); },
  async remove(id) { db.runSync('DELETE FROM unsaid WHERE id = ?', [id]); },
};
