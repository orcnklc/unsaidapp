// iPhone / Android: real notifications for seal openings and reminders, even when the app is closed.
// Everything is scheduled on the device; nothing goes to a server.
import * as Notifications from 'expo-notifications';
import type { Unsaid } from '../domain/types.ts';
import { NOTE_TEXT, planNotifications } from '../domain/notify.ts';

// while the app is open, v3's own banner shows instead of the system one
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function askNotifyPermission(): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch { return false; }
}

let last = '';
/** Re-plans every notification from the current Unsaids (cheap: only when the plan changed). */
export async function syncNotifications(list: Unsaid[], now: number): Promise<void> {
  // the demo clock in Sen can run ahead; phones only know real time
  const offset = now - Date.now();
  const plan = planNotifications(list, now).map(p => ({ ...p, at: p.at - offset })).filter(p => p.at > Date.now() + 1000);
  const sig = JSON.stringify(plan);
  if (sig === last) return;
  try {
    if (plan.length && !(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const p of plan.slice(0, 60)) {
      await Notifications.scheduleNotificationAsync({
        identifier: p.key,
        content: { title: 'unsaid', body: NOTE_TEXT[p.kind], data: { id: p.id, kind: p.kind } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at },
      });
    }
    last = sig;
  } catch { /* keep the in-app banner as the fallback */ }
}

/** Tapping a notification opens that Unsaid. */
export function onNotificationOpen(cb: (id: string) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener(r => {
    const id = r.notification.request.content.data?.id;
    if (typeof id === 'string') cb(id);
  });
  void Notifications.getLastNotificationResponseAsync().then(r => {
    const id = r?.notification.request.content.data?.id;
    if (typeof id === 'string') cb(id);
  }).catch(() => {});
  return () => sub.remove();
}
