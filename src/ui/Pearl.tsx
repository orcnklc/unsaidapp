import { useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { HUES } from './theme';

/**
 * v3's pearl in the space edition: no ball, just light. A coloured glow, a soft white core,
 * a slowly turning ring when sealed (faster when ready), a dashed one when it is still a draft.
 */
export function Pearl({ hue, size, sealed, ready, draft, still }: { hue: number; size: number; sealed?: boolean; ready?: boolean; draft?: boolean; still?: boolean }) {
  const reduce = useReducedMotion() || !!still;
  const h = HUES[((sealed ? 0 : hue) % HUES.length + HUES.length) % HUES.length];
  const s = size, C = s * 0.8; // canvas is larger than the pearl so the light can spill out
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const core = Math.max(3, s * 0.07) / 2;
  const glowOp = sealed ? 0.45 : draft ? 0.4 : 1, coreOp = (sealed ? 0.75 : 1) * 0.92;

  const spin = useSharedValue(0), breathe = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    if (sealed || draft) spin.set(withRepeat(withTiming(1, { duration: sealed ? (ready ? 5000 : 14000) : 24000, easing: Easing.linear }), -1, false));
    if (ready) breathe.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [reduce, sealed, draft, ready, spin, breathe]);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get() * 360}deg` }] }));
  const glow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breathe.get() * 0.08 }] }));

  const R = sealed ? s * 0.6 : s * 0.48;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
      <Animated.View style={[{ position: 'absolute', width: s + C, height: s + C, left: -C / 2, top: -C / 2 }, glow]}>
        <Svg width={s + C} height={s + C}>
          <Defs>
            <RadialGradient id={`g${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={h.a} stopOpacity={0.5 * glowOp} />
              <Stop offset={String(0.113 / 0.9)} stopColor={h.a} stopOpacity={0.1 * glowOp} />
              <Stop offset={String(0.26 / 0.9)} stopColor={h.a} stopOpacity={0} />
            </RadialGradient>
            {/* v3 lights the core with two soft shadows; blurred from such a small dot they stay faint:
                coloured ≈ 7% at the centre fading over half the pearl, white ≈ 33% fading over a quarter */}
            <RadialGradient id={`c${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={h.a} stopOpacity={0.07 * coreOp} />
              <Stop offset={String(0.3 / 0.9)} stopColor={h.a} stopOpacity={0.03 * coreOp} />
              <Stop offset={String(0.6 / 0.9)} stopColor={h.a} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`w${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#fff" stopOpacity={0.33 * coreOp} />
              <Stop offset={String((core + s * 0.07) / (s * 0.9))} stopColor="#fff" stopOpacity={0.1 * coreOp} />
              <Stop offset={String((core + s * 0.2) / (s * 0.9))} stopColor="#fff" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={(s + C) / 2} cy={(s + C) / 2} r={(s + C) / 2} fill={`url(#g${id})`} />
          <Circle cx={(s + C) / 2} cy={(s + C) / 2} r={(s + C) / 2} fill={`url(#c${id})`} />
          <Circle cx={(s + C) / 2} cy={(s + C) / 2} r={(s + C) / 2} fill={`url(#w${id})`} />
          <Circle cx={(s + C) / 2} cy={(s + C) / 2} r={core} fill="#fff" opacity={coreOp} />
        </Svg>
      </Animated.View>
      {(sealed || draft) && (
        <Animated.View style={[{ position: 'absolute', width: R, height: R }, ring]}>
          <View style={{ position: 'absolute', inset: 0, borderRadius: R, borderWidth: 1, borderStyle: sealed ? 'solid' : 'dashed', borderColor: sealed ? (ready ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.16)') : 'rgba(255,255,255,0.28)' }} />
          {sealed && (
            <View style={{ position: 'absolute', left: R / 2 - 4.5, top: -4.5, width: 9, height: 9, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ position: 'absolute', width: 9, height: 9, borderRadius: 4.5, backgroundColor: 'rgba(255,255,255,0.18)' }} />
              <View style={{ width: 4.4, height: 4.4, borderRadius: 2.2, backgroundColor: '#fff' }} />
            </View>
          )}
        </Animated.View>
      )}
    </View>
  );
}
