import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useApp } from '../state/app';
import type { Order, Profile } from '../types';
import { PickerSheet, useUI } from './Sheet';

/** Lists active couriers (free first, then those covering the order's district) and assigns the chosen one. */
export function CourierPicker({ order, visible, onClose, onDone }: { order: Order | null; visible: boolean; onClose: () => void; onDone?: () => void }) {
  const { orders, refresh } = useApp();
  const { toast } = useUI();
  const [staff, setStaff] = useState<Profile[]>([]);
  useEffect(() => { if (visible) api.listStaff().then((s) => setStaff(s.filter((x) => x.role === 'courier' && x.active))).catch(() => setStaff([])); }, [visible]);
  if (!order) return null;
  const load = (id: string) => orders.filter((o) => o.courierId === id && ['on_the_way', 'arrived'].includes(o.status)).length;
  const covers = (p: Profile) => (!p.regions.length && !p.districts.length) || p.districts.includes(order.district) || p.regions.includes(order.region);
  const sorted = [...staff].sort((a, b) => Number(covers(b)) - Number(covers(a)) || load(a.id) - load(b.id));
  return (
    <PickerSheet visible={visible} onClose={onClose} title="Mpe msambazaji" sub="Wasambazaji walio huru wanaonekana kwanza" searchable={false}
      options={sorted.map((p) => ({ value: p.id, label: p.fullName, hint: `${load(p.id) ? `Ana oda ${load(p.id)}` : 'Yuko huru'}${covers(p) ? '' : ' · hafanyi kazi eneo hili'}` }))}
      selected={order.courierId ? [order.courierId] : []}
      onDone={async ([id]) => { try { await api.assignCourier(order.id, id); await refresh(); toast('Msambazaji amepewa oda'); onDone?.(); } catch (e) { toast((e as Error).message, 'err'); } }} />
  );
}
