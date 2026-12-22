import * as Notifications from 'expo-notifications';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineBanner } from '../src/components/OfflineBanner';
import { UIProvider } from '../src/components/Sheet';
import { AppProvider, useApp } from '../src/state/app';
import { useTheme } from '../src/theme';

// constant per platform, so hook order never changes
const useLastResponse = Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

function useOpenFromNotification() {
  const { ready, user } = useApp();
  const last = useLastResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !user || !last) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const d = (last.notification.request.content.data ?? {}) as { orderId?: string | null };
    if (d.orderId) router.push({ pathname: '/order/[id]', params: { id: d.orderId } });
    else router.push(user.role === 'admin' ? '/(admin)/messages' : user.role === 'courier' ? '/(courier)/messages' : '/(customer)/messages');
  }, [last, ready, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Shell() {
  const { c } = useTheme();
  useOpenFromNotification();
  return (
    <>
      <StatusBar style={c.mode === 'dark' ? 'light' : 'dark'} />
      <OfflineBanner />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="order/[id]" options={{ headerShown: true, title: 'Oda' }} />
        <Stack.Screen name="chat/[threadId]" options={{ headerShown: true, title: 'Ujumbe' }} />
        <Stack.Screen name="notifications" options={{ headerShown: true, title: 'Taarifa' }} />
        <Stack.Screen name="admin/areas" options={{ headerShown: true, title: 'Maeneo ya huduma' }} />
        <Stack.Screen name="admin/team" options={{ headerShown: true, title: 'Wasimamizi' }} />
        <Stack.Screen name="admin/slides" options={{ headerShown: true, title: 'Utangulizi wa programu' }} />
        <Stack.Screen name="admin/settings" options={{ headerShown: true, title: 'Mipangilio ya huduma' }} />
        <Stack.Screen name="trending" options={{ headerShown: true, title: 'Vinavyoagizwa zaidi' }} />
      </Stack>
    </>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <UIWrap />
      </AppProvider>
    </SafeAreaProvider>
  );
}
function UIWrap() { return <UIProvider><Shell /></UIProvider>; }
