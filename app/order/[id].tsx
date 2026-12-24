import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../../src/api';
import { CourierPicker } from '../../src/components/CourierPicker';
import { useOrderFlow } from '../../src/components/OrderFlow';
import { useUI } from '../../src/components/Sheet';
import { Button, Card, Divider, Empty, Field, Page, PopCheck, StatusBadge } from '../../src/components/ui';
import { callPhone } from '../../src/lib/device';
import { localPhone, timeAgo, tzs } from '../../src/lib/format';
import { tap } from '../../src/lib/haptics';
import { useApp } from '../../src/state/app';
import { spacing, useTheme } from '../../src/theme';
import type { OrderStatus } from '../../src/types';

const STEPS: { s: OrderStatus[]; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { s: ['received'], label: 'Imepokelewa', icon: 'receipt-outline' },
  { s: ['preparing'], label: 'Inaandaliwa', icon: 'flame-outline' },
  { s: ['ready', 'on_the_way', 'arrived'], label: 'Njiani', icon: 'bicycle-outline' },
  { s: ['delivered'], label: 'Imefika', icon: 'checkmark-circle-outline' },
];
const rank = (s: OrderStatus) => ({ pending_payment: -1, received: 0, preparing: 1, ready: 2, on_the_way: 2, arrived: 2, delivered: 3, cancelled: -1 }[s]);

