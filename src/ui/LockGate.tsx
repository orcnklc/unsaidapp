import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import * as LocalAuthentication from 'expo-local-authentication';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../state/store';
import { ui, useUI } from '../state/ui';
import { T } from './kit';
import { Pearl } from './Pearl';
import { HoldButton } from './Sheet';
import { feel } from './feel';
import { C } from './theme';

/** Asks the phone's own lock (Face ID, Touch ID or the passcode). true if there is nothing to ask with. */
export async function unlockWithDevice(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unsaid’i aç', cancelLabel: 'Vazgeç', disableDeviceFallback: false });
    if (r.success) return true;
    return r.error === 'passcode_not_set' || r.error === 'not_enrolled' || r.error === 'not_available';
  } catch { return true; }
}

/**
 * "Açılışta kilitle": when on, the app is covered the moment it leaves the screen (so the app
 * switcher shows nothing) and opens again only with Face ID / the passcode.
 */
export function LockGate() {
  const { ready, app } = useStore();
  const insets = useSafeAreaInsets();
  const on = !!app.settings.lock;
  // "unlocked" is what changes; locked = the lock is on and you have not opened it since the app came back
  const { unlocked } = useUI();
  const setUnlocked = (v: boolean) => ui.set({ unlocked: v });
  const [veil, setVeil] = useState(false);
  const asking = useRef(false);
  const locked = ready && on && !unlocked;

  const tryOpen = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    const ok = await unlockWithDevice();
    asking.current = false;
    if (ok) { feel('open'); setUnlocked(true); }
  }, []);

  // whenever the lock screen appears (cold start or coming back), Face ID is asked right away
  useEffect(() => { if (locked) { const t = setTimeout(() => void tryOpen(), 300); return () => clearTimeout(t); } }, [locked, tryOpen]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (!on) { setVeil(false); return; }
      if (s === 'inactive' || s === 'background') { setVeil(true); if (s === 'background') setUnlocked(false); }
      if (s === 'active') setVeil(false);
    });
    return () => sub.remove();
  }, [on]);

  if (veil && !locked) return <BlurView intensity={60} tint="dark" style={[StyleSheet.absoluteFill, { zIndex: 300 }]} />;
  if (!locked) return null;
  return (
    <Animated.View exiting={FadeOut.duration(300)} style={[StyleSheet.absoluteFill, { zIndex: 300, backgroundColor: C.bg, paddingTop: insets.top }]} accessibilityViewIsModal>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26 }}>
        <T style={{ fontSize: 44, fontWeight: '300', letterSpacing: 7 }}>unsaid.</T>
        <Pearl hue={0} size={96} sealed />
        <T style={{ color: C.ink2 }}>Yalnızca sen.</T>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 26 + insets.bottom, gap: 10 }}>
        <HoldButton label="Aç" icon="unlock" onDone={() => void tryOpen()} />
        <T style={{ fontSize: 13, color: C.ink3, textAlign: 'center' }}>Face ID ya da telefonunun şifresiyle açılır</T>
      </View>
    </Animated.View>
  );
}
