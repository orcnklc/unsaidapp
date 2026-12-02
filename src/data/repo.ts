// Web build: the browser's own storage. Native builds use repo.native.ts (SQLite on the device).
import type { Unsaid } from '../domain/types.ts';

export interface Repo {
  all(): Promise<Unsaid[]>;
  put(u: Unsaid): Promise<void>;
  remove(id: string): Promise<void>;
}

const KEY = 'unsaid.v1';
const read = (): Record<string, Unsaid> => { try { return JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}'); } catch { return {}; } };
const write = (m: Record<string, Unsaid>) => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(m)); } catch {} };

export const repo: Repo = {
  async all() { return Object.values(read()); },
  async put(u) { const m = read(); m[u.id] = u; write(m); },
  async remove(id) { const m = read(); delete m[id]; write(m); },
};
