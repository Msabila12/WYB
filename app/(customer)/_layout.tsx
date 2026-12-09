import React from 'react';
import { RoleTabs } from '../../src/components/TabsLayout';
import { useApp } from '../../src/state/app';

export default function CustomerTabs() {
  const { orders } = useApp();
  const active = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status) && o.paymentStatus === 'paid').length;
  return <RoleTabs role="customer" tabs={[
    { name: 'home', title: 'Mwanzo', icon: 'restaurant-outline', iconOn: 'restaurant' },
    { name: 'orders', title: 'Oda zangu', icon: 'receipt-outline', iconOn: 'receipt', badge: active },
    { name: 'messages', title: 'Ujumbe', icon: 'chatbubble-outline', iconOn: 'chatbubble' },
    { name: 'settings', title: 'Mipangilio', icon: 'settings-outline', iconOn: 'settings' },
  ]} />;
}
