// "Birine gönder" (demo): the form, its times and the invitation text, exactly as v3 has them.
import { fmtDT } from './format.ts';
import { curVersion, deliverAt } from './rules.ts';
import type { Grant, GrantMode, Unsaid } from './types.ts';

const D = 864e5;

export type ShareForm = {
  ver: number;
  recipient: string;
  mode: GrantMode;
  when: 'now' | 'later';
  open: 'now' | '1d' | '7d' | 'custom';
  custom: number;
  deliver: '1d' | '7d' | '30d' | 'custom';
  dcustom: number;
  expiry: 'none' | '7d' | '30d';
};

export function newShareForm(u: Unsaid, now: number): ShareForm {
  return { ver: curVersion(u).seq, recipient: u.to ?? '', mode: 'copy', when: 'now', open: 'now', custom: now + 3 * D, deliver: '7d', dcustom: now + 3 * D, expiry: 'none' };
}

/** "Sürpriz" always lets Unsaid tell them; the link-copy way only works for "now" */
export const effectiveMode = (f: ShareForm): GrantMode => (f.when === 'later' ? 'notify' : f.mode);

export function shareDeliverAt(f: ShareForm, now: number): number {
  if (f.when !== 'later') return now;
  if (f.deliver === '1d') return now + D;
  if (f.deliver === '7d') return now + 7 * D;
  if (f.deliver === '30d') return now + 30 * D;
  return f.dcustom;
}

export function shareOpenAt(f: ShareForm, now: number): number {
  if (f.when === 'later') return shareDeliverAt(f, now);
  if (f.open === 'now') return now;
  if (f.open === '1d') return now + D;
  if (f.open === '7d') return now + 7 * D;
  return f.custom;
}

export function whenLine(f: ShareForm, now: number): string {
  const d = shareDeliverAt(f, now), o = shareOpenAt(f, now);
  if (f.when === 'later') return `${fmtDT(d)} ulaşır ve hemen açılabilir`;
  return o <= now + 60e3 ? 'Şimdi ulaşır ve hemen açılabilir' : `Şimdi ulaşır · ${fmtDT(o)} açılır`;
}

/** v3 checks only custom dates, on "Önizle" */
export function shareError(f: ShareForm, now: number): string | null {
  if (f.when === 'later' && f.deliver === 'custom' && f.dcustom <= now) return 'Geçmiş bir tarih seçilemez.';
  if (f.when !== 'later' && f.open === 'custom' && f.custom <= now) return 'Geçmiş bir tarih seçilemez.';
  return null;
}

export function grantFromForm(f: ShareForm, now: number): Omit<Grant, 'id' | 'state' | 'createdAt' | 'code'> {
  const openAt = shareOpenAt(f, now);
  return {
    versionSeq: f.ver,
    recipient: f.recipient.trim(),
    mode: effectiveMode(f),
    deliverAt: shareDeliverAt(f, now),
    openAt,
    expiry: f.expiry === 'none' ? null : openAt + (f.expiry === '7d' ? 7 : 30) * D,
  };
}

export const versionName = (seq: number) => (seq === 1 ? 'Orijinal' : `Sürüm ${seq}`);

export function inviteText(g: Grant): string {
  return g.openAt > deliverAt(g) + 60e3
    ? `Sana bir şey bıraktım. ${fmtDT(g.openAt)} sonrasında açabilirsin. (Unsaid demo daveti, gerçek bağlantı yok)`
    : 'Sana bir şey bıraktım. (Unsaid demo daveti, gerçek bağlantı yok)';
}
