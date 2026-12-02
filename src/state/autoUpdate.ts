// On launch, the preview build looks for a newer version and switches to it right away,
// so new work shows up just by opening the app. Does nothing in development or on web.
import * as Updates from 'expo-updates';

export async function applyLatestUpdate(): Promise<void> {
  if (__DEV__ || !Updates.isEnabled) return;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
  } catch {
    // offline or server unreachable: keep running the version we have
  }
}
