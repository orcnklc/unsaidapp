// Pure product rules, ported one-to-one from the v3 demo. No React, no storage: everything here is unit-tested.
// Every change returns a new object; `now` is always passed in (v3's clock can be moved forward in Sen).
import type { AppState, Block, Grant, GrantView, Public, Reflection, Unsaid } from './types.ts';

export const DAY = 86_400_000;
export const NOTE_MAX = 160;
export const HUE_COUNT = 6;

export const uid = (): string => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export class RuleError extends Error {}

/* ---------- blocks ---------- */
export const nonEmpty = (b: Block): boolean => (b.type === 'text' ? !!b.text?.trim() : b.type === 'drawing' ? !!(b.strokes?.length || b.assetId) : !!b.assetId);
export const blocksEmpty = (bl: Block[]) => !bl.some(nonEmpty);
export const curVersion = (u: Unsaid) => u.versions[u.versions.length - 1];
export const blocksOf = (u: Unsaid): Block[] => (u.state === 'draft' ? u.draft ?? [] : curVersion(u)?.blocks ?? []).filter(nonEmpty);
export const textOfBlocks = (bl: Block[]): string => bl.filter(b => b.type === 'text' && b.text?.trim()).map(b => b.text!.trim()).join('\n');
export const textOf = (u: Unsaid): string => textOfBlocks(blocksOf(u));
export type Kind = 'text' | 'voice' | 'photo' | 'drawing' | 'mixed';
export function kindOf(bl: Block[]): Kind { const t = [...new Set(bl.filter(nonEmpty).map(b => b.type))]; if (!t.length) return 'text'; return t.length > 1 ? 'mixed' : t[0]; }
/** Content signature: an edit with the same signature makes no new version. */
export const sig = (bl: Block[]) => JSON.stringify(bl.filter(nonEmpty).map(b => [b.type, (b.text || '').trim(), b.assetId || '', b.strokes ? hash(JSON.stringify(b.strokes)) : 0]));

export const STATE_LABEL = { draft: 'Taslak', kept: 'Gizli', sealed: 'Mühürlü' } as const;
export const KIND_LABEL: Record<Kind, string> = { text: 'Yazı', voice: 'Ses kaydı', photo: 'Fotoğraf', drawing: 'Çizim', mixed: 'Karışık' };
export const KIND_ICON = { text: 'text', voice: 'mic', photo: 'image', drawing: 'pen', mixed: 'layers' } as const;

export function entryLabel(u: Unsaid): string {
  if (isSealed(u)) return 'Mühürlü Unsaid';
  const bl = blocksOf(u); const t = textOfBlocks(bl).split('\n')[0];
  if (t) return t.length > 64 ? t.slice(0, 62) + '…' : t;
  return KIND_LABEL[kindOf(bl)] || 'Adsız';
}

/* ---------- seal ---------- */
export const isSealed = (u: Unsaid): boolean => u.state === 'sealed';
export const sealReady = (u: Unsaid, now: number): boolean => isSealed(u) && !!u.sealedUntil && now >= u.sealedUntil;
export const extendingSeal = (u: Unsaid, now: number) => isSealed(u) && !sealReady(u, now);
export const canSeeContent = (u: Unsaid): boolean => !isSealed(u);
export const canEdit = (u: Unsaid): boolean => !isSealed(u);

/* ---------- your universe ---------- */
/** Golden-angle spiral: the universe grows outward with time. */
export function spiralPos(i: number) { const a = i * 2.39996323; const r = 92 * Math.sqrt(i + 0.5); return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) }; }
export function pearlSize(u: Unsaid): number { if (isSealed(u)) return 92; const t = textOf(u).length; return Math.round(clamp(74 + Math.sqrt(t) * 2.4, 74, 108)); }

/** A new draft. Takes the next spiral slot from the app state and returns both. */
export function newUnsaid(app: AppState, now: number, o: Partial<Unsaid> = {}): { u: Unsaid; app: AppState } {
  const u: Unsaid = {
    id: uid(), state: 'draft', versions: [], draft: [], reflections: [], shares: [], reminder: null, public: null,
    hue: Math.floor(Math.random() * HUE_COUNT), createdAt: now, updatedAt: now, pos: spiralPos(app.seq), ...o,
  };
  return { u, app: { ...app, seq: app.seq + 1 } };
}

