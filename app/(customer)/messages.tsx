import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chat } from '../../src/components/Chat';
import { Button, Empty, H1, Page } from '../../src/components/ui';
import { useApp } from '../../src/state/app';
import { spacing, useTheme } from '../../src/theme';

export default function Messages() {
  const { user } = useApp();
  const { c } = useTheme();
  const inset = useSafeAreaInsets();
  if (!user) return <Page><H1>Ujumbe</H1><Empty icon="chatbubbles-outline" title="Ingia kutuandikia" /><Button title="Ingia" onPress={() => router.push('/(auth)/login')} /></Page>;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: inset.top + spacing.md }}>
      <View style={{ paddingHorizontal: spacing.lg }}><H1 sub="Swali, maoni au msaada kuhusu oda yako.">Tuongee</H1></View>
      <Chat threadId={user.id} emptyTitle="Karibu, una swali?" emptySub="Tuma ujumbe kwa timu ya WYB." />
    </View>
  );
}
