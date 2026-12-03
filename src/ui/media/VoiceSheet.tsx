import { useEffect, useRef, useState } from 'react';
import { LIVE } from '../../config';
import { Platform, Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { File } from 'expo-file-system';
import type { Block } from '../../domain/types.ts';
import { uid } from '../../domain/rules.ts';
import { fmtDur } from '../../domain/format.ts';
import { makeWav } from '../../domain/wav.ts';
import { saveBytes, saveFromUri } from '../../data/assets';
import { useFeedback } from '../feedback';
import { Icon } from '../Icon';
import { Btn, T } from '../kit';
import { Sheet, SheetHead } from '../Sheet';

/** Ses: record with the microphone, or pick an audio file, or add v3's demo sound. */
export function VoiceSheet({ autoStart, onClose, onAdd }: { autoStart?: boolean; onClose(): void; onAdd(b: Block): void }) {
  const { toast } = useFeedback();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [st, setSt] = useState<'idle' | 'rec' | 'denied'>('idle');
  const started = useRef(false);

  const start = async () => {
    try {
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted) { setSt('denied'); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record(); setSt('rec');
    } catch { setSt('denied'); }
  };
  const stop = async () => {
    const dur = (state.durationMillis || 0) / 1000;
    try { await recorder.stop(); } catch { /* already stopped */ }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    const uri = recorder.uri;
    if (!uri || dur < 0.5) { toast('Kayıt kısa kesildi. Tekrar dene.'); setSt('idle'); return; }
    const id = await saveFromUri(uri, 'm4a');
    onAdd({ id: uid(), type: 'voice', assetId: id, duration: dur }); toast('Ses kaydı eklendi.');
  };
  useEffect(() => { if (autoStart && !started.current) { started.current = true; void start(); } });
  // leaving the sheet mid-recording keeps what was said
  useEffect(() => () => { if (recorder.isRecording) void recorder.stop().catch(() => {}); }, [recorder]);

  const pickFile = async () => {
    try {
      if (Platform.OS === 'web') { toast('Bu ses dosyası eklenemedi. Daha küçük bir dosya dene.'); return; }
      const r = await File.pickFileAsync({ mimeTypes: ['audio/*'] });
      if (r.canceled || !r.result) return;
      if (r.result.size > 25e6) { toast('Bu ses dosyası eklenemedi. Daha küçük bir dosya dene.'); return; }
      const ext = (r.result.name.split('.').pop() || 'm4a').toLowerCase();
      const id = await saveFromUri(r.result.uri, ext);
      onAdd({ id: uid(), type: 'voice', assetId: id });
    } catch { toast('Bu ses dosyası eklenemedi. Daha küçük bir dosya dene.'); }
  };
  const demo = async () => {
    const id = await saveBytes(makeWav(4), 'wav', 'audio/wav');
    onAdd({ id: uid(), type: 'voice', assetId: id, duration: 4 }); toast('Demo ses kaydı eklendi.');
  };

  if (st === 'denied') return (
    <Sheet onClose={onClose} label="Ses kaydı">
      <SheetHead title="Mikrofon kapalı" onClose={onClose} />
      <View style={{ gap: 10 }}>
        <Btn title="Ses dosyası seç" icon="file" onPress={() => void pickFile()} />
        {!LIVE && <Btn title="Demo ses kaydı ekle" icon="mic" kind="secondary" onPress={() => void demo()} />}
      </View>
    </Sheet>
  );
  return (
    <Sheet onClose={() => { if (st === 'rec') void stop(); else onClose(); }} label="Ses kaydı">
      <SheetHead title={st === 'rec' ? 'Kaydediliyor' : 'Ses'} onClose={() => { if (st === 'rec') void stop(); else onClose(); }} />
      <View style={{ alignItems: 'center', gap: 16, paddingTop: 10, paddingBottom: 4 }}>
        <T style={{ fontSize: 46, letterSpacing: -1.4, fontVariant: ['tabular-nums'] }}>{fmtDur(st === 'rec' ? (state.durationMillis || 0) / 1000 : 0)}</T>
        <RecButton rec={st === 'rec'} onPress={() => void (st === 'rec' ? stop() : start())} />
      </View>
      {st !== 'rec' && (
        <View style={{ gap: 10, marginTop: 8 }}>
          <Btn title="Ses dosyası seç" icon="file" kind="secondary" onPress={() => void pickFile()} />
          {!LIVE && <Btn title="Demo ses kaydı ekle" kind="secondary" onPress={() => void demo()} />}
        </View>
      )}
    </Sheet>
  );
}

function RecButton({ rec, onPress }: { rec: boolean; onPress(): void }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(rec ? withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true) : withTiming(0)); }, [rec, p]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.35 * (1 - p.get()), transform: [{ scale: 1 + p.get() * 0.25 }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rec ? 'Kaydı durdur' : 'Kayda başla'} onPress={onPress}
      style={({ pressed }) => ({ width: 80, height: 80, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}>
      <Animated.View style={[{ position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,90,90,0.4)' }, ring]} />
      <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,90,90,0.1)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={rec ? 'pause' : 'mic'} size={30} color="#FFB9B9" />
      </View>
    </Pressable>
  );
}
