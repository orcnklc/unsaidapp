import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { GestureDetector, usePinchGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useStore } from '../../state/store';
import { ui } from '../../state/ui';
import type { Unsaid } from '../../domain/types.ts';
import {
  GRANT_LABEL, activeGrants, blocksEmpty, cancelReminder, crack, curVersion, duplicate, entryLabel, grantState, isSealed, keep, nonEmpty, removeReflection, sealReady, setPublicState,
} from '../../domain/rules.ts';
import { fmtD, fmtDT, fmtLong, fmtShort, up } from '../../domain/format.ts';
import { track } from '../../net/usage';
import { useFeedback } from '../../ui/feedback';
import { useFX } from '../../ui/fx';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { Btn, Chip, Eyebrow, IconBtn, Opt, T, tick } from '../../ui/kit';
import { EASE, SPRING } from '../../ui/motion';
import { feel } from '../../ui/feel';
import { Pearl } from '../../ui/Pearl';
import { BlocksView } from '../../ui/media/Blocks';
import { LIGHT_LABEL, REGION_NAME, THEME_LABEL, findThought, receivedLights, receivedNotes } from '../../domain/human.ts';
import { LIVE } from '../../config';
import { LightChip, NoteRow } from '../../ui/human/ThoughtCard';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { DeleteSheet } from '../../ui/sheets/DeleteSheet';
import { RemindSheet } from '../../ui/sheets/RemindSheet';
import { SealSheet } from '../../ui/sheets/SealSheet';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';

const PUB_LABEL = { pending: 'İncelemede', published: 'Yayında', rejected: 'Reddedildi', withdrawn: 'Geri çekildi' } as const;
type SheetName = null | 'menu' | 'seal' | 'remind' | 'del' | 'withdraw' | { reflDel: string };

