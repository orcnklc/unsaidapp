// Pure product rules. No React, no storage: everything here is unit-tested.
import type { Block, Unsaid } from './types.ts';

export const DAY = 86_400_000;

export const uid = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const nonEmpty = (b: Block): boolean => (b.type === 'text' ? !!b.text?.trim() : !!b.assetUri);

export function newUnsaid(now: number, blocks: Block[]): Unsaid {
  return { id: uid(), createdAt: now, updatedAt: now, state: 'draft', draft: blocks.filter(nonEmpty), versions: [], sealedUntil: null, reminderAt: null, notes: [], hue: Math.floor(Math.random() * 6) };
}

export const current = (u: Unsaid) => u.versions[u.versions.length - 1];
export const blocksOf = (u: Unsaid): Block[] => (u.state === 'draft' ? u.draft ?? [] : current(u)?.blocks ?? []);
export const textOf = (u: Unsaid): string => blocksOf(u).filter(b => b.type === 'text').map(b => b.text ?? '').join('\n').trim();

export const isSealed = (u: Unsaid): boolean => u.state === 'sealed';
export const sealReady = (u: Unsaid, now: number): boolean => isSealed(u) && u.sealedUntil !== null && now >= u.sealedUntil;
export const canSeeContent = (u: Unsaid): boolean => !isSealed(u);
export const canEdit = (u: Unsaid): boolean => !isSealed(u);

export class RuleError extends Error {}

/** Draft -> kept: freezes the original as version 1. */
export function keep(u: Unsaid, now: number): Unsaid {
  if (u.state !== 'draft') return u;
  const blocks = (u.draft ?? []).filter(nonEmpty);
  if (!blocks.length) throw new RuleError('Boş bir Unsaid saklanamaz.');
  return { ...u, state: 'kept', draft: null, versions: [{ seq: 1, createdAt: now, blocks }], updatedAt: now };
}

/** Editing never touches the original: it appends a version. */
export function addVersion(u: Unsaid, blocks: Block[], now: number): Unsaid {
  if (!canEdit(u)) throw new RuleError('Mühürlüyken düzenlenemez.');
  if (u.state === 'draft') return { ...u, draft: blocks.filter(nonEmpty), updatedAt: now };
  const clean = blocks.filter(nonEmpty);
  if (!clean.length) throw new RuleError('Boş bir sürüm olmaz.');
  return { ...u, versions: [...u.versions, { seq: current(u).seq + 1, createdAt: now, blocks: clean }], updatedAt: now };
}

/** Seal until `until`. A seal can only move forward, never earlier, and never into the past. */
export function seal(u: Unsaid, until: number, now: number): Unsaid {
  if (until <= now) throw new RuleError('Geçmiş bir zaman seçilemez.');
  if (isSealed(u) && u.sealedUntil !== null && until <= u.sealedUntil) throw new RuleError('Mühür yalnızca ileri alınabilir.');
  const kept = u.state === 'draft' ? keep(u, now) : u;
  return { ...kept, state: 'sealed', sealedUntil: until, updatedAt: now };
}

/** Opening is only possible once the time has come. */
export function open(u: Unsaid, now: number): Unsaid {
  if (!isSealed(u)) return u;
  if (!sealReady(u, now)) throw new RuleError('Zamanı gelmeden açılmaz.');
  return { ...u, state: 'kept', sealedUntil: null, updatedAt: now };
}

export function remind(u: Unsaid, at: number, now: number): Unsaid {
  if (at <= now) throw new RuleError('Geçmiş bir zaman seçilemez.');
  return { ...u, reminderAt: at, updatedAt: now };
}

export function addNote(u: Unsaid, text: string, now: number): Unsaid {
  if (!canSeeContent(u)) throw new RuleError('Mühürlüyken not eklenemez.');
  const t = text.trim();
  if (!t) throw new RuleError('Boş not olmaz.');
  return { ...u, notes: [...u.notes, { id: uid(), createdAt: now, text: t }], updatedAt: now };
}

/** A private, gentle support note on the decision screen; nothing is sent anywhere. */
export const RISK = /(intihar|kendimi öldür|ölmek istiyorum|yaşamak istemiyorum|kendime zarar|canıma kıy)/i;
export const needsSupport = (text: string): boolean => RISK.test(text);

const PROMPTS = ['Ertelediğin bir özür var mı?', 'Kimseye söylemediğin bir sevinç?', 'Birinden duymak istediğin cümle ne?', 'Bugün neyi bırakmaya hazırsın?', 'Son zamanlarda fikrini değiştiren bir şey oldu mu?', 'Özlediğin bir koku ya da yer?'];
export const todayPrompt = (now: number): string => PROMPTS[Math.floor(now / DAY) % PROMPTS.length];
