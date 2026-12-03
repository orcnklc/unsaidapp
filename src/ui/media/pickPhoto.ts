import { ActionSheetIOS, Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { Block } from '../../domain/types.ts';
import { uid } from '../../domain/rules.ts';
import { saveFromUri } from '../../data/assets';

type From = 'camera' | 'library';

/** Ask where the photo comes from: take one now, or choose from the library. */
function askSource(): Promise<From | null> {
  return new Promise(res => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: ['Fotoğraf çek', 'Galeriden seç', 'Vazgeç'], cancelButtonIndex: 2, userInterfaceStyle: 'dark' },
        i => res(i === 0 ? 'camera' : i === 1 ? 'library' : null));
    } else if (Platform.OS === 'android') {
      Alert.alert('Fotoğraf ekle', undefined, [
        { text: 'Fotoğraf çek', onPress: () => res('camera') },
        { text: 'Galeriden seç', onPress: () => res('library') },
        { text: 'Vazgeç', style: 'cancel', onPress: () => res(null) },
      ], { cancelable: true, onDismiss: () => res(null) });
    } else res('library');
  });
}

/** Take a photo or choose one; it is copied into the app. null if cancelled. Throws 'camera-denied' without permission. */
export async function pickPhoto(): Promise<Block | null> {
  const from = await askSource();
  if (!from) return null;
  let r: ImagePicker.ImagePickerResult;
  if (from === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('camera-denied');
    r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.86 });
  } else {
    r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.86, allowsMultipleSelection: false });
  }
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  const id = await saveFromUri(a.uri, 'jpg');
  return { id: uid(), type: 'photo', assetId: id, aspect: a.width && a.height ? a.width / a.height : 1.33 };
}
