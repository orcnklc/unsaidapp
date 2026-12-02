// iPhone / Android: photos and voice recordings are copied into the app's private folder.
// Nothing leaves the phone; deleting an Unsaid deletes its files.
import { Directory, File, Paths } from 'expo-file-system';

const dir = () => { const d = new Directory(Paths.document, 'assets'); if (!d.exists) d.create({ intermediates: true }); return d; };
const newId = (ext: string) => `a_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-5)}.${ext}`;

export async function saveFromUri(uri: string, ext: string): Promise<string> {
  const id = newId(ext);
  new File(uri).copySync(new File(dir(), id));
  return id;
}
export async function saveBytes(bytes: Uint8Array, ext: string, _mime: string): Promise<string> {
  const id = newId(ext); const f = new File(dir(), id); f.create(); f.write(bytes); return id;
}
export function uriOf(id?: string): string | null {
  if (!id) return null;
  const f = new File(dir(), id);
  return f.exists ? f.uri : null;
}
export function removeUnused(used: Set<string>): void {
  try { for (const e of dir().list()) if (e instanceof File && !used.has(e.name)) e.delete(); } catch { /* best effort */ }
}
export function clearAssets(): void { try { const d = new Directory(Paths.document, 'assets'); if (d.exists) d.delete(); } catch {} }
