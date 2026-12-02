import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { uriOf } from '../../data/assets';
import { hash } from '../../domain/rules.ts';
import { fmtDur } from '../../domain/format.ts';
import { Icon } from '../Icon';
import { T, tick } from '../kit';
import { C } from '../theme';

/** v3's 26 waveform bars: heights from the recording's id, taller in the middle */
function bars(seed: string, n = 26) {
  let h = hash(seed); const out: number[] = [];
  for (let i = 0; i < n; i++) { h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0; out.push(25 + (h % 75) * (0.55 + 0.45 * Math.sin((i / n) * Math.PI))); }
  return out;
}

/** A voice recording: play / pause, the waveform dancing while it plays, the length. */
export function VoicePlayer({ assetId, duration, padRight = 18 }: { assetId: string; duration?: number; padRight?: number }) {
  const uri = uriOf(assetId);
  const player = useAudioPlayer(uri ? { uri } : null);
  const st = useAudioPlayerStatus(player);
  const playing = st.playing;
  useEffect(() => { if (st.didJustFinish) { player.pause(); void player.seekTo(0); } }, [st.didJustFinish, player]);
  if (!uri) return <Broken />;
  const toggle = async () => {
    tick();
    if (playing) { player.pause(); return; }
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    if (st.duration && st.currentTime >= st.duration - 0.05) await player.seekTo(0);
    player.play();
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.fill1, borderRadius: 18, paddingVertical: 6, paddingLeft: 6, paddingRight: padRight }}>
      <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Duraklat' : 'Ses kaydını oynat'} onPress={() => void toggle()}
        style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.88 : 1 }] })}>
        <Icon name={playing ? 'pause' : 'play'} size={16} color={C.bg} stroke={2.2} />
      </Pressable>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2, height: 32, minWidth: 0 }} accessibilityElementsHidden>
        {bars(assetId).map((h, i) => <Bar key={i} h={h} i={i} on={playing} />)}
      </View>
      <T style={{ fontSize: 13, color: C.ink2, fontVariant: ['tabular-nums'] }}>{fmtDur(duration ?? st.duration ?? 0)}</T>
    </View>
  );
}
function Bar({ h, i, on }: { h: number; i: number; on: boolean }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (on && !reduce) { s.set(0.45); s.set(withDelay((i * 70) % 900, withRepeat(withTiming(1.05, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true))); }
    else s.set(withTiming(1, { duration: 200 }));
  }, [on, reduce, i, s]);
  const st = useAnimatedStyle(() => ({ transform: [{ scaleY: s.get() }] }));
  return <Animated.View style={[{ flex: 1, minWidth: 2, height: `${Math.round(h)}%`, borderRadius: 2, backgroundColor: on ? C.accent : C.ink3 }, st]} />;
}

export function Broken() {
  return <View style={{ padding: 28, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.03)' }}><T style={{ textAlign: 'center', color: C.ink3, fontSize: 14 }}>Bu ek açılamadı. Dosya bozuk ya da silinmiş olabilir.</T></View>;
}
