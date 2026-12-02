import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useStore } from '../state/store';
import { todayPrompt, uid } from '../domain/rules.ts';
import { C, R } from '../ui/theme';

/** The writing sheet: only close and Bitti above the text. Where it goes is decided after. */
export default function Compose() {
  const { createDraft, now } = useStore();
  const { prompt } = useLocalSearchParams<{ prompt?: string }>();
  const draft = () => createDraft([{ id: uid(), type: 'text', text }], prompt ? { prompt } : {});
  const [text, setText] = useState('');
  const empty = !text.trim();
  const done = () => { if (empty) return; const u = draft(); router.replace(`/decide/${u.id}`); };
  const close = () => { if (!empty) draft(); router.back(); };
  return (
    <View style={{ flex: 1, backgroundColor: C.sheet, paddingHorizontal: 18, paddingTop: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48 }}>
        <Pressable accessibilityLabel={empty ? 'Kapat' : 'Taslak olarak kapat'} onPress={close} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: C.ink2, fontSize: 18 }}>✕</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: empty }} disabled={empty} onPress={done} style={{ height: 40, paddingHorizontal: 20, borderRadius: R.pill, backgroundColor: C.white, opacity: empty ? 0.28 : 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#0B0B12', fontWeight: '600', fontSize: 15 }}>Bitti</Text>
        </Pressable>
      </View>
      {!!prompt && <Text style={{ color: C.ink2, fontSize: 15, marginTop: 6 }}>{prompt}</Text>}
      <TextInput autoFocus multiline value={text} onChangeText={setText} placeholder={prompt ? 'Aklına gelen ilk şey…' : todayPrompt(now())} placeholderTextColor="rgba(255,255,255,0.32)"
        style={{ flex: 1, color: C.ink, fontSize: 21, lineHeight: 29, textAlignVertical: 'top', paddingTop: 12, outlineWidth: 0 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', paddingVertical: 10 }}>
        <Text style={{ color: C.ink3, fontSize: 12 }}>● Yalnızca sen</Text>
      </View>
    </View>
  );
}
