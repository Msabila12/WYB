import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../src/api';
import { Empty, Page } from '../src/components/ui';
import { timeAgo } from '../src/lib/format';
import { useApp } from '../src/state/app';
import { useTheme } from '../src/theme';

export default function Notifications() {
  const { c } = useTheme();
  const { notifications, refresh } = useApp();
  useEffect(() => { const t = setTimeout(() => { void api.markNotificationsRead().then(refresh); }, 1200); return () => clearTimeout(t); }, [refresh]);
  return (
    <Page>
      {!notifications.length ? <Empty icon="notifications-outline" title="Hakuna taarifa bado" sub="Taarifa za oda zako zitaonekana hapa." /> : notifications.map((n) => (
        <Pressable key={n.id} accessibilityRole="button" onPress={() => n.orderId && router.push({ pathname: '/order/[id]', params: { id: n.orderId } })}
          style={{ flexDirection: 'row', gap: 12, padding: 14, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.border, marginBottom: 10 }}>
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="receipt-outline" size={18} color={c.brand} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '800' }}>{n.title}</Text>
            <Text style={{ color: c.sub, marginTop: 2 }}>{n.body}</Text>
            <Text style={{ color: c.sub, fontSize: 11, marginTop: 4 }}>{timeAgo(n.createdAt)}</Text>
          </View>
          {!n.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.brand, marginTop: 6 }} /> : null}
        </Pressable>
      ))}
    </Page>
  );
}
