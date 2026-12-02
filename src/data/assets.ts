// Web build: attachments as data URLs in the browser's storage (the phone uses real files, assets.native.ts).
const KEY = 'unsaid.assets';
const ls = () => globalThis.localStorage;
const read = (): Record<string, string> => { try { return JSON.parse(ls()?.getItem(KEY) ?? '{}'); } catch { return {}; } };
const write = (m: Record<string, string>) => { try { ls()?.setItem(KEY, JSON.stringify(m)); } catch {} };
const newId = (ext: string) => `a_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-5)}.${ext}`;
const toDataUrl = (blob: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(blob); });

export async function saveFromUri(uri: string, ext: string): Promise<string> {
  const id = newId(ext); const blob = await (await fetch(uri)).blob();
  const m = read(); m[id] = await toDataUrl(blob); write(m); return id;
}
export async function saveBytes(bytes: Uint8Array, ext: string, mime: string): Promise<string> {
  const id = newId(ext); const m = read(); m[id] = await toDataUrl(new Blob([bytes as BlobPart], { type: mime })); write(m); return id;
}
export function uriOf(id?: string): string | null { return id ? read()[id] ?? null : null; }
export function removeUnused(used: Set<string>): void { const m = read(); let ch = false; for (const k of Object.keys(m)) if (!used.has(k)) { delete m[k]; ch = true; } if (ch) write(m); }
export function clearAssets(): void { try { ls()?.removeItem(KEY); } catch {} }
