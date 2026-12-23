import React, { useState } from 'react';
import { api } from '../../src/api';
import { OrderCard } from '../../src/components/OrderCard';
import { useUI } from '../../src/components/Sheet';
import { Empty, H1, ListSkeleton, Page } from '../../src/components/ui';
import { useApp } from '../../src/state/app';
import type { Order } from '../../src/types';

export default function Active() {
  const { orders, refresh, user, liveLoaded } = useApp();
  const { toast } = useUI();
  const [busy, setBusy] = useState<string | null>(null);
  const list = orders.filter((o) => ['on_the_way', 'arrived'].includes(o.status));
  const act = async (o: Order) => {
    setBusy(o.id);
    try {
      await api.setOrderStatus(o.id, o.status === 'on_the_way' ? 'arrived' : 'delivered');
      await refresh(); toast(o.status === 'on_the_way' ? 'Mteja amejulishwa' : 'Asante, oda imekamilika');
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(null); }
  };
  return (
    <Page>
      <H1 sub="Oda ulizopewa zinazosubiri kufikishwa">{`Twende kazini${user ? ', ' + user.fullName.split(' ')[0] : ''}.`}</H1>
      {!liveLoaded ? <ListSkeleton /> : list.length ? list.map((o) => (
        <OrderCard key={o.id} order={o} who="courier" action={{ title: o.status === 'on_the_way' ? 'Nimefika' : 'Delivered', icon: o.status === 'on_the_way' ? 'location' : 'checkmark-circle', loading: busy === o.id, onPress: () => act(o) }} />
      )) : <Empty icon="bicycle-outline" title="Hakuna oda sasa" sub="Utapata arifa oda mpya ikiwekwa kwako." />}
    </Page>
  );
}
