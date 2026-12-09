import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/app';
import { useTheme } from '../theme';
import type { Role } from '../types';
import type { IconName } from './ui';

export interface TabDef { name: string; title: string; icon: IconName; iconOn: IconName; badge?: number }

/** Shared bottom-tab shell with role guard. */
export function RoleTabs({ role, tabs, hidden = [] }: { role: Role; tabs: TabDef[]; hidden?: string[] }) {
  const { c } = useTheme();
  const { user, ready } = useApp();
  const inset = useSafeAreaInsets();
  if (ready && role !== 'customer' && user?.role !== role) return <Redirect href="/" />;
  if (ready && role === 'customer' && user && user.role !== 'customer') return <Redirect href="/" />;
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: c.brand, tabBarInactiveTintColor: c.sub,
      tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, height: 68 + inset.bottom, paddingBottom: inset.bottom + 8, paddingTop: 8 },
      tabBarLabelStyle: { fontSize: 10.5, fontWeight: '700' },
    }}>
      {tabs.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{
          title: t.title, tabBarBadge: t.badge ? t.badge : undefined, tabBarBadgeStyle: { backgroundColor: c.brand, color: '#fff' },
          tabBarIcon: ({ focused, color }) => <Ionicons name={focused ? t.iconOn : t.icon} size={22} color={String(color)} />,
        }} />
      ))}
      {hidden.map((h) => <Tabs.Screen key={h} name={h} options={{ href: null }} />)}
    </Tabs>
  );
}