/** One Unsaid: what you wrote, its versions and notes on a timeline, and what you can do with it. */
export default function Detail() {
  useNoGalaxy();
  const { id, via, seal: sealParam } = useLocalSearchParams<{ id: string; via?: string; seal?: '1d' | '7d' | '30d' }>();
  const { get, update, updateMany, remove, restore, app, setApp, items, now: clock } = useStore();
  const { hud, toast } = useFeedback();
  const fx = useFX();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const u = get(id);
  const now = clock();
  const [ver, setVer] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetName>(sealParam ? 'seal' : null);
  const [anim, setAnim] = useState<null | 'reveal' | 'closing'>(null);
  const gone = useRef(false);
  const [cracking, setCracking] = useState(false);
  const pearlRef = useRef<ComponentRef<typeof View>>(null);

  /* ---------- arriving: bloom in from the dive (board) or slide in (list) ---------- */
  const enter = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { enter.set(withTiming(1, { duration: via === 'board' ? 500 : 420, easing: EASE })); }, [enter, via]);

  /* ---------- pinch in to fall back into your universe ---------- */
  const k = useSharedValue(1);
  const leave = () => {
    if (!u) return;
    gone.current = true;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const z = app.camera?.z ?? 1;
    setApp(a => ({ ...a, camera: { z, x: W / 2 - u.pos.x * z, y: H * 0.55 - u.pos.y * z } }));
    ui.set({ settleId: u.id });
    router.dismissTo('/');
  };
  const pinch = usePinchGesture({
    onUpdate: e => { 'worklet'; k.set(Math.min(1.05, Math.max(0.45, e.scale))); },
    onDeactivate: () => {
      'worklet';
      if (k.get() < 0.78) { k.set(withTiming(0.35, { duration: 280, easing: Easing.bezier(0.5, 0, 0.75, 0) })); runOnJS(leave)(); }
      else k.set(withTiming(1, { duration: 350, easing: SPRING }));
    },
  });
  const screen = useAnimatedStyle(() => {
    const e = enter.get(), kk = k.get();
    const push = via !== 'board';
    return {
      opacity: e * Math.min(1, Math.max(0, 0.4 + kk * 0.6)) * (kk < 0.4 ? 0 : 1),
      borderRadius: Math.round((1 - Math.min(1, kk)) * 160),
      overflow: 'hidden',
      transform: push ? [{ translateX: (1 - e) * 34 }, { scale: kk }] : [{ scale: (0.9 + 0.1 * e) * kk }],
    };
  });

  if (!u) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}><IconBtn name="back" label="Geri" onPress={() => router.back()} /></View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontSize: 30, fontWeight: '500' }}>Bu Unsaid artık yok.</T></View>
      </View>
    );
  }

  const sealed = isSealed(u), ready = sealReady(u, now), draft = u.state === 'draft';
  const cur = curVersion(u);
  const v = draft ? null : u.versions.find(x => x.seq === (ver ?? cur.seq)) ?? cur;
  const blocks = draft ? (u.draft ?? []) : v!.blocks;
  const inSky = !!u.public && ['pending', 'published'].includes(u.public.state);
  const toStar = () => { tick(); ui.set({ skyTo: u.id, letGo: u.id }); router.dismissTo('/'); setTimeout(() => router.navigate('/gokyuzu'), 30); };

  const top = (
    <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <IconBtn name="back" label="Geri" onPress={() => router.back()} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        {sealed ? <Chip tone="lav" icon="lock" label="Mühürlü" /> : draft ? <Chip tone="dashed" icon="edit" label="Taslak" />
          : inSky ? <Chip tone={u.public!.state === 'published' ? 'sage' : 'sand'} icon="globe" label={u.public!.state === 'published' ? 'Gökyüzünde · isimsiz' : 'Gökyüzüne gidiyor'} />
          : <Chip icon="lock" label="Gizli · yalnızca sen" />}
      </View>
      <IconBtn name="more" label="Diğer işlemler" onPress={() => setSheet('menu')} />
    </View>
  );

  /* ---------- actions ---------- */
  const edit = () => { tick(); router.push({ pathname: '/write/[id]', params: { id: u.id, mode: draft ? 'draft' : 'edit' } }); };
  const doCrack = () => {
    if (!ready) return;
    feel('open');
    const open = () => { update(crack(u, clock())); setAnim('reveal'); hud('unlock', 'Açıldı'); };
    if (reduce) { open(); return; }
    setCracking(true);
    setTimeout(() => pearlRef.current?.measureInWindow((x, y, w, h) => fx.burst('sparkle', x + w / 2, y + h / 2, { n: 28 })), 380);
    setTimeout(open, 520);
  };
  return (
    <GestureDetector gesture={pinch}>
      <Animated.View style={[{ flex: 1, paddingTop: insets.top }, screen]}>
        {top}
        {sealed ? (
          <SealedView u={u} now={now} closing={anim === 'closing'} cracking={cracking} pearlRef={pearlRef} onCrack={doCrack} onSeal={() => setSheet('seal')} />
        ) : (
          <>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 28, gap: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Pearl hue={u.hue} size={54} draft={draft} still />
                <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                  <Eyebrow>{draft ? `SON DÜZENLEME · ${up(fmtD(u.updatedAt))}` : u.versions.length > 1 ? `${up(fmtD(v!.createdAt))} · ${v!.seq === 1 ? 'ORİJİNAL' : 'SÜRÜM ' + v!.seq}` : up(fmtLong(v!.createdAt))}</Eyebrow>
                  {!draft && u.versions.length > 1 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} accessibilityLabel="Sürümler">
                      {u.versions.map(x => {
                        const on = x.seq === v!.seq;
                        return (
                          <Pressable key={x.seq} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tick(); setVer(x.seq); }}
                            style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center', backgroundColor: on ? C.white : C.fill1 }}>
                            <T style={{ fontSize: 14, fontWeight: '500', color: on ? C.onWhite : C.ink2 }}>{`${x.seq === 1 ? 'Orijinal' : 'Sürüm ' + x.seq} · ${fmtShort(x.createdAt)}`}</T>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>
              </View>
              {!draft && v!.seq !== cur.seq && (
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: 'rgba(160,190,255,0.08)' }}>
                  <Icon name="layers" size={18} color="#BFD0F2" /><T style={{ fontSize: 13, color: '#BFD0F2' }}>Eski sürüm</T>
                </View>
              )}
              <Reveal on={anim === 'reveal'}>
                {blocks.some(nonEmpty) ? <BlocksView blocks={blocks} /> : <T style={{ color: C.ink2 }}>Bu taslak boş.</T>}
              </Reveal>
              <StatusCards u={u} now={now} lights={receivedLights(u, now)} notes={receivedNotes(u, app, now)} echoText={u.echoOf ? findThought(u.echoOf, app, items)?.t : undefined}
                onHideNote={nid => { setApp(a => ({ ...a, hiddenNotes: [...a.hiddenNotes, nid] })); toast('Gizlendi.'); }} onRemCancel={() => { update(cancelReminder(u, clock())); toast('Hatırlatma kaldırıldı.'); }}
                onPub={s => { if (s === 'withdrawn') setSheet('withdraw'); else update(setPublicState(u, s, clock())); }} onStar={toStar} />
              {!draft && <Timeline u={u} onAdd={() => router.push({ pathname: '/reflect/[id]', params: { id: u.id } })} onDel={r => setSheet({ reflDel: r })} />}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 4, marginHorizontal: 12, marginBottom: 10 + insets.bottom, padding: 4, borderRadius: 20, backgroundColor: 'rgba(16,16,24,0.78)', borderWidth: 1, borderColor: C.hair }}>
              {draft ? (
                <>
                  <Act icon="edit" label="Devam et" onPress={edit} />
                  <Act icon="lock" label="Gizli tut" onPress={() => { if (blocksEmpty(u.draft ?? [])) { toast('Önce bir şey yaz ya da ekle.'); return; } update(keep(u, clock())); hud('lock', 'Gizli tutuldu'); }} />
                  <Act icon="clock" label="Mühürle" onPress={() => { if (blocksEmpty(u.draft ?? [])) { toast('Önce bir şey yaz ya da ekle.'); return; } setSheet('seal'); }} />
                  <Act icon="wind" label="Unut" onPress={() => setSheet('del')} />
                </>
              ) : (
                <>
                  <Act icon="edit" label="Düzenle" onPress={edit} />
                  <Act icon="lock" label="Mühürle" onPress={() => setSheet('seal')} />
                  <Act icon="send" label="Gönder" onPress={() => router.push({ pathname: '/share/[id]', params: { id: u.id } })} />
                  {!inSky && <Act icon="globe" label="Gökyüzüne bırak" onPress={() => router.push({ pathname: '/public/[id]', params: { id: u.id } })} />}
                </>
              )}
            </View>
          </>
        )}

        {sheet === 'menu' && (
          <Sheet onClose={() => setSheet(null)} label="İşlemler">
            <SheetHead title={entryLabel(u)} onClose={() => setSheet(null)} />
            {u.state === 'kept' && <Opt icon="bell" title="Hatırlat" onPress={() => setSheet('remind')} />}
            {u.state === 'kept' && <Opt icon="pen" title="Not ekle" onPress={() => { setSheet(null); router.push({ pathname: '/reflect/[id]', params: { id: u.id } }); }} />}
            {!sealed && <Opt icon="copy" title="Kopyasını oluştur" onPress={() => {
              const r = duplicate(u, app, clock()); setApp(() => r.app); updateMany([r.u]); setSheet(null);
              router.push({ pathname: '/unsaid/[id]', params: { id: r.u.id } }); toast('Kopyalandı');
            }} />}
            {sealed && <Opt icon="bell" title="Hatırlatma" onPress={() => setSheet('remind')} />}
            <Opt icon="wind" title="Unut" danger last onPress={() => setSheet('del')} />
          </Sheet>
        )}
        {sheet === 'seal' && (
          <SealSheet u={u} now={now} preset={sealParam} onClose={() => setSheet(null)}
            onSealed={e => { update(e); setSheet(null); setAnim('closing'); hud('lock', 'Mühürlendi'); feel('seal'); }} />
        )}
        {sheet === 'remind' && (
          <RemindSheet u={u} now={now} onClose={() => setSheet(null)}
            onSet={(e, removed) => { update(e); setSheet(null); if (removed) toast('Hatırlatma kaldırıldı.'); else hud('bell', 'Hatırlatma kuruldu'); }} />
        )}
        {sheet === 'del' && (
          <DeleteSheet onClose={() => setSheet(null)} onConfirm={() => {
            setSheet(null); gone.current = true; feel('release');
            fx.burst('rise', W / 2, H * 0.4, { n: 110, w: W * 0.9, h: 360 });
            enter.set(withTiming(0, { duration: reduce ? 0 : 700 }));
            setTimeout(() => { remove(u.id); router.back(); toast('Unutuldu.', { label: 'Geri al', onPress: () => { if (restore(u.id)) { track('delete_undone'); hud('check', 'Geri geldi'); } } }); }, reduce ? 0 : 700);
          }} />
        )}
        {sheet === 'withdraw' && (
          <Sheet onClose={() => setSheet(null)} label="Geri çek">
            <SheetHead title="Gökyüzünden geri çekilsin mi?" onClose={() => setSheet(null)} />
            <T style={{ color: C.ink2, fontSize: 15, lineHeight: 21 }}>Yıldızın gökyüzünden kalkar, artık kimse okuyamaz. Yazdığın sende kalır.</T>
            <View style={{ gap: 10, marginTop: 14 }}>
              <Btn title="Geri çek" kind="danger" onPress={() => { update(setPublicState(u, 'withdrawn', clock())); setSheet(null); hud('check', 'Geri çekildi'); }} />
              <Btn title="Vazgeç" kind="secondary" onPress={() => setSheet(null)} />
            </View>
          </Sheet>
        )}
        {sheet && typeof sheet === 'object' && (
          <Sheet onClose={() => setSheet(null)} label="Notu sil">
            <SheetHead title="Silinsin mi?" onClose={() => setSheet(null)} />
            <View style={{ gap: 10 }}>
              <Btn title="Notu sil" kind="danger" onPress={() => { update(removeReflection(u, sheet.reflDel, clock())); setSheet(null); toast('Not silindi.'); }} />
              <Btn title="Vazgeç" kind="secondary" onPress={() => setSheet(null)} />
            </View>
          </Sheet>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

function Act({ icon, label, onPress }: { icon: IconName; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flex: 1, minHeight: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: pressed ? 'rgba(255,255,255,0.06)' : 'transparent', transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <Icon name={icon} size={20} />
      <T style={{ fontSize: 11, fontWeight: '500', color: C.ink3 }}>{label}</T>
    </Pressable>
  );
}

/** after opening a seal, the words come into focus */
function Reveal({ on, children }: { on: boolean; children: React.ReactNode }) {
  const p = useSharedValue(on ? 0 : 1);
  useEffect(() => { if (on) { p.set(0); p.set(withTiming(1, { duration: 900, easing: EASE })); } }, [on, p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ scale: 0.97 + 0.03 * p.get() }] }));
  return <Animated.View style={[{ gap: 16 }, st]}>{children}</Animated.View>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <View style={{ backgroundColor: C.fill1, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 }}>{children}</View>;
}
function H3({ icon, children }: { icon: IconName; children: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={icon} size={14} /><T style={{ fontSize: 15, fontWeight: '600' }}>{children}</T></View>;
}

function StatusCards({ u, now, onRemCancel, onPub, onStar, lights, notes, onHideNote, echoText }: { u: Unsaid; now: number; onRemCancel(): void; onPub(s: 'published' | 'rejected' | 'withdrawn'): void; onStar(): void; lights: string[]; notes: { id: string; t: string }[]; onHideNote(id: string): void; echoText?: string }) {
  const out: React.ReactNode[] = [];
  if (u.prompt) out.push(<Card key="p"><View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="echo" size={14} color={C.ink2} /><T style={{ fontSize: 13, color: C.ink2, flex: 1 }}>{u.prompt}</T></View></Card>);
  if (u.future) out.push(<Card key="f"><H3 icon="clock">Gelecekteki sana yazıldı</H3></Card>);
  if (u.echoOf) out.push(
    <View key="e" style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={{ width: 20, height: 20, marginTop: 1, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff', shadowColor: '#C8BEFF', shadowOpacity: 0.9, shadowRadius: 7 }} /></View>
        <T style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '500', color: C.ink2 }}>{echoText ?? 'Bende de'}</T>
      </View>
      {!!u.note && <Chip icon="send" label="Ona da gösterildi" />}
    </View>);
  if (u.reminder?.state === 'scheduled') out.push(
    <Card key="r"><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46 }}>
      <H3 icon="bell">{`Hatırlatma · ${fmtDT(u.reminder.at)}`}</H3>
      <Pressable accessibilityRole="button" onPress={() => { tick(); onRemCancel(); }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><T style={{ fontSize: 15, fontWeight: '600' }}>Kaldır</T></Pressable>
    </View></Card>);
  if (u.shares.length) out.push(
    <Card key="s">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><H3 icon="send">Gönderilenler</H3>{!LIVE && <Chip tone="sand" label="DEMO" />}</View>
      {u.shares.map((g, i) => { const st = grantState(g, now); return (
        <Pressable key={g.id} accessibilityRole="button" onPress={() => { tick(); router.push({ pathname: '/grant/[id]', params: { id: u.id, g: g.id } }); }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.7 : 1 })}>
          <T style={{ fontSize: 15 }}>{g.recipient || 'Adsız alıcı'}<T style={{ fontSize: 13, color: C.ink3 }}>{` · sürüm ${g.versionSeq}`}</T></T>
          <Chip tone={st === 'available' ? 'sage' : st === 'scheduled' || st === 'queued' ? 'sand' : 'default'} label={GRANT_LABEL[st]} />
        </Pressable>); })}
    </Card>);
  if (u.public?.state) {
    const p = u.public;
    const up2 = ['pending', 'published'].includes(p.state);
    const where = p.theme ? REGION_NAME[p.theme] ?? THEME_LABEL[p.theme] : undefined;
    out.push(
      <Card key="g">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: up2 ? 'rgba(255,226,179,0.14)' : C.fill1 }}>
            <Icon name="globe" size={17} color={up2 ? '#FFE2B3' : C.ink2} />
          </View>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 15, fontWeight: '600' }}>{p.state === 'published' ? 'Gökyüzünde parlıyor' : p.state === 'pending' ? 'Gökyüzüne gidiyor' : PUB_LABEL[p.state]}</T>
            <T style={{ fontSize: 13, color: C.ink3, marginTop: 1 }}>{[where && `${where} kümesinde`, p.publishedAt ? fmtShort(p.publishedAt) : undefined, up2 ? 'isimsiz' : undefined].filter(Boolean).join(' · ')}</T>
          </View>
        </View>
        {p.state === 'pending' && p.held === 'limit' && <T style={{ fontSize: 13, color: C.ink2, marginTop: 10 }}>Bugün gökyüzüne bırakabileceğin kadarını bıraktın. Bu, yer açılınca kendiliğinden çıkacak.</T>}
        {/* the sky keeps the words as they were when you let them go; later edits stay with you */}
        {up2 && p.versionSeq !== curVersion(u).seq && <T style={{ fontSize: 13, color: C.ink2, marginTop: 10 }}>{`Gökyüzündeki ${p.versionSeq === 1 ? 'orijinal' : 'sürüm ' + p.versionSeq}. Sonraki düzenlemeler yalnızca sende.`}</T>}
        {up2 && (
          <View style={{ marginTop: 12, gap: 8 }}>
            <T style={{ fontSize: 12, letterSpacing: 1, fontWeight: '600', color: C.ink3 }}>{lights.length ? 'GELEN IŞIKLAR' : 'HENÜZ IŞIK GELMEDİ'}</T>
            {lights.length > 0
              ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{lights.map(k => <LightChip key={k} label={LIGHT_LABEL[k]} />)}</View>
              : <T style={{ fontSize: 13, color: C.ink2 }}>Biri okuyup bir ışık bıraktığında burada görünür.</T>}
            {notes.map(n => <NoteRow key={n.id} t={n.t} onHide={() => onHideNote(n.id)} />)}
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {!LIVE && p.state === 'pending' && <Pick label="Demo: onayla" onPress={() => onPub('published')} />}
          {!LIVE && p.state === 'pending' && <Pick label="Demo: reddet" onPress={() => onPub('rejected')} />}
          {p.state === 'published' && <Pick main icon="sun" label="Yıldızına git" onPress={onStar} />}
          {up2 && <Pick label="Geri çek" onPress={() => onPub('withdrawn')} />}
        </View>
      </Card>);
  }
  return <>{out}</>;
}
function Pick({ label, onPress, main, icon }: { label: string; onPress(): void; main?: boolean; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }} style={({ pressed }) => ({ flex: main ? 1 : undefined, minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: main ? C.white : C.fill1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {icon && <Icon name={icon} size={15} color={main ? C.onWhite : C.ink2} />}
      <T style={{ fontSize: 15, fontWeight: main ? '600' : '500', color: main ? C.onWhite : C.ink2 }}>{label}</T>
    </Pressable>
  );
}

/** versions, notes and the day it was opened, in order */
function Timeline({ u, onAdd, onDel }: { u: Unsaid; onAdd(): void; onDel(rid: string): void }) {
  type It = { at: number; kind: 'ver'; seq: number } | { at: number; kind: 'refl'; id: string; text: string } | { at: number; kind: 'open' };
  const items: It[] = [
    ...u.versions.map(v => ({ at: v.createdAt, kind: 'ver' as const, seq: v.seq })),
    ...u.reflections.map(r => ({ at: r.createdAt, kind: 'refl' as const, id: r.id, text: r.text })),
    ...(u.openedAt ? [{ at: u.openedAt, kind: 'open' as const }] : []),
  ].sort((a, b) => a.at - b.at);
  const lone = items.length === 1;
  return (
    <View style={{ gap: 14 }}>
      {!lone && <Eyebrow>ZAMAN ÇİZGİSİ</Eyebrow>}
      {!lone && <View style={{ paddingLeft: 32, gap: 16 }}>
        <View style={{ position: 'absolute', left: 10, top: 12, bottom: 12, width: 2, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.09)' }} />
        {items.map((it, i) => (
          <Rise key={i} delay={i * 70}>
            <View style={{ position: 'absolute', left: -32, top: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={it.kind === 'ver' ? (it.seq === 1 ? 'lock' : 'edit') : it.kind === 'open' ? 'unlock' : 'pen'} size={11} stroke={2.2} color={C.ink2} />
            </View>
            <T style={{ fontSize: 11.5, letterSpacing: 0.9, color: C.ink3, fontWeight: '600', lineHeight: 22 }}>
              {`${up(fmtD(it.at))} · ${it.kind === 'ver' ? (it.seq === 1 ? 'ORİJİNAL' : 'SÜRÜM ' + it.seq) : it.kind === 'open' ? 'AÇILDI' : 'NOT'}`}
            </T>
            {it.kind === 'refl' && (
              <>
                <View style={{ marginTop: 8, backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 6, paddingVertical: 12, paddingHorizontal: 14 }}>
                  <T style={{ fontSize: 16 }}>{it.text}</T>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Notu sil" onPress={() => onDel(it.id)} style={{ minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 4 }}>
                  <Icon name="trash" size={14} color={C.ink2} />
                </Pressable>
              </>
            )}
          </Rise>
        ))}
      </View>}
      <Pressable accessibilityRole="button" onPress={() => { tick(); onAdd(); }}
        style={({ pressed }) => ({ minHeight: 46, borderRadius: 14, backgroundColor: C.fill1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <Icon name="plus" size={18} color={C.ink2} /><T style={{ fontSize: 15, fontWeight: '500', color: C.ink2 }}>Not ekle</T>
      </Pressable>
    </View>
  );
}
function Rise({ delay, children }: { delay: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) p.set(withDelay(delay, withTiming(1, { duration: 500, easing: EASE }))); }, [delay, reduce, p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 14 }] }));
  return <Animated.View style={st}>{children}</Animated.View>;
}

/** sealed: no content, just the turning ring, the date, and what you may do */
function SealedView({ u, now, closing, cracking, pearlRef, onCrack, onSeal }: { u: Unsaid; now: number; closing: boolean; cracking: boolean; pearlRef: React.RefObject<ComponentRef<typeof View> | null>; onCrack(): void; onSeal(): void }) {
  const insets = useSafeAreaInsets();
  const ready = sealReady(u, now), grants = activeGrants(u, now).length;
  const c = useSharedValue(1), cr = useSharedValue(0);
  // v3 closeorb (1 s): comes in from large and blurred, settles in place
  useEffect(() => { if (closing) { c.set(0); c.set(withTiming(1, { duration: 1000, easing: SPRING })); } }, [closing, c]);
  // v3 crack (.55 s, ease-in): wobbles, then swells and fades
  useEffect(() => {
    if (!cracking) return;
    const e = Easing.in(Easing.ease);
    cr.set(withSequence(withTiming(0.2, { duration: 110, easing: e }), withTiming(0.4, { duration: 110, easing: e }), withTiming(0.6, { duration: 110, easing: e }), withTiming(1, { duration: 220, easing: e })));
  }, [cracking, cr]);
  const st = useAnimatedStyle(() => {
    const k = cr.get();
    const rot = k < 0.2 ? -4 * (k / 0.2) : k < 0.4 ? -4 + 8 * ((k - 0.2) / 0.2) : k < 0.6 ? 4 - 6 * ((k - 0.4) / 0.2) : -2 + 2 * ((k - 0.6) / 0.4);
    const sc = k < 0.2 ? 1 + 0.04 * (k / 0.2) : k < 0.4 ? 1.04 + 0.02 * ((k - 0.2) / 0.2) : k < 0.6 ? 1.06 + 0.04 * ((k - 0.4) / 0.2) : 1.1 + 0.5 * ((k - 0.6) / 0.4);
    const cl = c.get();
    return {
      opacity: (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) * (0.1 + 0.9 * Math.min(1, cl / 0.6)),
      transform: [{ scale: sc * (1.5 - 0.5 * cl) }, { rotate: `${rot}deg` }],
    };
  });
  return (
    <View style={{ flex: 1, paddingHorizontal: 16 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 16 }}>
        <Pressable disabled={!ready} onPress={onCrack} accessibilityRole={ready ? 'button' : 'image'} accessibilityLabel={ready ? 'Mührü aç' : 'Mühürlü'}>
          <Animated.View ref={pearlRef} style={[{ marginBottom: 14 }, st]}><Pearl hue={0} size={150} sealed ready={ready} /></Animated.View>
        </Pressable>
        <T style={{ fontSize: 34, fontWeight: '500', letterSpacing: -0.7 }}>{ready ? 'Zamanı geldi' : 'Mühürlü'}</T>
        <T style={{ color: C.ink2 }}>{fmtLong(u.sealedUntil ?? now)}</T>
        {u.reminder?.state === 'scheduled' && <Chip tone="sand" icon="bell" label={`Hatırlatma · ${fmtDT(u.reminder.at)}`} />}
        {grants > 0 && <Chip tone="slate" icon="send" label={`${grants} paylaşım açık`} />}
      </View>
      <View style={{ gap: 10, paddingTop: 8, paddingBottom: 20 + insets.bottom }}>
        {ready && <Btn title="Aç" icon="unlock" onPress={onCrack} />}
        <Btn title={ready ? 'Yeniden mühürle' : 'Daha uzun mühürle'} kind="secondary" onPress={onSeal} />
      </View>
    </View>
  );
}
