import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { addReflection } from '../../domain/rules.ts';
import { useFeedback } from '../../ui/feedback';
import { Btn, Chip, IconBtn, T } from '../../ui/kit';
import { EASE } from '../../ui/motion';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C, F } from '../../ui/theme';

/** "Not ekle": a note from today, next to the original, never changing it. */
export default function Reflect() {
  useNoGalaxy();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, update, now } = useStore();
  const { hud, toast } = useFeedback();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [text, setText] = useState('');
  const enter = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { enter.set(withTiming(1, { duration: 420, easing: EASE })); }, [enter]);
  const st = useAnimatedStyle(() => ({ opacity: enter.get(), transform: [{ translateX: (1 - enter.get()) * 34 }] }));
  const save = () => {
    const u = get(id); if (!u) return;
    if (!text.trim()) { toast('Önce bir şey yaz.'); return; }
    update(addReflection(u, text, now())); router.back(); hud('pen', 'Not eklendi');
  };
  return (
    <Animated.View style={[{ flex: 1, paddingTop: insets.top }, st]}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="back" label="Geri" onPress={() => router.back()} />
        <View style={{ flex: 1, alignItems: 'center' }}><Chip center icon="pen" label="Not" /></View>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, gap: 22 }} keyboardShouldPersistTaps="handled">
          <T style={{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6 }}>Bugün</T>
          <TextInput autoFocus multiline value={text} onChangeText={setText} placeholder="Şimdi buna nasıl bakıyorsun?" placeholderTextColor={C.ink3} accessibilityLabel="Notun"
            style={{ minHeight: 160, borderRadius: 12, backgroundColor: C.fill1, padding: 16, color: C.ink, fontSize: 16, fontFamily: F.regular, textAlignVertical: 'top', outlineWidth: 0 } as object} />
        </ScrollView>
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14 + insets.bottom }}>
          <Btn title="Notu kaydet" onPress={save} />
        </View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}
