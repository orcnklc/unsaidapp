import { View } from 'react-native';
import { Btn } from '../kit';
import { HoldButton, Sheet, SheetHead } from '../Sheet';

/** Unut: hold to let it go for good. */
export function DeleteSheet({ onClose, onConfirm }: { onClose(): void; onConfirm(): void }) {
  return (
    <Sheet onClose={onClose} label="Silme onayı">
      <SheetHead title="Unutulsun mu?" sub="Geri alınamaz." onClose={onClose} />
      <View style={{ gap: 10 }}>
        <HoldButton label="Basılı tut" icon="wind" danger onDone={onConfirm} />
        <Btn title="Vazgeç" kind="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}
