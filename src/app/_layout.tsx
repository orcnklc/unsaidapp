import { useEffect } from 'react';
import { View } from 'react-native';
import { DarkTheme, Stack, ThemeProvider, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useFonts, Manrope_300Light, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../state/store';
import { SyncProvider } from '../state/sync';
import { applyLatestUpdate, watchForUpdates } from '../state/autoUpdate';
import { Sky } from '../ui/sky/Sky';
import { SkyProvider } from '../ui/sky/SkyContext';
import { C } from '../ui/theme';
import { FeedbackProvider } from '../ui/feedback';
import { FXProvider } from '../ui/fx';
import { BannerHost } from '../ui/Banner';
import { LockGate } from '../ui/LockGate';
import { PortalHost } from '../ui/Portal';
import { setSoundOn } from '../ui/feel';

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent' } };

export default function RootLayout() {
  useEffect(() => { void applyLatestUpdate(); void SystemUI.setBackgroundColorAsync(C.bg).catch(() => {}); return watchForUpdates(); }, []);
  const [fonts] = useFonts({ Manrope_300Light, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold });
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaProvider>
        <SkyProvider>
          <StoreProvider>
          <SyncProvider>
            <StatusBar style="light" />
            {/* one sky behind every screen; screens are see-through */}
            <Sky />
            <ThemeProvider value={theme}>
            <FeedbackProvider>
            <FXProvider>
            {fonts ? (
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
                <Stack.Screen name="(tabs)" />
                {/* the writing sheet: your universe stays behind it */}
                <Stack.Screen name="compose" options={{ presentation: 'containedTransparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
                <Stack.Screen name="decide/[id]" options={{ animation: 'none' }} />
                <Stack.Screen name="unsaid/[id]" options={{ animation: 'none' }} />
                <Stack.Screen name="write/[id]" options={{ animation: 'none' }} />
                <Stack.Screen name="reflect/[id]" options={{ animation: 'none' }} />
                <Stack.Screen name="search" />
                <Stack.Screen name="public/[id]" options={{ animation: 'none' }} />
                <Stack.Screen name="share/[id]" options={{ animation: 'none' }} />
                <Stack.Screen name="grant/[id]" options={{ animation: 'none' }} />
                <Stack.Screen name="recip/[id]" options={{ animation: 'fade' }} />
                <Stack.Screen name="felt" />
                <Stack.Screen name="travel" />
                <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
              </Stack>
            ) : <View style={{ flex: 1 }} />}
            {fonts && <PortalHost />}
            {fonts && <BannerHost />}
            {fonts && <Gates />}
            <LockGate />
            </FXProvider>
            </FeedbackProvider>
            </ThemeProvider>
          </SyncProvider>
          </StoreProvider>
        </SkyProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** First run shows the walkthrough; the sound setting follows the app state. */
function Gates() {
  const { ready, app } = useStore();
  useEffect(() => { setSoundOn(app.settings.sound !== false); }, [app.settings.sound]);
  useEffect(() => { if (ready && !app.onboarded) router.replace('/onboarding'); }, [ready, app.onboarded]);
  return null;
}
