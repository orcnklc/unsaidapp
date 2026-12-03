// When something breaks on a tester's phone, a short report reaches our own server (no Unsaid text in it).
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from './supabase';

let installed = false;
/** words people wrote must never travel in a crash report */
const scrub = (s: string) => s.replace(/"[^"]{40,}"/g, '"…"').slice(0, 2000);

export function report(e: unknown, fatal = false) {
  const err = e instanceof Error ? e : new Error(String(e));
  void supabase.rpc('log_error', {
    p_message: scrub(err.message || String(e)), p_stack: (err.stack ?? '').slice(0, 8000), p_fatal: fatal,
    p_version: Constants.expoConfig?.version ?? '?', p_platform: Platform.OS,
  }).then(() => {}, () => {});
}

export function installErrorReporting() {
  if (installed) return; installed = true;
  const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler(): (e: unknown, fatal?: boolean) => void; setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void } };
  const prev = g.ErrorUtils?.getGlobalHandler();
  g.ErrorUtils?.setGlobalHandler((e, fatal) => { report(e, !!fatal); prev?.(e, fatal); });
}