export const withDraft = (u: Unsaid, blocks: Block[], now: number): Unsaid => ({ ...u, draft: blocks.filter(nonEmpty), updatedAt: now });

/* ---------- decisions ---------- */
/** Draft -> kept: freezes the original as version 1. A "Bende de" that is shown to them also leaves its short note. */
export function keep(u: Unsaid, now: number): Unsaid {
  if (u.state !== 'draft') return u;
  const blocks = (u.draft ?? []).filter(nonEmpty);
  if (!blocks.length) throw new RuleError('Önce bir şey yaz ya da ekle.');
  const next: Unsaid = { ...u, state: 'kept', draft: null, versions: [{ id: uid(), seq: 1, createdAt: now, blocks }], updatedAt: now };
  if (u.echoOf && u.showTo && !u.note) { const t = redact(textOfBlocks(blocks)).trim(); if (t) next.note = { to: u.echoOf, text: t.slice(0, NOTE_MAX), at: now }; }
  return next;
}

/** Editing never touches the original: it appends a version, only if something actually changed. */
export function addVersion(u: Unsaid, blocks: Block[], now: number): Unsaid {
  if (!canEdit(u)) throw new RuleError('Mühürlüyken düzenlenemez.');
  if (u.state === 'draft') return withDraft(u, blocks, now);
  const clean = blocks.filter(nonEmpty);
  if (!clean.length) throw new RuleError('Önce bir şey yaz ya da ekle.');
  if (sig(clean) === sig(curVersion(u).blocks)) return u;
  return { ...u, versions: [...u.versions, { id: uid(), seq: curVersion(u).seq + 1, createdAt: now, blocks: clean }], updatedAt: now };
}

/** Seal until `ts`. While sealed it can only move later; never into the past. Optionally remind at opening. */
export function seal(u: Unsaid, ts: number, now: number, opts: { remind?: boolean; tz?: string } = {}): Unsaid {
  const ext = extendingSeal(u, now);
  if (ext && ts <= (u.sealedUntil ?? 0)) throw new RuleError('Mühürlüyken açılış yalnızca ileri alınabilir.');
  if (ts <= now) throw new RuleError('Geçmiş bir tarih seçilemez. İleri bir zaman seçin.');
  const base = u.state === 'draft' ? keep(u, now) : u;
  const next: Unsaid = { ...base, state: 'sealed', sealedUntil: ts, sealedAt: ext ? base.sealedAt : now, earlyAt: null, sealTz: opts.tz ?? base.sealTz, updatedAt: now };
  // a reminder can only bring you back to something you can open: it goes to the opening time, or it goes away
  if (opts.remind) next.reminder = { at: ts, state: 'scheduled' };
  else if (base.reminder?.state === 'scheduled' && base.reminder.at < ts) next.reminder = { ...base.reminder, state: 'cancelled' };
  return next;
}

/** Breaking the seal: only once the time has come. A pending reminder is no longer needed. */
export function crack(u: Unsaid, now: number): Unsaid {
  if (!isSealed(u)) return u;
  if (!sealReady(u, now)) throw new RuleError('Zamanı gelmeden açılmaz.');
  const reminder = u.reminder && u.reminder.state === 'scheduled' ? { ...u.reminder, state: 'cancelled' as const } : u.reminder;
  return { ...u, state: 'kept', sealedUntil: null, openedAt: now, reminder, updatedAt: now };
}

export function remind(u: Unsaid, at: number, now: number): Unsaid {
  if (at <= now) throw new RuleError('Geçmiş bir zaman seçilemez.');
  if (isSealed(u) && at < (u.sealedUntil ?? 0)) throw new RuleError('Mühürlüyken yalnızca açılış zamanına hatırlatma kurulabilir.');
  const base = u.state === 'draft' ? keep(u, now) : u;
  return { ...base, reminder: { at, state: 'scheduled' }, updatedAt: now };
}
export const cancelReminder = (u: Unsaid, now: number): Unsaid => (u.reminder ? { ...u, reminder: { ...u.reminder, state: 'cancelled' }, updatedAt: now } : u);
/** Reminders whose time has come flip to "fired"; returns the changed ones. */
export function dueReminders(list: Unsaid[], now: number): Unsaid[] {
  return list.filter(u => u.reminder?.state === 'scheduled' && now >= u.reminder.at).map(u => ({ ...u, reminder: { ...u.reminder!, state: 'fired' as const } }));
}

