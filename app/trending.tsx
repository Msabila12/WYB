import React from 'react';
import { Page, Empty, Button } from '../src/components/ui';
import { MealRow } from '../src/components/Meal';
import { useOrderFlow } from '../src/components/OrderFlow';
import { useApp } from '../src/state/app';
import { Text, View } from 'react-native';
import { useTheme } from '../src/theme';

export default function Trending() {
  const { menu } = useApp();
  const { c } = useTheme();
  const { start, node } = useOrderFlow();
  const top = menu.filter((m) => m.kind === 'food' && m.available).sort((a, b) => b.orderCount - a.orderCount).slice(0, 12);
  return (
    <Page>
      {!top.length ? <Empty icon="flame-outline" title="Bado hakuna takwimu" /> : top.map((m, i) => (
        <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: c.brand, fontWeight: '900', width: 22, textAlign: 'center' }}>{i + 1}</Text>
          <View style={{ flex: 1 }}><MealRow item={m} right={<Button small title="Weka oda" onPress={() => start(m)} />} /></View>
        </View>
      ))}
      {node}
    </Page>
  );
}
