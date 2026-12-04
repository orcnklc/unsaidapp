import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';
import { authStorage } from './storage';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: authStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// refresh the session only while the app is open
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', s => { if (s === 'active') supabase.auth.startAutoRefresh(); else supabase.auth.stopAutoRefresh(); });
}

/**
 * Everyone gets a quiet, nameless identity the first time they are online: enough for the server to know
 * "the same phone" (your own lights, reports, what you left) without any name, e-mail or profile.
 */
// on the first open several things ask at once (sky, outbox, usage): they share one sign-in,
// or each would make its own anonymous account
let pending: Promise<string | null> | null = null;
export function ensureSession(): Promise<string | null> {
  if (!pending) {
    pending = (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session.user.id;
      const r = await supabase.auth.signInAnonymously();
      if (r.error) throw r.error;
      return r.data.user?.id ?? null;
    })().finally(() => { pending = null; });
  }
  return pending;
}
