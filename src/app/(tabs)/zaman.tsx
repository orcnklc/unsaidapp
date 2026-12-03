import { useEffect, useState } from 'react';
import { LIVE } from '../../config';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useStore } from '../../state/store';
import type { Unsaid } from '../../domain/types.ts';
import { DAY, KIND_LABEL, blocksOf, dayKey, deliverAt, entryLabel, grantState, isSealed, kindOf, sealReady, textOf } from '../../domain/rules.ts';
import { fmtDT } from '../../domain/format.ts';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { Chip, T, tick } from '../../ui/kit';
import { EASE } from '../../ui/motion';
import { Pearl } from '../../ui/Pearl';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';

/** v3's remaining-time words */
function fmtLeft(ms: number) {
  if (ms <= 0) return 'şimdi';
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600e3), m = Math.max(1, Math.floor((ms % 3600e3) / 60e3));
  if (d >= 1) return `${d} gün${h ? ' ' + h + ' sa' : ''}`;
  if (h >= 1) return `${h} sa ${m} dk`;
  return `${m} dk`;
}
function leftParts(ms: number): [number, string] { const d = Math.floor(ms / DAY), h = Math.floor(ms / 3600e3), m = Math.max(1, Math.ceil(ms / 60e3)); return d >= 1 ? [d, 'gün kaldı'] : h >= 1 ? [h, 'saat kaldı'] : [m, 'dk kaldı']; }
function agoLabel(ts: number, now: number) { const d = Math.floor((now - ts) / DAY); if (d >= 60) return Math.floor(d / 30) + ' ay önce'; if (d >= 14) return Math.floor(d / 7) + ' hafta önce'; return d + ' gün önce'; }

