import { useCallback } from 'react';
import { useStore } from './store';
import { seedDemo } from '../domain/seed.ts';
import { makeWav } from '../domain/wav.ts';
import { saveBytes } from '../data/assets';
import { useFeedback } from '../ui/feedback';
import { LIVE } from '../config';

const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Yerel saat'; } catch { return 'Yerel saat'; } })();

/** "Örnek Unsaid'lerle dene": v3's ten samples, including a voice recording and a drawing. */
export function useSeed() {
  const { app, setApp, updateMany, now } = useStore();
  const { toast } = useFeedback();
  return useCallback(async () => {
    const voiceId = await saveBytes(makeWav(5), 'wav', 'audio/wav').catch(() => undefined);
    const r = seedDemo(app, now(), TZ, voiceId, LIVE);
    updateMany(r.list); setApp(() => r.app); toast('Örnek Unsaid’ler eklendi.');
  }, [app, setApp, updateMany, now, toast]);
}
