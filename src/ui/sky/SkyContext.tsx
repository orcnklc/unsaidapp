import { createContext, useContext, type ReactNode } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import type { Galaxy } from './engine';

// Screens steer the one sky behind the app: where the camera looks, which galaxy glows, a burst of speed.
export type SkyCtl = {
  cam: SharedValue<{ x: number; y: number; z: number }>;
  galaxy: SharedValue<Galaxy | null>;
  warp: SharedValue<number>;
};
const Ctx = createContext<SkyCtl | null>(null);

export function SkyProvider({ children }: { children: ReactNode }) {
  const cam = useSharedValue({ x: 0, y: 0, z: 1 });
  const galaxy = useSharedValue<Galaxy | null>(null);
  const warp = useSharedValue(0);
  return <Ctx.Provider value={{ cam, galaxy, warp }}>{children}</Ctx.Provider>;
}

export function useSky(): SkyCtl {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSky outside SkyProvider');
  return c;
}
