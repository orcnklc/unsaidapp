import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../state/store';
import type { Unsaid } from '../domain/types.ts';
import { KIND_LABEL, activeGrants, blocksOf, isSealed, kindOf, textOf, textOfBlocks } from '../domain/rules.ts';
import { fmtD } from '../domain/format.ts';
import { EntryList } from '../ui/EntryList';
import { Icon } from '../ui/Icon';
import { IconBtn, T, tick } from '../ui/kit';
import { C, F } from '../ui/theme';
import { useNoGalaxy } from '../ui/sky/SkyContext';

const FILTERS = [['all', 'Tümü'], ['draft', 'Taslak'], ['kept', 'Gizli'], ['sealed', 'Mühürlü'], ['shared', 'Gönderilen'], ['reminder', 'Hatırlatmalı']] as const;
type Filter = (typeof FILTERS)[number][0];
const low = (s: string) => s.toLocaleLowerCase('tr-TR');

function matches(u: Unsaid, q: string) {
  if (!q) return true;
  if (isSealed(u)) return 'mühürlü unsaid'.includes(q) || low(fmtD(u.sealedUntil ?? 0)).includes(q);
  const hay = [textOf(u), ...u.reflections.map(r => r.text), ...u.versions.map(v => textOfBlocks(v.blocks)), KIND_LABEL[kindOf(blocksOf(u))]].join(' ');
  return low(hay).includes(q);
}

/** Search your Unsaids: text, notes, every version; sealed ones only by their date. */
export default function Search() {
  useNoGalaxy();
  const { items, now: clock } = useStore();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filter>('all');
  const now = clock(), qq = low(q.trim());
  const list = items.filter(u => (f === 'all' || (f === 'shared' ? activeGrants(u, now).length > 0 : f === 'reminder' ? u.reminder?.state === 'scheduled' : u.state === f)) && matches(u, qq));
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconBtn name="back" label="Geri" onPress={() => router.back()} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderRadius: 999, backgroundColor: 'rgba(18,18,27,0.78)', borderWidth: 1, borderColor: C.line, paddingHorizontal: 16 }}>
          <Icon name="search" size={16} color={C.ink2} />
          <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Unsaid’lerinde ara" placeholderTextColor={C.ink3} accessibilityLabel="Unsaid’lerinde ara" returnKeyType="search"
            style={{ flex: 1, color: C.ink, fontSize: 16, fontFamily: F.regular, outlineWidth: 0 }} />
        </View>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10 }}>
          {FILTERS.map(([k, l]) => {
            const on = f === k;
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tick(); setF(k); }}
                style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center', backgroundColor: on ? C.white : C.fill1 }}>
                <T style={{ fontSize: 14, fontWeight: '500', color: on ? C.onWhite : C.ink2 }}>{l}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <EntryList list={list} now={now} onOpen={id => router.push(`/unsaid/${id}`)} empty={qq ? `“${q}” için sonuç yok.` : 'Burada henüz yok.'} top={0} bottom={40 + insets.bottom} />
    </View>
  );
}
