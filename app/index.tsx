import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Logo } from '../src/components/ui';
import { useApp } from '../src/state/app';
import { useTheme } from '../src/theme';

export default function Index() {
  const { ready, user, onboarded } = useApp();
  const { c } = useTheme();
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', gap: 16 }}><Logo size={34} /><ActivityIndicator color={c.brand} /></View>;
  if (user?.role === 'admin') return <Redirect href="/(admin)/orders" />;
  if (user?.role === 'courier') return <Redirect href="/(courier)/active" />;
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <Redirect href="/(customer)/home" />;
}
