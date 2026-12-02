import { useEffect, useId, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

// Sheets open above everything (the floating tab bar included), as in v3, wherever they are declared.
let layers: { id: string; node: ReactNode }[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const store = {
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  get: () => layers,
};

export function Portal({ children }: { children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    const i = layers.findIndex(l => l.id === id);
    layers = i >= 0 ? layers.map(l => (l.id === id ? { id, node: children } : l)) : [...layers, { id, node: children }];
    emit();
  });
  useEffect(() => () => { layers = layers.filter(l => l.id !== id); emit(); }, [id]);
  return null;
}

export function PortalHost() {
  const ls = useSyncExternalStore(store.subscribe, store.get, store.get);
  if (!ls.length) return null;
  return <View style={[StyleSheet.absoluteFill, { zIndex: 60 }]} pointerEvents="box-none">{ls.map(l => <View key={l.id} style={StyleSheet.absoluteFill} pointerEvents="box-none">{l.node}</View>)}</View>;
}
