import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../state/store';
import { LIGHT_LABEL, THEME_LABEL, isSample, myLight, oneLine, receivedLights, receivedNotes, thoughtById, twinOf } from '../domain/human.ts';
import { useSync } from '../state/sync';
import { useFeedback } from '../ui/feedback';
import { Chip, IconBtn, Seg, T, Void, tick } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { LightChip, NoteRow } from '../ui/human/ThoughtCard';
import { useNoGalaxy } from '../ui/sky/SkyContext';
import { C } from '../ui/theme';

/** İzlerin: what reached you (lights and "Bende de" words) and what you understood. Only you see this. */
export default function Felt() {
  useNoGalaxy();
  const { tab: tab0 } = useLocalSearchParams<{ tab?: 'in' | 'out' | 'read' }>();
  const { items, app, setApp, now } = useStore();
  const { toast } = useFeedback();
  const insets = useSafeAreaInsets();
  // the ones something reached come first, so "Biri, seni anladı." leads straight to them
  const mine = items.filter(e => e.public && ['pending', 'published'].includes(e.public.state))
    .sort((a, b) => (receivedLights(b, now()).length ? 1 : 0) - (receivedLights(a, now()).length ? 1 : 0) || (b.public!.at || 0) - (a.public!.at || 0));
  const lit = Object.keys(app.human.lights).filter(id => !app.human.hidden.includes(id)).map(id => thoughtById(id)).filter(h => !!h);
  const [tab, setTab] = useState<'in' | 'out' | 'read'>(tab0 ?? (mine.length ? 'in' : 'out'));
  // what you read in the sky, newest first: a read star never comes back, so here is where you find it again
  const read = [...app.human.seen].reverse().filter(id => !app.human.hidden.includes(id)).map(id => thoughtById(id)).filter(h => !!h).slice(0, 40);
  const { queue } = useSync();
  const lightUp = (id: string) => { queue({ k: 'light', id, kind: 'anliyorum' }); lightLocal(id); };
  const unlight = (id: string) => { queue({ k: 'unlight', id }); unlightLocal(id); };
  const lightLocal = (id: string) => setApp(a => ({ ...a, human: { ...a.human, lights: { ...a.human.lights, [id]: 'anliyorum' }, felt: a.human.felt.includes(id) ? a.human.felt : [...a.human.felt, id] } }));
  const unlightLocal = (id: string) => setApp(a => { const lights = { ...a.human.lights }; delete lights[id]; return { ...a, human: { ...a.human, lights, felt: a.human.felt.filter(x => x !== id) } }; });
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="back" label="Geri" onPress={() => router.back()} />
        <View style={{ flex: 1, alignItems: 'center' }}><Chip center icon="lock" label="Yalnızca sen" /></View>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 + insets.bottom, gap: 22 }}>
        <T accessibilityRole="header" style={{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6 }}>İzlerin</T>
        <Seg label="İzler" value={tab} onChange={setTab} full options={[{ k: 'in', label: 'Sana gelenler' }, { k: 'out', label: 'Anladıkların' }, { k: 'read', label: 'Okudukların' }]} />
        {tab === 'read' ? (read.length ? read.map(h => {
          const tw = twinOf(items, h.id), l = myLight(app, h.id);
          return (
            <View key={h.id} style={{ backgroundColor: C.fill1, borderRadius: 18, padding: 18, gap: 10 }}>
              <T style={{ fontSize: 11, letterSpacing: 1.54, color: C.ink3, fontWeight: '600' }}>{(THEME_LABEL[h.th ?? ''] ?? '').toLocaleUpperCase('tr-TR') + (isSample(h) ? ' · ÖRNEK' : '')}</T>
              <T style={{ fontSize: 20, lineHeight: 26, fontWeight: '500' }}>{h.t}</T>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
                {l ? <LightChip label={LIGHT_LABEL[l]} /> : <Small icon="sun" label="Anlıyorum" onPress={() => { lightUp(h.id); toast('Işığın bırakıldı.'); }} />}
                {tw ? <Small icon="twin" hi label="Seninki" onPress={() => router.push({ pathname: '/unsaid/[id]', params: { id: tw.id } })} />
                  : <Small icon="twin" hi label="Bende de" onPress={() => router.push({ pathname: '/write/[id]', params: { id: 'new', mode: 'echo', h: h.id } })} />}
              </View>
            </View>
          );
        }) : <Empty text="Gökyüzünde okuduklarını burada yeniden bulursun." />)
          : tab === 'in' ? (mine.length ? mine.map(e => {
          const rl = receivedLights(e, now());
          return (
            <View key={e.id} style={{ backgroundColor: C.fill1, borderRadius: 18, padding: 18, gap: 10 }}>
              <T style={{ fontSize: 19, lineHeight: 25, fontWeight: '500' }}>{oneLine(e.public!.text)}</T>
              {e.public!.state === 'pending' ? <Chip tone="sand" label="Kontrolde" />
                : rl.length ? (
                  <>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{rl.map(k => <LightChip key={k} label={LIGHT_LABEL[k]} />)}</View>
                    {receivedNotes(e, app, now()).map(n => <NoteRow key={n.id} t={n.t} onHide={() => { setApp(a => ({ ...a, hiddenNotes: [...a.hiddenNotes, n.id] })); toast('Gizlendi.'); }} />)}
                  </>
                ) : <T style={{ fontSize: 13, color: C.ink3 }}>Henüz bir şey gelmedi. Işıklar saat başı toplu gelir.</T>}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}><Small label="Aç" onPress={() => router.push({ pathname: '/unsaid/[id]', params: { id: e.id } })} /></View>
            </View>
          );
        }) : <Empty text="Gökyüzüne bir şey bırakınca, gelenler burada görünür." />)
          : (lit.length ? lit.map(h => {
            const tw = twinOf(items, h.id);
            return (
              <View key={h.id} style={{ backgroundColor: C.fill1, borderRadius: 18, padding: 18, gap: 10 }}>
                <T style={{ fontSize: 20, lineHeight: 26, fontWeight: '500' }}>{h.t}</T>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
                  <LightChip label={LIGHT_LABEL[myLight(app, h.id) ?? 'anliyorum']} />
                  {tw ? <Small icon="twin" hi label="Seninki" onPress={() => router.push({ pathname: '/unsaid/[id]', params: { id: tw.id } })} />
                    : <Small icon="twin" hi label="Bende de" onPress={() => router.push({ pathname: '/write/[id]', params: { id: 'new', mode: 'echo', h: h.id } })} />}
                  <Small label="Geri al" onPress={() => unlight(h.id)} />
                </View>
              </View>
            );
          }) : <Empty />)}
      </ScrollView>
    </View>
  );
}
/** a small action; `hi` is the lit-up lavender of "Bende de" */
function Small({ icon, label, hi, onPress }: { icon?: 'twin' | 'sun'; label: string; hi?: boolean; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }} style={({ pressed }) => ({ minHeight: 38, paddingHorizontal: 14, borderRadius: 10, backgroundColor: hi ? 'rgba(190,180,255,0.14)' : C.fill1, borderWidth: hi ? 1 : 0, borderColor: 'rgba(200,190,255,0.45)', flexDirection: 'row', alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      {icon && <Icon name={icon} size={14} color={hi ? '#fff' : C.ink2} />}<T style={{ fontSize: 14, fontWeight: '500', color: hi ? '#fff' : C.ink2 }}>{label}</T>
    </Pressable>
  );
}
function Empty({ text }: { text?: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View pointerEvents="none" style={{ transform: [{ scale: 0.7 }] }}><Void onPress={() => {}} hideButton /></View>
      {!!text && <T style={{ color: C.ink2, textAlign: 'center' }}>{text}</T>}
    </View>
  );
}
