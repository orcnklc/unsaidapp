// Birine gönder, for real: the words are locked on this phone with a new key; the server keeps only the
// locked box. The key travels inside the link, after "#", which browsers never send to any server.
import { AESEncryptionKey, aesEncryptAsync } from 'expo-crypto';
import { SITE_URL } from '../config';
import { ensureSession, supabase } from './supabase';

const b64url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export type Sending = { to: string; text: string; label: string; writtenAt: number; deliverAt: number; openAt: number; expiry: number | null };

export async function createSending(s: Sending): Promise<{ sid: string; url: string }> {
  const owner = await ensureSession();
  if (!owner) throw new Error('no session');
  const key = await AESEncryptionKey.generate(256);
  const body = new TextEncoder().encode(JSON.stringify({ v: 1, to: s.to, text: s.text, label: s.label, at: s.writtenAt }));
  const sealed = await aesEncryptAsync(body, key);
  const ciphertext = await sealed.combined('base64');
  const { data, error } = await supabase.from('shares').insert({
    owner, ciphertext,
    deliver_at: new Date(s.deliverAt).toISOString(), open_at: new Date(Math.max(s.openAt, s.deliverAt)).toISOString(),
    expires_at: s.expiry ? new Date(s.expiry).toISOString() : null,
  }).select('id').single();
  if (error) throw error;
  const k = b64url(await key.encoded('base64'));
  return { sid: data.id as string, url: `${SITE_URL}/r/#${data.id}.${k}` };
}

export async function revokeSending(sid: string) {
  await ensureSession();
  const { error } = await supabase.from('shares').update({ revoked_at: new Date().toISOString() }).eq('id', sid);
  if (error) throw error;
}
