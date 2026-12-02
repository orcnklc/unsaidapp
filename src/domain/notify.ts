// Which phone notifications should exist right now. Pure: the app re-plans whenever something changes.
import type { Unsaid } from './types.ts';

export type Planned = { key: string; id: string; at: number; kind: 'ready' | 'remind' };
export const NOTE_TEXT = { ready: 'Bir Unsaid’in açılmaya hazır.', remind: 'Dönmek istediğin bir Unsaid var.' } as const;

/** A seal's opening and every future reminder; a reminder set for the very moment a seal opens is told once, as the opening. */
export function planNotifications(list: Unsaid[], now: number): Planned[] {
  const out: Planned[] = [];
  for (const u of list) {
    const open = u.state === 'sealed' && u.sealedUntil && u.sealedUntil > now ? u.sealedUntil : null;
    if (open) out.push({ key: `ready-${u.id}`, id: u.id, at: open, kind: 'ready' });
    const r = u.reminder;
    if (r && r.state === 'scheduled' && r.at > now && r.at !== open) out.push({ key: `remind-${u.id}`, id: u.id, at: r.at, kind: 'remind' });
  }
  return out.sort((a, b) => a.at - b.at);
}
