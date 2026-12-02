// Phone: each of v3's effects is rendered once into a tiny WAV in the cache and played from there.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { SFX, renderWav, type Sfx } from '../domain/synth.ts';

const players: Partial<Record<Sfx, AudioPlayer>> = {};
let ready = false;
export function preloadSfx() {
  if (ready) return; ready = true;
  void setAudioModeAsync({ playsInSilentMode: false, allowsRecording: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  for (const k of Object.keys(SFX) as Sfx[]) {
    try {
      const f = new File(Paths.cache, `sfx-v1-${k}.wav`);
      if (!f.exists) { f.create(); f.write(renderWav(SFX[k])); }
      players[k] = createAudioPlayer({ uri: f.uri });
    } catch { /* no sound for this one */ }
  }
}
export function playSfx(kind: Sfx) {
  const p = players[kind]; if (!p) return;
  try { void p.seekTo(0); p.play(); } catch { /* ignore */ }
}
