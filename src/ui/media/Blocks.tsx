import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import type { Block } from '../../domain/types.ts';
import { nonEmpty } from '../../domain/rules.ts';
import { uriOf } from '../../data/assets';
import { T } from '../kit';
import { DrawingView } from './Drawing';
import { Broken, VoicePlayer } from './Player';

/** What an Unsaid holds, in order: words, photos, voice, drawings (v3's ".blocks"). */
export function BlocksView({ blocks, textSize = 29, textLine = 35.4 }: { blocks: Block[]; textSize?: number; textLine?: number }) {
  const [w, setW] = useState(0);
  return (
    <View style={{ gap: 16 }} onLayout={e => setW(e.nativeEvent.layout.width)}>
      {blocks.filter(nonEmpty).map(b => {
        if (b.type === 'text') return <T key={b.id} style={{ fontSize: textSize, lineHeight: textLine, fontWeight: '300', letterSpacing: -0.15 }}>{b.text!.trim()}</T>;
        if (b.type === 'voice') return <VoicePlayer key={b.id} assetId={b.assetId!} duration={b.duration} />;
        if (b.type === 'photo') return <Photo key={b.id} id={b.assetId!} aspect={b.aspect} />;
        if (b.type === 'drawing') return w ? <DrawingView key={b.id} strokes={b.strokes ?? []} aspect={b.aspect} width={w} /> : null;
        return null;
      })}
    </View>
  );
}

/** maxH: while writing, a photo stays a preview so the words and the buttons keep their place */
export function Photo({ id, aspect, maxH }: { id: string; aspect?: number; maxH?: number }) {
  const uri = uriOf(id);
  if (!uri) return <Broken />;
  return (
    <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.03)' }}>
      <Image source={{ uri }} accessibilityLabel="Fotoğraf" style={maxH ? { width: '100%', aspectRatio: Math.max(aspect || 1.33, 1.6), maxHeight: maxH } : { width: '100%', aspectRatio: aspect || 1.33 }} contentFit="cover" />
    </View>
  );
}
