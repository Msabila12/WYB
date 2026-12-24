import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { localPhone, timeAgo, tzs } from '../lib/format';
import { callPhone } from '../lib/device';
import { spacing, useTheme } from '../theme';
import type { Order } from '../types';
import { Button, Card, StatusBadge } from './ui';

export function OrderCard({ order, who = 'customer', action }: { order: Order; who?: 'customer' | 'admin' | 'courier'; action?: { title: string; icon?: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void; loading?: boolean } }) {
  const { c } = useTheme();
  const summary = order.lines.map((l) => `${l.qty} × ${l.name}`).join(', ');
  return (
    <Card onPress={() => router.push({ pathname: '/order/[id]', params: { id: order.id } })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: c.sub, fontSize: 12, fontWeight: '700' }}>{order.code}</Text>
        <StatusBadge status={order.status} />
      </View>
      {who !== 'customer' ? <Text style={{ color: c.text, fontSize: 17, fontWeight: '800', marginTop: 6 }}>{order.customerName}</Text> : null}
      <Text style={{ color: c.sub, marginTop: 4 }} numberOfLines={2}>{summary}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
        <Ionicons name={order.fulfillment === 'delivery' ? 'bicycle-outline' : 'walk-outline'} size={14} color={c.sub} />
        <Text style={{ color: c.sub, fontSize: 12, flex: 1 }} numberOfLines={1}>
          {order.fulfillment === 'delivery' ? `${order.ward ? order.ward + ', ' : ''}${order.district}` : 'Anachukua mwenyewe'} · {timeAgo(order.createdAt)}
        </Text>
        <Text style={{ color: c.brand, fontWeight: '800' }}>{tzs(order.total)}</Text>
      </View>
      {order.note ? <Text style={{ color: c.text, fontSize: 12, marginTop: 6, fontStyle: 'italic' }}>“{order.note}”</Text> : null}
      {(action || (who === 'admin' && order.courierName)) ? (
        <View style={{ marginTop: spacing.md, gap: 8 }}>
          {who === 'admin' && order.courierName ? <Text style={{ color: c.brand, fontWeight: '700', fontSize: 12 }}>Msambazaji: {order.courierName}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {action ? <Button small icon={action.icon} title={action.title} onPress={action.onPress} loading={action.loading} style={{ flex: 1 }} /> : null}
            {who !== 'customer' && order.customerPhone ? <Button small kind="ghost" icon="call" title={localPhone(order.customerPhone)} onPress={() => callPhone(order.customerPhone)} style={{ flex: action ? undefined : 1 }} /> : null}
          </View>
        </View>
      ) : null}
    </Card>
  );
}
