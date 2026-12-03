// Web build: the browser's own storage. Native builds use repo.native.ts (SQLite on the device).
// Both return raw stored objects; the store upgrades them to the current shape.

export interface Repo {
  /** stored Unsaids, oldest first */
  all(): Promise<unknown[]>;
  put(u: { id: string; createdAt: number; updatedAt: number }): Promise<void>;
  remove(id: string): Promise<void>;
  /** app state (settings, camera, Gökyüzü progress, …) */
  getApp(): Promise<unknown>;
  putApp(a: unknown): Promise<void>;
  /** removes everything ("Tüm verileri sil") */
  clear(): Promise<void>;
  /** small extra stores (the cached sky) */
  getKV(k: string): Promise<unknown>;
  putKV(k: string, v: unknown): Promise<void>;
}

const KEY = 'unsaid.v1', APP = 'unsaid.app.v1';
const ls = () => globalThis.localStorage;
const read = (): Record<string, any> => { try { return JSON.parse(ls()?.getItem(KEY) ?? '{}'); } catch { return {}; } };
const write = (m: Record<string, unknown>) => { try { ls()?.setItem(KEY, JSON.stringify(m)); } catch {} };

export const repo: Repo = {
  async all() { return Object.values(read()).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)); },
  async put(u) { const m = read(); m[u.id] = u; write(m); },
  async remove(id) { const m = read(); delete m[id]; write(m); },
  async getApp() { try { return JSON.parse(ls()?.getItem(APP) ?? 'null'); } catch { return null; } },
  async putApp(a) { try { ls()?.setItem(APP, JSON.stringify(a)); } catch {} },
  async clear() { try { ls()?.removeItem(KEY); ls()?.removeItem(APP); ls()?.removeItem('unsaid.kv.sky'); } catch {} },
  async getKV(k) { try { return JSON.parse(ls()?.getItem('unsaid.kv.' + k) ?? 'null'); } catch { return null; } },
  async putKV(k, v) { try { ls()?.setItem('unsaid.kv.' + k, JSON.stringify(v)); } catch {} },
};
