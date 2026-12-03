// The account: nameless by default; "Apple ile giriş" keeps it yours on another phone. Nothing else is asked.
import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { ensureSession, supabase } from './supabase';

export type Account = { id: string; apple: boolean } | null;

export async function currentAccount(): Promise<Account> {
  const { data } = await supabase.auth.getSession();
  const u = data.session?.user; if (!u) return null;
  return { id: u.id, apple: !u.is_anonymous && (u.identities ?? []).some(i => i.provider === 'apple') };
}

export async function appleAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try { return await AppleAuthentication.isAvailableAsync(); } catch { return false; }
}

/**
 * Asks Apple only "is this you?" (no name, no e-mail). The nameless identity you already had is kept and
 * becomes yours, so what you left in the sky stays with you. If this Apple account already has a place here
 * (another phone, a reinstall), we move to that one.
 */
export async function signInWithApple(): Promise<'linked' | 'switched' | 'cancelled'> {
  let token: string | null = null;
  try {
    const cred = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    token = cred.identityToken;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return 'cancelled';
    throw e;
  }
  if (!token) throw new Error('Apple bir kimlik vermedi.');
  await ensureSession().catch(() => null);
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.is_anonymous) {
    const r = await supabase.auth.linkIdentity({ provider: 'apple', token });
    if (!r.error) { await supabase.auth.refreshSession(); return 'linked'; }
    if (!/already|exists|linked/i.test(r.error.message + (r.error.code ?? ''))) throw r.error;
  }
  const s = await supabase.auth.signInWithIdToken({ provider: 'apple', token });
  if (s.error) throw s.error;
  return 'switched';
}

/** "Hesabımı sil": everything on the server that is yours goes (sky posts, lights, notes, reports). */
export async function deleteAccount() {
  const { error } = await supabase.rpc('delete_account');
  if (error) throw error;
  await supabase.auth.signOut({ scope: 'local' });
}
