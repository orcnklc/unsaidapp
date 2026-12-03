// New work shows up just by opening the app: on launch, and when it comes back after a while in the
// background, it looks for a newer version and switches to it right away. Nothing in development or on web.
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

let busy = false;

export async function applyLatestUpdate(): Promise<void> {
  if (__DEV__ || !Updates.isEnabled || busy) return;
  busy = true;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
  } catch {
    // offline or server unreachable: keep running the version we have
  } finally { busy = false; }
}

/** also look again when the app comes back after two minutes or more away */
export function watchForUpdates(): () => void {
  let away = 0;
  const sub = AppState.addEventListener('change', s => {
    if (s === 'background') away = Date.now();
    else if (s === 'active' && away && Date.now() - away > 120e3) { away = 0; void applyLatestUpdate(); }
  });
  return () => sub.remove();
}
