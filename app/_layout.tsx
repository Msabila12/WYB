import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { UIProvider } from '../src/components/Sheet';
import { AppProvider } from '../src/state/app';
import { useTheme } from '../src/theme';

function Shell() {
  const { c } = useTheme();
  return (
    <>
      <StatusBar style={c.mode === 'dark' ? 'light' : 'dark'} />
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