/** Zaman: what comes back to you, and what is on its way to others. */
export default function Zaman() {
  useNoGalaxy();
  const { items, now: clock } = useStore();
  const insets = useSafeAreaInsets();
  const [, tickNow] = useState(0);
  useEffect(() => { const iv = setInterval(() => tickNow(x => x + 1), 30000); return () => clearInterval(iv); }, []);
  const now = clock();
  const open = (id: string) => router.push({ pathname: '/unsaid/[id]', params: { id } });

  const ready = items.filter(u => sealReady(u, now));
  const waiting = items.filter(u => isSealed(u) && !sealReady(u, now)).sort((a, b) => (a.sealedUntil ?? 0) - (b.sealedUntil ?? 0));
  const rems = items.filter(u => u.reminder?.state === 'scheduled').sort((a, b) => a.reminder!.at - b.reminder!.at);
  const grants = items.flatMap(u => u.shares.filter(g => ['queued', 'scheduled'].includes(grantState(g, now))).map(g => {
    const q = grantState(g, now) === 'queued'; return { u, g, q, at: q ? deliverAt(g) : g.openAt };
  })).sort((a, b) => a.at - b.at);
  const old = items.filter(u => u.state === 'kept' && now - u.createdAt > 7 * DAY).sort((a, b) => a.createdAt - b.createdAt);
  const rv = old.length ? old[dayKey(now) % old.length] : null;
  let i = 0;

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, justifyContent: 'center' }}>
        <T accessibilityRole="header" style={{ fontSize: 28, fontWeight: '500', letterSpacing: -0.56 }}>Zaman</T>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}>
        <Group title="Sana dönecekler" sub="Mühürlediklerin ve hatırlatmaların">
          {ready.length > 0 && (
            <Sect title="AÇILMAYA HAZIR">
              {ready.map(u => (
                <Pressable key={u.id} accessibilityRole="button" accessibilityLabel="Zamanı geldi. Dokun ve aç." onPress={() => { tick(); open(u.id); }}
                  style={({ pressed }) => ({ alignItems: 'center', gap: 10, paddingVertical: 22, paddingHorizontal: 18, borderRadius: 22, backgroundColor: 'rgba(190,175,255,0.06)', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                  <Pearl hue={0} size={96} sealed ready />
                  <T style={{ fontSize: 22, fontWeight: '600', letterSpacing: -0.44 }}>Zamanı geldi</T>
                  <Chip tone="lav" icon="unlock" label="Dokun ve aç" />
                </Pressable>
              ))}
            </Sect>
          )}
          <Sect title="MÜHÜRLÜ">
            {waiting.length ? waiting.map(u => {
              const [n, unit] = leftParts((u.sealedUntil ?? now) - now);
              return (
                <Card key={u.id} i={i++} onPress={() => open(u.id)} label={`${u.future ? 'Gelecekteki sana' : 'Mühürlü Unsaid'}, ${n} ${unit}`}>
                  <Ring u={u} now={now} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T numberOfLines={1} style={{ fontSize: 17, fontWeight: '600', letterSpacing: -0.25 }}>{u.future ? 'Gelecekteki sana' : 'Mühürlü Unsaid'}</T>
                    <T style={{ fontSize: 13, color: C.ink2 }}>{`${fmtDT(u.sealedUntil ?? now)} açılır`}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T style={{ fontSize: 24, fontWeight: '700', letterSpacing: -1, lineHeight: 24 }}>{String(n)}</T>
                    <T style={{ fontSize: 11, fontWeight: '500', color: C.ink3, marginTop: 3 }}>{unit}</T>
                  </View>
                </Card>
              );
            }) : <T style={{ color: C.ink3, fontSize: 14, paddingVertical: 6, paddingHorizontal: 2 }}>Mühürlü bir şeyin yok.</T>}
          </Sect>
          {rems.length > 0 && (
            <Sect title="HATIRLATMALAR">
              {rems.map(u => (
                <Card key={u.id} i={i++} onPress={() => open(u.id)} label={`${entryLabel(u)}, ${fmtLeft(u.reminder!.at - now)}`}>
                  <Pearl hue={u.hue} size={44} sealed={isSealed(u)} draft={u.state === 'draft'} still />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T numberOfLines={1} style={{ fontSize: 17, fontWeight: '600', letterSpacing: -0.25 }}>{entryLabel(u)}</T>
                    <T style={{ fontSize: 13, color: C.ink2 }}>{fmtDT(u.reminder!.at)}</T>
                  </View>
                  <T style={{ fontSize: 15, fontWeight: '700', letterSpacing: -0.6 }}>{fmtLeft(u.reminder!.at - now)}</T>
                </Card>
              ))}
            </Sect>
          )}
          <Sect>
            <Big icon="clock" title="Kendine yaz" sub="Gelecekteki sana, mühürlü" onPress={() => router.push({ pathname: '/write/[id]', params: { id: 'new', mode: 'future' } })} />
          </Sect>
        </Group>

        <Group title="Başkalarına gidecekler" sub={LIVE ? 'Yoldakiler ve açılmayı bekleyenler' : 'Yoldakiler ve açılmayı bekleyenler · demo'}>
          {grants.length ? (
            <Sect>
              {grants.map(({ u, g, q, at }) => (
                <Card key={g.id} i={i++} onPress={() => router.push({ pathname: '/grant/[id]', params: { id: u.id, g: g.id } })} label={`${g.recipient || 'Adsız alıcı'} için`}>
                  <Pearl hue={3} size={44} still />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T numberOfLines={1} style={{ fontSize: 17, fontWeight: '600', letterSpacing: -0.25 }}>{`${g.recipient || 'Adsız alıcı'} için`}</T>
                    <T style={{ fontSize: 13, color: C.ink2 }}>{`${fmtDT(at)} ${q ? 'ulaşır' : 'açılır'}`}</T>
                  </View>
                  <T style={{ fontSize: 15, fontWeight: '700', letterSpacing: -0.6 }}>{fmtLeft(at - now)}</T>
                </Card>
              ))}
            </Sect>
          ) : <T style={{ color: C.ink3, fontSize: 14, paddingVertical: 6, paddingHorizontal: 2 }}>Henüz kimseye bir şey göndermedin.</T>}
          <Sect>
            <Big icon="send" title="Birine yaz" sub="Şimdi ya da o gün ulaşsın" onPress={() => router.push({ pathname: '/write/[id]', params: { id: 'new', mode: 'to' } })} />
          </Sect>
        </Group>

        {rv && (
          <Sect title="GEÇMİŞTEN BİR UNSAID">
            <Rise i={i++}>
              <View style={{ padding: 16, borderRadius: 18, backgroundColor: C.fill1, gap: 10 }}>
                {textOf(rv) ? (
                  <T style={{ fontSize: 21, fontWeight: '500', letterSpacing: -0.42, lineHeight: 26 }}>
                    <T style={{ fontSize: 13, color: C.ink2 }}>{agoLabel(rv.createdAt, now) + ' '}</T>{`“${entryLabel(rv)}”`}
                  </T>
                ) : (
                  <View style={{ gap: 12 }}>
                    <T style={{ fontSize: 13, color: C.ink2 }}>{`${agoLabel(rv.createdAt, now)} bıraktığın bir ${KIND_LABEL[kindOf(blocksOf(rv))].toLocaleLowerCase('tr-TR')}`}</T>
                    <Pearl hue={rv.hue} size={46} still />
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                  <SmallPick icon="pen" label="Not ekle" onPress={() => router.push({ pathname: '/reflect/[id]', params: { id: rv.id } })} />
                  <SmallPick label="Aç" onPress={() => open(rv.id)} />
                </View>
              </View>
            </Rise>
          </Sect>
        )}
      </ScrollView>
    </View>
  );
}

function Group({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 4, marginBottom: 22, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 2, borderRadius: 26, backgroundColor: 'rgba(238,236,246,0.035)', borderWidth: 1, borderColor: C.line }}>
      <View style={{ gap: 2, marginBottom: 6 }}>
        <T style={{ fontSize: 20, fontWeight: '600', letterSpacing: -0.3 }}>{title}</T>
        <T style={{ fontSize: 13, color: C.ink3 }}>{sub}</T>
      </View>
      {children}
    </View>
  );
}
function Sect({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10, marginTop: 24 }}>
      {title && <T style={{ fontSize: 12, letterSpacing: 1.2, color: C.ink3, fontWeight: '600' }}>{title}</T>}
      {children}
    </View>
  );
}
function Rise({ i, children }: { i: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) p.set(withDelay(i * 50, withTiming(1, { duration: 500, easing: EASE }))); }, [i, reduce, p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 14 }] }));
  return <Animated.View style={st}>{children}</Animated.View>;
}
function Card({ i, onPress, label, children }: { i: number; onPress(): void; label: string; children: React.ReactNode }) {
  return (
    <Rise i={i}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress(); }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(12,12,19,0.94)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
        {children}
      </Pressable>
    </Rise>
  );
}
function Big({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, backgroundColor: C.fill1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={C.bg} /></View>
      <View>
        <T style={{ fontSize: 19, fontWeight: '600', letterSpacing: -0.38 }}>{title}</T>
        <T style={{ fontSize: 12.5, color: C.ink3, marginTop: 2 }}>{sub}</T>
      </View>
    </Pressable>
  );
}
function SmallPick({ icon, label, onPress }: { icon?: IconName; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }} style={({ pressed }) => ({ minHeight: 38, paddingHorizontal: 14, borderRadius: 10, backgroundColor: C.fill1, flexDirection: 'row', alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      {icon && <Icon name={icon} size={14} color={C.ink2} />}
      <T style={{ fontSize: 14, fontWeight: '500', color: C.ink2 }}>{label}</T>
    </Pressable>
  );
}
/** how much of the sealed time has passed, around the sealed pearl */
function Ring({ u, now }: { u: Unsaid; now: number }) {
  const from = u.sealedAt || u.createdAt, total = Math.max(1, (u.sealedUntil ?? now) - from);
  const frac = Math.min(1, Math.max(0, (now - from) / total)), Cc = 2 * Math.PI * 28;
  return (
    <View style={{ width: 62, height: 62, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={62} height={62} viewBox="0 0 62 62" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={31} cy={31} r={28} fill="none" stroke={C.line} strokeWidth={3} />
        <Circle cx={31} cy={31} r={28} fill="none" stroke="#9C86F5" strokeWidth={3} strokeLinecap="round" strokeDasharray={[Cc * frac, Cc]} />
      </Svg>
      <Pearl hue={0} size={44} sealed still />
    </View>
  );
}
