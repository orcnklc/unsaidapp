import Svg, { Path } from 'react-native-svg';
import type { ColorValue } from 'react-native';
import { PATHS, type IconName } from './iconPaths';
import { C } from './theme';

const FILLED = new Set<IconName>(['play', 'spark']);

export function Icon({ name, size = 20, color = C.ink, stroke = 1.7 }: { name: IconName; size?: number; color?: ColorValue; stroke?: number }) {
  const fill = FILLED.has(name);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={PATHS[name]} fill={fill ? color : 'none'} stroke={fill ? 'none' : color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
