import React from 'react';
import { RoleTabs } from '../../src/components/TabsLayout';
import { useApp } from '../../src/state/app';

export default function AdminTabs() {
  const { orders } = useApp();
  const fresh = orders.filter((o) => o.status === 'received').length;
  return <RoleTabs role="admin" tabs={[
    { name: 'orders', title: 'Oda', icon: 'receipt-outline', iconOn: 'receipt', badge: fresh },
    { name: 'menu', title: 'Menyu', icon: 'restaurant-outline', iconOn: 'restaurant' },
    { name: 'couriers', title: 'Wasambazaji', icon: 'bicycle-outline', iconOn: 'bicycle' },
    { name: 'messages', title: 'Ujumbe', icon: 'chatbubble-outline', iconOn: 'chatbubble' },
    { name: 'more', title: 'Zaidi', icon: 'grid-outline', iconOn: 'grid' },
  ]} />;
}
