// Tokens from the v3 demo's space edition.
export const C = {
  bg: '#050509',
  surface: '#0C0C13',
  sheet: '#0C0C13',
  line: 'rgba(255,255,255,0.09)',
  hair: 'rgba(255,255,255,0.07)',
  fill1: 'rgba(255,255,255,0.055)',
  fill2: 'rgba(255,255,255,0.09)',
  fill3: 'rgba(255,255,255,0.14)',
  glass: 'rgba(16,16,24,0.72)',
  ink: '#EEECF6',
  ink2: '#A7A4B6',
  ink3: '#6E6B7D',
  accent: '#CDC2FF',
  warm: '#F1D2A0',
  danger: '#FF9C9C',
  white: '#F4F2F8',
  onWhite: '#0B0B12',
} as const;

export const R = { pill: 999, btn: 14, card: 18, sheet: 24 } as const;

/** Manrope, as in the demo. Weights are separate font families on native. */
export const F = {
  light: 'Manrope_300Light',
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

/** Pearl palette: hue is identity, not emotion. */
export const HUES = [
  { a: '#D2C6FF', b: '#8B78EE', g: 'rgba(139,120,238,0.5)' },
  { a: '#FFD5C4', b: '#EE8B69', g: 'rgba(238,139,105,0.45)' },
  { a: '#C2EEDC', b: '#46AE87', g: 'rgba(70,174,135,0.42)' },
  { a: '#C8DCFF', b: '#5A8BE4', g: 'rgba(90,139,228,0.45)' },
  { a: '#FBCDE1', b: '#DD6C9C', g: 'rgba(221,108,156,0.42)' },
  { a: '#F9E7B2', b: '#D4A332', g: 'rgba(212,163,50,0.42)' },
] as const;
