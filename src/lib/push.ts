import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

let chatOpen = false;
/** Called by the Chat screen while it is focused, so message alerts for it are not shown. */
export const setChatOpen = (v: boolean) => { chatOpen = v; };

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const d = (n.request.content.data ?? {}) as { local?: boolean; orderId?: string | null };
      let show = true;
      // App open: the in-app (local) alert covers it, so hide the duplicate remote push.
      if (!d.local && AppState.currentState === 'active') show = false;
      // Reading a chat: don't alert for chat messages (they have no orderId).
      if (d.local && !d.orderId && chatOpen) show = false;
      return { shouldPlaySound: show, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
    },
  });
}

/** Local heads-up while the app is open (remote push covers the closed-app case). */
export async function showLocal(title: string, body: string, orderId?: string | null) {
  if (Platform.OS === 'web') return;
  try { await Notifications.scheduleNotificationAsync({ content: { title, body, data: { local: true, orderId: orderId ?? null } }, trigger: null }); } catch { /* permission denied */ }
}

/** Returns an Expo push token, or null (web, simulator, Expo Go without projectId, or permission denied). */
export async function registerForPush(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'WYB', importance: Notifications.AndroidImportance.HIGH });
    }
    const cur = await Notifications.getPermissionsAsync();
    const status = cur.granted ? 'granted' : (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    if (!projectId) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}