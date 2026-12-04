// The real Gökyüzü, as calls to the server's functions. The server never says who wrote anything.
import type { Thought } from '../domain/human.ts';
import type { SkyOp } from '../domain/types.ts';
import { supabase } from './supabase';

const THEMES = ['aile', 'ozlem', 'degisim', 'umut', 'gurur', 'sevgi'] as const;

type FeedRow = { id: string; text: string; theme: string; published_at: string; glow: number; mine_light: string | null };
const toThought = (r: FeedRow): Thought => ({ id: r.id, th: r.theme, t: r.text, remote: true, glow: r.glow, at: Date.parse(r.published_at) });

/** one region's stars (or the newest, or the ones near you) */
async function feed(theme: string, cell: string | null, exclude: string[]): Promise<{ list: Thought[]; lit: Record<string, string> }> {
  const { data, error } = await supabase.rpc('sky_feed', { p_theme: theme, p_cell: cell, p_limit: 24, p_exclude: exclude });
  if (error) throw error;
  const rows = (data ?? []) as FeedRow[];
  const lit: Record<string, string> = {};
  rows.forEach(r => { if (r.mine_light) lit[r.id] = r.mine_light; });
  // near ones keep their own region too; they are only marked as near
  return { list: rows.map(r => theme === 'yakin' ? { ...toThought(r), near: true } : toThought(r)), lit };
}

/** the whole sky: every region, the newest, and Yakınımdakiler when it is on. Near ones show in their region and in Yakınımdakiler. */
export async function fetchSky(cell: string | null, seen: string[]): Promise<{ list: Thought[]; lit: Record<string, string> }> {
  const ex = seen.slice(-300);
  const parts = await Promise.all([
    ...THEMES.map(t => feed(t, null, ex)),
    feed('yeni', null, ex),
    ...(cell ? [feed('yakin', cell, ex)] : []),
  ]);
  const byId: Record<string, Thought> = {};
  const lit: Record<string, string> = {};
  for (const p of parts) { for (const t of p.list) byId[t.id] = { ...byId[t.id], ...t, near: !!(byId[t.id]?.near || t.near) }; Object.assign(lit, p.lit); }
  return { list: Object.values(byId), lit };
}

/** inside a cluster: all of its words, newest first; pass the oldest one's time for the next page */
export async function fetchRegion(theme: string, cell: string | null, before: number | null, limit = 60): Promise<{ list: Thought[]; lit: Record<string, string>; done: boolean }> {
  const { data, error } = await supabase.rpc('sky_region', { p_theme: theme, p_cell: cell, p_before: before ? new Date(before).toISOString() : null, p_limit: limit });
  if (error) throw error;
  const rows = (data ?? []) as FeedRow[];
  const lit: Record<string, string> = {};
  rows.forEach(r => { if (r.mine_light) lit[r.id] = r.mine_light; });
  return { list: rows.map(r => theme === 'yakin' ? { ...toThought(r), near: true } : toThought(r)), lit, done: rows.length < limit };
}

export type MyPost = { id: string; local_id: string; status: string; published_at: string | null; lights: Record<string, number>; echoes: { text: string; at: string }[] };
export async function myPosts(): Promise<MyPost[]> {
  const { data, error } = await supabase.rpc('my_posts');
  if (error) throw error;
  return (data ?? []) as MyPost[];
}

export class SkyRefused extends Error {}
/** sends your words up. The server checks again for anything personal and keeps the daily limit. */
export async function publishPost(localId: string, text: string, theme: string, cell: string | null): Promise<string> {
  const { data, error } = await supabase.rpc('sky_publish', { p_local_id: localId, p_text: text, p_theme: theme, p_cell: cell });
  if (error) {
    if (/personal info/.test(error.message)) throw new SkyRefused('personal');
    if (/daily limit/.test(error.message)) throw new SkyRefused('limit');
    if (/one_live_post_per_unsaid|duplicate key/.test(error.message)) throw new SkyRefused('duplicate');
    throw error;
  }
  return data as string;
}
export async function withdrawPost(sid: string) { const { error } = await supabase.rpc('sky_withdraw', { p_post: sid }); if (error) throw error; }
export async function sendEcho(post: string, text: string) {
  const { error } = await supabase.rpc('sky_echo', { p_post: post, p_text: text });
  if (error && !/not available|personal info/.test(error.message)) throw error;
}

/** a light, a report, a hide: sent when there is a connection; a star that is gone counts as done */
export async function sendOp(op: SkyOp) {
  const r = op.k === 'light' ? await supabase.rpc('sky_light', { p_post: op.id, p_kind: op.kind })
    : op.k === 'unlight' ? await supabase.rpc('sky_unlight', { p_post: op.id })
    : op.k === 'report' ? await supabase.rpc('sky_report', { p_post: op.id, p_reason: op.reason, p_block: op.block })
    : op.k === 'withdraw' ? await supabase.rpc('sky_withdraw', { p_post: op.sid })
    : await supabase.from('sky_hidden').upsert({ post_id: op.id, user_id: (await supabase.auth.getUser()).data.user?.id });
  if (r.error && !/not available|violates foreign key/.test(r.error.message)) throw r.error;
}
