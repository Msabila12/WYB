import React from 'react';
import { RoleTabs } from '../../src/components/TabsLayout';
import { useApp } from '../../src/state/app';

export default function CourierTabs() {
  const { orders } = useApp();
  const act = orders.filter((o) => ['on_the_way', 'arrived'].includes(o.status)).length;
  return <RoleTabs role="courier" tabs={[
    { name: 'active', title: 'Oda zangu', icon: 'bicycle-outline', iconOn: 'bicycle', badge: act },
    { name: 'history', title: 'Historia', icon: 'time-outline', iconOn: 'time' },
    { name: 'messages', title: 'Ujumbe', icon: 'chatbubble-outline', iconOn: 'chatbubble' },
    { name: 'account', title: 'Akaunti', icon: 'person-outline', iconOn: 'person' },
  ]} />;
}
