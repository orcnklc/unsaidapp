// v3's feel(): every meaningful moment has a small sound and a matching touch.
import * as Haptics from 'expo-haptics';
import type { Sfx } from '../domain/synth.ts';
import { playSfx, preloadSfx } from './sfx';

let soundOn = true;
export function setSoundOn(on: boolean) { soundOn = on; if (on) preloadSfx(); }

const H = Haptics.ImpactFeedbackStyle, N = Haptics.NotificationFeedbackType;
const HAPTIC: Record<Sfx, () => Promise<void>> = {
  tick: () => Haptics.selectionAsync(),
  select: () => Haptics.selectionAsync(),
  pop: () => Haptics.impactAsync(H.Light),
  success: () => Haptics.notificationAsync(N.Success),
  seal: () => Haptics.impactAsync(H.Heavy),
  open: () => Haptics.notificationAsync(N.Success),
  light: () => Haptics.impactAsync(H.Soft),
  release: () => Haptics.notificationAsync(N.Warning),
  error: () => Haptics.notificationAsync(N.Error),
  whoosh: () => Haptics.impactAsync(H.Light),
  comet: () => Haptics.impactAsync(H.Soft),
};
export function feel(kind: Sfx) {
  if (soundOn) playSfx(kind);
  void HAPTIC[kind]().catch(() => {});
}