/** every asset file still used by any Unsaid (drafts and all versions) */
export function usedAssets(list: Unsaid[]): Set<string> {
  const s = new Set<string>();
  for (const u of list) for (const b of [...(u.draft ?? []), ...u.versions.flatMap(v => v.blocks)]) if (b.assetId) s.add(b.assetId);
  return s;
}

/** "Kopyasını oluştur": a new draft with the same content, nowhere sent */
export function duplicate(u: Unsaid, app: AppState, now: number): { u: Unsaid; app: AppState } {
  const r = newUnsaid(app, now);
  return { u: withDraft(r.u, blocksOf(u).map(b => ({ ...b, id: uid() })), now), app: r.app };
}

/* ---------- notes ---------- */
export function addReflection(u: Unsaid, text: string, now: number): Unsaid {
  if (!canSeeContent(u)) throw new RuleError('Mühürlüyken not eklenemez.');
  const t = text.trim();
  if (!t) throw new RuleError('Önce bir şey yaz.');
  const r: Reflection = { id: uid(), versionSeq: curVersion(u)?.seq ?? 1, createdAt: now, text: t };
  return { ...u, reflections: [...u.reflections, r], updatedAt: now };
}
export const removeReflection = (u: Unsaid, rid: string, now: number): Unsaid => ({ ...u, reflections: u.reflections.filter(r => r.id !== rid), updatedAt: now });

/* ---------- Gökyüzü (anonymous) ---------- */
/** Names, e-mails, links, handles and phone numbers never leave you. */
export function redact(t: string): string {
  return t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[gizlendi]')
    .replace(/https?:\/\/\S+|www\.\S+/gi, '[gizlendi]')
    .replace(/@\w{2,}/g, '[gizlendi]')
    .replace(/(\+?\d[\d\s-]{8,}\d)/g, '[gizlendi]');
}
export function publish(u: Unsaid, text: string, now: number): Unsaid {
  if (u.state === 'draft') u = keep(u, now);
  if (isSealed(u)) throw new RuleError('Mühürlüyken gökyüzüne bırakılamaz.');
  const t = redact(text).trim();
  if (!t) throw new RuleError('Gökyüzüne yalnızca yazı bırakılabilir.');
  const p: Public = { state: 'pending', text: t, at: now, versionSeq: curVersion(u).seq };
  return { ...u, public: p, updatedAt: now };
}
export const setPublicState = (u: Unsaid, state: Public['state'], now: number): Unsaid =>
  u.public ? { ...u, public: { ...u.public, state, ...(state === 'published' ? { publishedAt: now } : {}) }, updatedAt: now } : u;

/* ---------- Birine gönder ---------- */
export const deliverAt = (g: Grant) => g.deliverAt || g.createdAt;
export function grantState(g: Grant, now: number): GrantView {
  if (g.state === 'revoked') return 'revoked';
  if (g.expiry && now >= g.expiry) return 'expired';
  if (now < deliverAt(g)) return 'queued';
  if (now < g.openAt) return 'scheduled';
  return 'available';
}
export const GRANT_LABEL: Record<GrantView, string> = { queued: 'Yolda', scheduled: 'Ulaştı · kilitli', available: 'Açılabilir', revoked: 'İptal edildi', expired: 'Süresi doldu' };
export const activeGrants = (u: Unsaid, now: number) => u.shares.filter(g => ['queued', 'scheduled', 'available'].includes(grantState(g, now)));
export function addGrant(u: Unsaid, g: Omit<Grant, 'id' | 'state' | 'createdAt' | 'code'>, now: number): { u: Unsaid; g: Grant } {
  if (u.state === 'draft') u = keep(u, now);
  const grant: Grant = { ...g, recipient: g.recipient.trim(), id: uid(), state: 'active', createdAt: now, code: String(100000 + Math.floor(Math.random() * 900000)) };
  return { u: { ...u, shares: [...u.shares, grant], updatedAt: now }, g: grant };
}
export const revokeGrant = (u: Unsaid, gid: string, now: number): Unsaid => ({ ...u, shares: u.shares.map(g => (g.id === gid ? { ...g, state: 'revoked' as const, revokedAt: now } : g)), updatedAt: now });

