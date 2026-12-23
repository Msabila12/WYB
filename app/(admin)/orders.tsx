import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../../src/api';
import { CourierPicker } from '../../src/components/CourierPicker';
import { OrderCard } from '../../src/components/OrderCard';
import { useUI } from '../../src/components/Sheet';
import { Button, Chip, ChipRow, Empty, H1, ListSkeleton, Page } from '../../src/components/ui';
import { useDeliveryStats } from '../../src/lib/useStats';
import { useApp } from '../../src/state/app';
import { spacing, useTheme } from '../../src/theme';
import type { Order, OrderStatus } from '../../src/types';

const TABS: { key: string; label: string; match: OrderStatus[] }[] = [
  { key: 'new', label: 'Mpya', match: ['received'] }, { key: 'cook', label: 'Jikoni', match: ['preparing'] }, { key: 'ready', label: 'Tayari', match: ['ready'] },
  { key: 'way', label: 'Njiani', match: ['on_the_way', 'arrived'] }, { key: 'done', label: 'Zimefika', match: ['delivered', 'cancelled'] },
];

export default function AdminOrders() {
  const { c } = useTheme();
  const { orders, user, refresh, hasMoreOrders, loadMoreOrders, liveLoaded } = useApp();
  const { toast } = useUI();
  const stats = useDeliveryStats();
  const [tab, setTab] = useState('new');
  const [busy, setBusy] = useState<string | null>(null);
  const [assign, setAssign] = useState<Order | null>(null);
  const cur = TABS.find((t) => t.key === tab)!;
  const list = orders.filter((o) => cur.match.includes(o.status));
  const inProgress = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length;
  const doneToday = stats.todayAll;

  const step = async (o: Order, s: OrderStatus, msg: string) => {
    setBusy(o.id);
    try { await api.setOrderStatus(o.id, s); await refresh(); toast(msg); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(null); }
  };
  const actionFor = (o: Order) => {
    const loading = busy === o.id;
    if (o.status === 'received') return { title: 'Anza kuandaa', icon: 'flame' as const, loading, onPress: () => step(o, 'preparing', 'Inaandaliwa') };
    if (o.status === 'preparing') return { title: 'Oda iko tayari', icon: 'restaurant' as const, loading, onPress: () => step(o, 'ready', 'Oda iko tayari') };
    if (o.status === 'ready') return o.fulfillment === 'delivery' ? { title: 'Mpe msambazaji', icon: 'bicycle' as const, loading, onPress: async () => setAssign(o) } : { title: 'Imechukuliwa', icon: 'checkmark' as const, loading, onPress: () => step(o, 'delivered', 'Imekabidhiwa') };
    return undefined;
  };
  return (
    <Page>
      <H1 sub="Muhtasari wa huduma za WYB">{`Karibu, ${user?.fullName.split(' ')[0] ?? ''}.`}</H1>
      <View style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg }}>
        <View style={{ flex: 1, backgroundColor: c.soft, borderRadius: 18, padding: spacing.lg }}><Text style={{ color: c.brand, fontSize: 30, fontWeight: '900' }}>{inProgress}</Text><Text style={{ color: c.text }}>Zinaendelea</Text></View>
        <View style={{ flex: 1, backgroundColor: c.card, borderRadius: 18, padding: spacing.lg, borderWidth: 1, borderColor: c.border }}><Text style={{ color: c.ok, fontSize: 30, fontWeight: '900' }}>{doneToday}</Text><Text style={{ color: c.text }}>Zimefikishwa leo</Text></View>
      </View>
      <ChipRow>{TABS.map((t) => <Chip key={t.key} label={`${t.label} ${orders.filter((o) => t.match.includes(o.status)).length || ''}`.trim()} active={tab === t.key} onPress={() => setTab(t.key)} />)}</ChipRow>
      <View style={{ height: spacing.sm }} />
      {!liveLoaded ? <ListSkeleton /> : list.length ? list.map((o) => <OrderCard key={o.id} order={o} who="admin" action={actionFor(o)} />) : <Empty icon="receipt-outline" title="Hakuna oda hapa" sub="Oda zilizolipiwa zitaonekana hapa mara moja." />}
      {tab === 'done' && hasMoreOrders ? <Button kind="ghost" title="Onyesha zaidi" onPress={loadMoreOrders} /> : null}
      <CourierPicker order={assign} visible={!!assign} onClose={() => setAssign(null)} />
    </Page>
  );
}
