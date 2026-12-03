// Isimsiz kullanım sayaçları: only which step someone reached ("first_unsaid", "sky_open"…), when, and the
// app version. Never what anyone wrote, never where they are. Off in Sen → nothing is sent, and what was
// waiting is dropped. The server keeps hard caps (300 a day per phone, 50,000 a day in all).
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { LIVE } from '../config';
import { ensureSession, supabase } from './supabase';

type Ev = { n: string; at: string };
let queue: Ev[] = [];
let on = true;
let busy = false;

export function setUsageOn(v: boolean) { on = v; if (!v) queue = []; }

/** count one step; names are short lowercase words like "sky_open" */
export function track(name: string) {
  if (!LIVE || !on || !/^[a-z_]{1,40}$/.test(name)) return;
  queue.push({ n: name, at: new Date().toISOString() });
  if (queue.length > 300) queue = queue.slice(-300);
}

/** send what is waiting, in one go; on failure it waits for the next try */
export async function flushUsage() {
  if (!LIVE || !on || busy || !queue.length) return;
  busy = true;
  const batch = queue.slice(0, 100);
  try {
    await ensureSession();
    const { error } = await supabase.rpc('log_events', {
      p_names: batch.map(e => e.n), p_ats: batch.map(e => e.at),
      p_version: Constants.expoConfig?.version ?? '?', p_platform: Platform.OS,
    });
    if (error) throw error;
    queue = queue.slice(batch.length);
  } catch { /* offline: try again later */ } finally { busy = false; }
}
