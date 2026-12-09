import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chat } from '../../src/components/Chat';
import { H1 } from '../../src/components/ui';
import { useApp } from '../../src/state/app';
import { spacing, useTheme } from '../../src/theme';

export default function CourierMessages() {
  const { user } = useApp();
  const { c } = useTheme();
  const inset = useSafeAreaInsets();
  if (!user) return null;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: inset.top + spacing.md }}>
      <View style={{ paddingHorizontal: spacing.lg }}><H1 sub="Tunaendelea kusaidiana">WYB Huduma</H1></View>
      <Chat threadId={user.id} emptyTitle="Tuandikie" emptySub="Una tatizo na oda? Tuambie hapa." />
    </View>
  );
}
