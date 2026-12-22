import React from 'react';
import { Text, View } from 'react-native';
import { OrderCard } from '../../src/components/OrderCard';
import { Button, Empty, H1, Page } from '../../src/components/ui';
import { useDeliveryStats } from '../../src/lib/useStats';
import { useApp } from '../../src/state/app';
import { spacing, useTheme } from '../../src/theme';

export default function History() {
  const { c } = useTheme();
  const { orders, hasMoreOrders, loadMoreOrders } = useApp();
  const done = orders.filter((o) => o.status === 'delivered');
  const st = useDeliveryStats();
  const stats: [string, number, boolean][] = [['Leo', st.today, true], ['Wiki hii', st.week, false], ['Mwezi huu', st.month, false]];
  return (
    <Page>
      <H1 sub="Oda ulizokamilisha">Historia</H1>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg }}>
        {stats.map(([l, n, hi]) => (
          <View key={l} style={{ flex: 1, backgroundColor: hi ? c.brand : c.card, borderRadius: 16, padding: spacing.md, borderWidth: hi ? 0 : 1, borderColor: c.border }}>
            <Text style={{ color: hi ? '#fff' : c.text, fontSize: 26, fontWeight: '900' }}>{n}</Text><Text style={{ color: hi ? '#fff' : c.sub, fontSize: 12 }}>{l}</Text>
          </View>
        ))}
      </View>
      {done.length ? done.map((o) => <OrderCard key={o.id} order={o} who="courier" />) : <Empty icon="time-outline" title="Bado hujakamilisha oda" />}
      {hasMoreOrders ? <Button kind="ghost" title="Onyesha zaidi" onPress={loadMoreOrders} /> : null}
    </Page>
  );
}
