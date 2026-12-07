// Short-lived screen state that v3 kept in its UI object (not saved): which star just landed,
// whether the "Gökyüzüne de bırak" switch is on, when the daily prompt may show again.
import { useSyncExternalStore } from 'react';

export type UIState = {
  /** the star that just landed in your universe (drop + ring) */
  settleId: string | null;
  /** the daily prompt stays quiet for a while after a decision */
  quietUntil: number;
  /** the switch on the decision screen */
  dec: { id: string; pub: boolean; theme?: string } | null;
  /** you opened the lock (Face ID) since the app last came to the front */
  unlocked: boolean;
  /** Zaman yolculuğu: looking at a past month's sky */
  past: { key: string; label: string } | null;
  /** an Unsaid you just let go: the sky opens on its star */
  skyTo: string | null;
  /** the last one you let go: its star shows even while your own stars are hidden */
  letGo: string | null;
  /** you just stepped out of your own universe: the sky opens close on its cluster and pulls back */
  fromMine: boolean;
  /** you just dove into your cluster from the sky: your galaxy opens far and comes close */
  intoMine: boolean;
  /** the cluster you are in or looking at in the sky: words written from there land there */
  skyHere: string | null;
};
let state: UIState = { settleId: null, quietUntil: 0, dec: null, unlocked: false, past: null, skyTo: null, letGo: null, fromMine: false, intoMine: false, skyHere: null };
const subs = new Set<() => void>();

export const ui = {
  get: () => state,
  set(p: Partial<UIState>) { state = { ...state, ...p }; subs.forEach(f => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export function useUI(): UIState { return useSyncExternalStore(ui.subscribe, ui.get, ui.get); }