export default function OrderDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orders, user, refresh, menu } = useApp();
  const { toast, confirm } = useUI();
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const { start, node } = useOrderFlow();
  const o = orders.find((x) => x.id === id);
  if (!o || !user) return <Page><Empty icon="receipt-outline" title="Oda haipatikani" /></Page>;

  const set = async (status: OrderStatus, msg: string) => {
    setBusy(true);
    try { await api.setOrderStatus(o.id, status); await refresh(); toast(msg); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  const cancel = async () => {
    setBusy(true);
    try { await api.cancelOrder(o.id); await refresh(); toast('Oda imesitishwa'); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  const again = () => {
    const m = o.lines.map((l) => menu.find((x) => x.id === l.menuItemId)).find((x) => x && x.kind === 'food' && x.available);
    if (m) start(m); else toast('Mlo huo haupatikani tena.', 'err');
  };
  const r = rank(o.status);
  const delivery = o.fulfillment === 'delivery';

  const admin = user.role === 'admin' && o.status !== 'cancelled' && o.status !== 'delivered' ? (
    <View style={{ gap: 10 }}>
      {o.status === 'received' ? <Button icon="flame" title="Anza kuandaa" loading={busy} onPress={() => set('preparing', 'Inaandaliwa')} /> : null}
      {o.status === 'preparing' ? <Button icon="restaurant" title="Oda iko tayari" loading={busy} onPress={() => set('ready', 'Oda iko tayari')} /> : null}
      {o.status === 'ready' && delivery ? <Button icon="bicycle" title="Mpe msambazaji" onPress={() => setPicker(true)} /> : null}
      {o.status === 'ready' && !delivery ? <Button icon="checkmark" title="Imechukuliwa na mteja" loading={busy} onPress={() => set('delivered', 'Imekabidhiwa')} /> : null}
      {['on_the_way', 'arrived'].includes(o.status) ? <Button kind="soft" icon="swap-horizontal" title="Badilisha msambazaji" onPress={() => setPicker(true)} /> : null}
      <Button kind="ghost" icon="close" title="Sitisha oda" onPress={() => confirm({ title: 'Sitisha oda?', message: 'Mteja atajulishwa. Rejesha malipo kwa mkono ikihitajika.', confirm: 'Sitisha', danger: true, onConfirm: () => void set('cancelled', 'Oda imesitishwa') })} />
    </View>
  ) : null;
  const courier = user.role === 'courier' && o.courierId === user.id ? (
    <View style={{ gap: 10 }}>
      {o.status === 'on_the_way' ? <Button icon="location" title="Nimefika" loading={busy} onPress={() => set('arrived', 'Mteja amejulishwa')} /> : null}
      {o.status === 'arrived' ? <Button icon="checkmark-circle" title="Delivered" loading={busy} onPress={() => set('delivered', 'Asante, oda imekamilika')} /> : null}
    </View>
  ) : null;

  return (
    <Page>
      {user.role === 'customer' && o.status === 'delivered' && Date.now() - new Date(o.updatedAt).getTime() < 600000 ? <View style={{ alignItems: 'center', marginBottom: spacing.md }}><PopCheck size={72} /></View> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
        <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{o.code}</Text><StatusBadge status={o.status} />
      </View>
      {r >= 0 && delivery || (r >= 0 && !delivery) ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {STEPS.map((st, i) => {
              const on = r >= i;
              return (
                <View key={st.label} style={{ flex: 1, alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${st.label}${on ? ', imekamilika' : ''}`}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: on ? c.brand : c.input, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={st.icon} size={18} color={on ? '#fff' : c.sub} /></View>
                  <Text style={{ color: on ? c.text : c.sub, fontSize: 11, fontWeight: '700', textAlign: 'center' }}>{st.label}</Text>
                </View>
              );
            })}
          </View>
          {o.status === 'arrived' ? <Text style={{ color: c.brand, fontWeight: '800', textAlign: 'center', marginTop: 12 }}>Msambazaji amefika, tafadhali mpokee.</Text> : null}
        </Card>
      ) : null}

      <Card>
        <Text style={{ color: c.text, fontWeight: '800', marginBottom: 6 }}>Mteja</Text>
        <Text style={{ color: c.text }}>{o.customerName}</Text>
        <Text style={{ color: c.sub }}>{localPhone(o.customerPhone)}</Text>
        {user.role !== 'customer' && o.customerPhone ? <Button small kind="soft" icon="call" title="Piga simu" onPress={() => callPhone(o.customerPhone)} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}
        <Divider />
        <Text style={{ color: c.text, fontWeight: '800', marginTop: 10, marginBottom: 4 }}>{delivery ? 'Anapelekewa' : 'Anachukua mwenyewe'}</Text>
        {delivery ? <Text style={{ color: c.sub }}>{[o.ward, o.district, o.region].filter(Boolean).join(', ')}</Text> : null}
        {o.note ? <Text style={{ color: c.text, marginTop: 4, fontStyle: 'italic' }}>“{o.note}”</Text> : null}
        <Text style={{ color: c.sub, fontSize: 12, marginTop: 6 }}>{timeAgo(o.createdAt)}</Text>
      </Card>

      {o.courierName ? (
        <Card>
          <Text style={{ color: c.text, fontWeight: '800' }}>Msambazaji</Text>
          <Text style={{ color: c.text, marginTop: 4 }}>{o.courierName}</Text>
          {o.courierPhone && user.role !== 'courier' ? <Button small kind="soft" icon="call" title={`Piga ${localPhone(o.courierPhone)}`} onPress={() => callPhone(o.courierPhone!)} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}
        </Card>
      ) : null}

      <Card>
        <Text style={{ color: c.text, fontWeight: '800', marginBottom: 6 }}>Ulichagua</Text>
        {o.lines.map((l) => (
          <View key={l.menuItemId} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
            <Text style={{ color: c.text }}>{l.qty} × {l.name}</Text><Text style={{ color: c.text }}>{tzs(l.unitPrice * l.qty)}</Text>
          </View>
        ))}
        <Divider />
        <Row2 label="Bei ya vyakula" v={tzs(o.subtotal)} />
        <Row2 label="Usafiri" v={tzs(o.deliveryFee)} />
        <Row2 label="Jumla" v={tzs(o.total)} bold />
        <Row2 label="Malipo" v={o.paymentStatus === 'paid' ? 'Yamelipwa' : o.paymentStatus === 'pending' ? 'Yanasubiriwa' : o.paymentStatus === 'failed' ? 'Yameshindwa' : 'Hayajalipwa'} />
      </Card>

      {o.status === 'delivered' && user.role === 'customer' && !o.rating ? <RatingCard orderId={o.id} /> : null}
      {o.rating ? (
        <Card>
          <Text style={{ color: c.text, fontWeight: '800' }}>Maoni ya mteja</Text>
          <Text style={{ color: c.brand, fontSize: 20, marginTop: 4 }}>{'★'.repeat(o.rating)}{'☆'.repeat(5 - o.rating)}</Text>
          {o.ratingComment ? <Text style={{ color: c.text, marginTop: 4, fontStyle: 'italic' }}>“{o.ratingComment}”</Text> : null}
        </Card>
      ) : null}
      {user.role === 'customer' && o.status === 'received' ? <Button kind="ghost" icon="close" title="Sitisha oda" loading={busy} onPress={() => confirm({ title: 'Sitisha oda?', message: 'Admin atakurudishia malipo yako.', confirm: 'Sitisha', danger: true, onConfirm: () => void cancel() })} /> : null}
      {user.role === 'customer' && (o.status === 'delivered' || o.status === 'cancelled') ? <Button icon="refresh" title="Agiza tena" onPress={again} /> : null}

      {user.role === 'customer' ? <Button kind="ghost" icon="chatbubble-ellipses-outline" title="Una swali kuhusu oda hii?" onPress={() => router.push({ pathname: '/chat/[threadId]', params: { threadId: user.id } })} /> : null}
      {admin}{courier}
      <CourierPicker order={o} visible={picker} onClose={() => setPicker(false)} />
      {node}
    </Page>
  );
}
const Row2 = ({ label, v, bold }: { label: string; v: string; bold?: boolean }) => {
  const { c } = useTheme();
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}><Text style={{ color: bold ? c.text : c.sub, fontWeight: bold ? '800' : '400' }}>{label}</Text><Text style={{ color: bold ? c.brand : c.text, fontWeight: bold ? '800' : '400' }}>{v}</Text></View>;
};

function RatingCard({ orderId }: { orderId: string }) {
  const { c } = useTheme();
  const { refresh } = useApp();
  const { toast } = useUI();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try { await api.rateOrder(orderId, stars, comment); await refresh(); toast('Asante kwa maoni yako'); }
    catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Card>
      <Text style={{ color: c.text, fontWeight: '800', marginBottom: 8 }}>Chakula kilikuwaje?</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 12 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Nyota ${n}`} onPress={() => { tap(); setStars(n); }} hitSlop={6}>
            <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={36} color={c.brand} />
          </Pressable>
        ))}
      </View>
      <Field label="" value={comment} onChangeText={setComment} placeholder="Maoni (si lazima)" maxLength={300} />
      <Button title="Tuma" onPress={send} loading={busy} disabled={stars < 1} />
    </Card>
  );
}
