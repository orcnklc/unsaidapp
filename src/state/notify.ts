// Web: no phone notifications; the in-app banner covers it.
import type { Unsaid } from '../domain/types.ts';
export async function syncNotifications(_list: Unsaid[], _now: number): Promise<void> {}
export async function askNotifyPermission(): Promise<boolean> { return false; }
export function onNotificationOpen(_cb: (id: string) => void): () => void { return () => {}; }
