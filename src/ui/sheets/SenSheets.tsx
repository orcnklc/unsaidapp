import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import type { AppState, Unsaid } from '../../domain/types.ts';
import { Icon } from '../Icon';
import type { IconName } from '../iconPaths';
import { Btn, Chip, T } from '../kit';
import { Pearl } from '../Pearl';
import { HoldButton, Sheet, SheetHead } from '../Sheet';
import { useFeedback } from '../feedback';
import { C, F } from '../theme';

function Feat({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} /></View>
      <T style={{ fontSize: 18, fontWeight: '600', letterSpacing: -0.27 }}>{title}</T>
    </View>
  );
}

export function HowSheet({ onClose }: { onClose(): void }) {
  return (
    <Sheet onClose={onClose} label="Nasıl çalışır">
      <SheetHead title="Nasıl çalışır?" onClose={onClose} />
      <View style={{ gap: 16, marginBottom: 18 }}>
        <Feat icon="lock" title="Gizli tut" /><Feat icon="clock" title="Mühürle" /><Feat icon="send" title="Birine gönder" />
        <Feat icon="globe" title="Gökyüzüne bırak" /><Feat icon="wind" title="Unut" />
      </View>
      <Btn title="Anladım" onPress={onClose} />
    </Sheet>
  );
}

export function PlusSheet({ plus, onStart, onCancel, onClose }: { plus: boolean; onStart(): void; onCancel(): void; onClose(): void }) {
  return (
    <Sheet onClose={onClose} label="Unsaid+">
      <View style={{ alignItems: 'center', gap: 4, paddingTop: 6, paddingBottom: 8 }}>
        <Pearl hue={0} size={96} sealed ready />
        <T style={{ fontSize: 24, fontWeight: '600' }}>Unsaid+</T>
      </View>
      <View style={{ gap: 14, marginTop: 4, marginBottom: 20 }}>
        <Feat icon="history" title="Zaman yolculuğu" /><Feat icon="layers" title="Kişisel koleksiyon" />
        <Feat icon="lock" title="Yıllarca süren mühürler" /><Feat icon="shield" title="Şifreli yedek" />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
        <T style={{ fontSize: 30, fontWeight: '600', letterSpacing: -0.6 }}>₺89,99</T>
        <T style={{ color: C.ink2, fontSize: 14 }}>/ ay</T>
        <View style={{ alignSelf: 'center' }}><Chip label="7 gün ücretsiz" /></View>
      </View>
      <View style={{ gap: 10 }}>
        {plus ? <Btn title="Aboneliği kapat" kind="secondary" onPress={onCancel} /> : <><Btn title="Ücretsiz dene" onPress={onStart} /><Btn title="Şimdi değil" kind="secondary" onPress={onClose} /></>}
        <T style={{ fontSize: 13, color: C.ink3, textAlign: 'center' }}>Demo · ödeme alınmaz</T>
      </View>
    </Sheet>
  );
}

/** Dışa aktar: everything as JSON you can copy (attachments are listed by id). */
export function ExportSheet({ items, app, onClose }: { items: Unsaid[]; app: AppState; onClose(): void }) {
  const { toast } = useFeedback();
  const data = useMemo(() => JSON.stringify({ app: 'unsaid', exportedAt: new Date().toISOString(), note: 'Ekler (ses, fotoğraf, çizim) yalnızca kimlikleriyle listelenir.', entries: items, human: { felt: app.human.felt } }, null, 2), [items, app.human.felt]);
  return (
    <Sheet onClose={onClose} label="Dışa aktar">
      <SheetHead title="Dışa aktar" sub="Hassas içerik." onClose={onClose} />
      <ScrollView style={{ maxHeight: 260, borderRadius: 12, backgroundColor: C.fill1 }} contentContainerStyle={{ padding: 12 }} nestedScrollEnabled>
        <T selectable style={{ fontFamily: F.regular, fontSize: 12, color: C.ink2 }}>{data}</T>
      </ScrollView>
      <View style={{ marginTop: 12 }}>
        <Btn title="Panoya kopyala" icon="copy" onPress={() => { void Clipboard.setStringAsync(data).then(() => toast('Kopyalandı')).catch(() => toast('Kopyalanamadı.')); }} />
      </View>
    </Sheet>
  );
}

export function WipeSheet({ onClose, onConfirm }: { onClose(): void; onConfirm(): void }) {
  return (
    <Sheet onClose={onClose} label="Tümünü sil">
      <SheetHead title="Her şey silinsin mi?" sub="Geri alınamaz." onClose={onClose} />
      <View style={{ gap: 10 }}>
        <HoldButton label="Basılı tut" icon="trash" danger onDone={onConfirm} />
        <Btn title="Vazgeç" kind="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}
