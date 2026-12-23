import { router } from 'expo-router';
import React, { useState } from 'react';
import { OrderCard } from '../../src/components/OrderCard';
import { Button, Empty, H1, ListSkeleton, Page, Segmented } from '../../src/components/ui';
import { useApp } from '../../src/state/app';

export default function Orders() {
  const { orders, user, hasMoreOrders, loadMoreOrders, liveLoaded } = useApp();
  const [tab, setTab] = useState<'active' | 'history'>('active');
  if (!user) return <Page><H1>Oda zangu</H1><Empty icon="lock-closed-outline" title="Ingia kuona oda zako" /><Button title="Ingia" onPress={() => router.push('/(auth)/login')} /></Page>;
  const paid = orders.filter((o) => o.paymentStatus === 'paid' || o.paymentStatus === 'pending');
  const act = paid.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const hist = paid.filter((o) => ['delivered', 'cancelled'].includes(o.status));
  const list = tab === 'active' ? act : hist;
  return (
    <Page>
      <H1 sub="Fuatilia chakula chako">Oda zangu</H1>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'active', label: `Zinaendelea (${act.length})` }, { value: 'history', label: 'Historia' }]} />
      {!liveLoaded ? <ListSkeleton /> : list.length ? list.map((o) => <OrderCard key={o.id} order={o} />) : <Empty icon="receipt-outline" title={tab === 'active' ? 'Hakuna oda zinazoendelea' : 'Bado hakuna historia'} sub="Oda zako zitaonekana hapa." />}
      {tab === 'history' && hasMoreOrders ? <Button kind="ghost" title="Onyesha zaidi" onPress={loadMoreOrders} /> : null}
    </Page>
  );
}