/* ---------- gentle things ---------- */
/** A private, gentle support note on the decision screen; nothing is sent anywhere. */
export const RISK = /(intihar|kendimi öldür|ölmek istiyorum|yaşamak istemiyorum|kendime zarar|canıma kıy)/i;
export const needsSupport = (text: string): boolean => RISK.test(text);

export const PROMPTS = [
  'Bugün seni gülümseten küçük şey neydi?', 'Kime teşekkür etmeyi unuttun?', 'Kimseye anlatmadığın bir gurur anın var mı?',
  'Şu an seni en çok ne korkutuyor?', 'Bir yıl sonra kendine ne söylemek istersin?', 'En son ne zaman kendini hafif hissettin?',
  'Özlediğin bir ses, koku ya da yer?', 'Birinden duymak istediğin cümle ne?', 'Bugün neyi bırakmaya hazırsın?',
  'Çocukken duymak isteyip duyamadığın şey neydi?', 'Son zamanlarda fikrini değiştiren bir şey oldu mu?', 'Kimseye anlatmadığın küçük bir sevinç?',
  'Ertelediğin bir özür var mı?', 'Bugün kendine nasıl davrandın?',
];
export const dayKey = (now: number) => Math.floor(now / DAY);
export const todayPrompt = (now: number): string => PROMPTS[dayKey(now) % PROMPTS.length];

/* ---------- app state ---------- */
export const defaultApp = (): AppState => ({
  v: 1, onboarded: false, seq: 0, settings: { photoPreviews: false, sound: true, lock: false, notes: true }, clockOffset: 0,
  human: { introSeen: false, felt: [], hidden: [], round: [], idx: 0, seen: [], theme: 'all', lights: {}, slots: {}, newIds: [], lastVisit: 0, cam: null },
  camera: null, view: 'board', hintSeen: false, promptDay: null, plus: false, notified: [], hiddenNotes: [],
});

/** Brings a stored app state up to the current shape (missing keys get defaults). */
export function upgradeApp(raw: unknown): AppState {
  const d = defaultApp(); const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<AppState>;
  return { ...d, ...r, v: 1, settings: { ...d.settings, ...(r.settings ?? {}) }, human: { ...d.human, ...(r.human ?? {}) } };
}

/**
 * Brings an Unsaid saved by an earlier build up to the v3 shape, without losing anything:
 * notes -> reflections, reminderAt -> reminder, assetUri -> assetId, missing ids, a place in the spiral.
 */
export function upgradeUnsaid(raw: any, slot: number): Unsaid {
  const block = (b: any): Block => {
    // keep everything a block has (strokes, aspect, …); only rename the old fields
    const { assetUri, durationSec, ...rest } = b;
    const out: Block = { ...rest, id: b.id ?? uid(), type: b.type ?? 'text' };
    if (!out.assetId && assetUri) out.assetId = assetUri;
    if (out.duration === undefined && durationSec) out.duration = durationSec;
    return out;
  };
  const versions = (raw.versions ?? []).map((v: any, i: number) => ({ id: v.id ?? uid(), seq: v.seq ?? i + 1, createdAt: v.createdAt ?? raw.createdAt ?? 0, blocks: (v.blocks ?? []).map(block) }));
  const firstSeq = versions.length ? versions[versions.length - 1].seq : 1;
  const reflections: Reflection[] = raw.reflections ?? (raw.notes ?? []).map((n: any) => ({ id: n.id ?? uid(), versionSeq: firstSeq, createdAt: n.createdAt ?? 0, text: n.text ?? '' }));
  const reminder = raw.reminder !== undefined ? raw.reminder : raw.reminderAt ? { at: raw.reminderAt, state: 'scheduled' } : null;
  const u: Unsaid = {
    ...raw,
    id: raw.id ?? uid(), state: raw.state ?? 'draft',
    draft: raw.draft ? raw.draft.map(block) : raw.state === 'draft' ? [] : null,
    versions, reflections, shares: raw.shares ?? [], reminder, public: raw.public ?? null,
    hue: typeof raw.hue === 'number' ? raw.hue : hash(String(raw.id)) % HUE_COUNT,
    createdAt: raw.createdAt ?? 0, updatedAt: raw.updatedAt ?? raw.createdAt ?? 0,
    pos: raw.pos ?? spiralPos(slot),
  };
  delete (u as any).notes; delete (u as any).reminderAt;
  if (u.state === 'sealed' && !u.sealedAt) u.sealedAt = u.updatedAt;
  return u;
}
