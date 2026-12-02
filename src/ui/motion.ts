// v3's motion, exactly: two curves and fixed durations. No physics springs anywhere —
// "spring" in v3 is a single soft overshoot curve, not a bounce.
import { Easing } from 'react-native-reanimated';

/** --spring: cubic-bezier(.34,1.56,.64,1) — one gentle overshoot, then still */
export const SPRING = Easing.bezier(0.34, 1.56, 0.64, 1);
/** --ease: cubic-bezier(.2,.8,.2,1) — quick start, long soft landing */
export const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
/** the board camera: cubic-bezier(.4,0,.2,1) over .45 s */
export const CAM = Easing.bezier(0.4, 0, 0.2, 1);
