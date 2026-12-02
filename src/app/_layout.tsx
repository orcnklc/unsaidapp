import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider } from '../state/store';
import { C } from '../ui/theme';
import { applyLatestUpdate } from '../state/autoUpdate';

export default function RootLayout() {
  useEffect(() => { void applyLatestUpdate(); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaProvider>
        <StoreProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
            <Stack.Screen name="(tabs)" />
            {/* the writing sheet: your universe stays behind it */}
            <Stack.Screen name="compose" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 0.95], sheetGrabberVisible: true, sheetCornerRadius: 28, contentStyle: { backgroundColor: C.sheet } }} />
            <Stack.Screen name="decide/[id]" options={{ animation: 'fade' }} />
            <Stack.Screen name="unsaid/[id]" />
          </Stack>
        </StoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
