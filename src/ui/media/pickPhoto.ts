import * as ImagePicker from 'expo-image-picker';
import type { Block } from '../../domain/types.ts';
import { uid } from '../../domain/rules.ts';
import { saveFromUri } from '../../data/assets';

/** Choose a photo from the library; it is copied into the app. null if cancelled. */
export async function pickPhoto(): Promise<Block | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.86, allowsMultipleSelection: false });
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  const id = await saveFromUri(a.uri, 'jpg');
  return { id: uid(), type: 'photo', assetId: id, aspect: a.width && a.height ? a.width / a.height : 1.33 };
}
