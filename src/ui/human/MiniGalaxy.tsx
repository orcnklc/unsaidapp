import { useEffect, useMemo } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { hash } from '../../domain/rules.ts';

function galaxyDots(k: string) {
  let sd = (hash(k) % 2147483646) + 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 70 }, (_, i) => {
    const t = i / 70, arm = i % 3, th = arm * 2.094 + t * 3.2 + (rnd() - 0.5) * 0.6, r = 4 + 42 * t + (rnd() - 0.5) * 6;
    return { cx: Math.cos(th) * r, cy: Math.sin(th) * r * 0.85, r: 0.5 + rnd() * 1.1, o: 0.25 + rnd() * 0.7 };
  });
}

/** v3's little galaxy for a month: three soft arms, the same shape every time for the same month */
export function MiniGalaxy({ k, size = 46, spin }: { k: string; size?: number; spin?: boolean }) {
  const reduce = useReducedMotion();
  const dots = useMemo(() => galaxyDots(k), [k]);
  const a = useSharedValue(0);
  useEffect(() => { if (spin && !reduce) a.set(withRepeat(withTiming(1, { duration: 80000, easing: Easing.linear }), -1, false)); }, [spin, reduce, a]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.get() * 360}deg` }] }));
  const id = 'mg' + hash(k);
  return (
    <Animated.View style={st}>
      <Svg width={size} height={size} viewBox="-50 -50 100 100">
        <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFE2C4" stopOpacity={0.9} /><Stop offset="0.35" stopColor="#B9A9FF" stopOpacity={0.18} /><Stop offset="1" stopColor="#000" stopOpacity={0} /></RadialGradient></Defs>
        <Circle r={46} fill={`url(#${id})`} />
        {dots.map((d, i) => <Circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill="#fff" opacity={d.o} />)}
      </Svg>
    </Animated.View>
  );
}
