// Yakınımdakiler: asks for location once, keeps only a city-sized area name.
import * as Location from 'expo-location';
import { geohash } from '../domain/geohash.ts';

/** null when the person said no (or the phone could not tell) */
export async function findCell(ask: boolean): Promise<string | null> {
  try {
    const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = (await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600e3 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }));
    return pos ? geohash(pos.coords.latitude, pos.coords.longitude) : null;
  } catch { return null; }
}
