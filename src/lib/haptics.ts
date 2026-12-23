import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const on = Platform.OS !== 'web';
export const tap = () => { if (on) void Haptics.selectionAsync().catch(() => {}); };
export const success = () => { if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
export const warn = () => { if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); };
