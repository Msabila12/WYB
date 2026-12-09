import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { api } from '../api';
import { tzs, normalizePhone, localPhone } from '../lib/format';
import { wardsFor } from '../lib/regions';
import { useArea } from '../lib/useArea';
import { useApp } from '../state/app';
import { spacing, useTheme } from '../theme';
import type { Fulfillment, MenuItem, Order } from '../types';
import { PickerSheet, Sheet, useUI } from './Sheet';
import { Button, Chip, Divider, Field, Segmented, Stepper } from './ui';

type Phase = 'form' | 'paying' | 'success' | 'failed';

/** Three-step order sheet: what → how it reaches you → pay. Matches the flow shown in the video. */
export function OrderFlow({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const { c } = useTheme();
  const { menu, areas, user, refresh } = useApp();
  const { toast } = useUI();
  const area = useArea();
  const [step, setStep] = useState(1);
  const [phase, setPhase] = useState<Phase>('form');
  const [qty, setQty] = useState(1);
  const [drinks, setDrinks] = useState<Record<string, number>>({});
  const [skip, setSkip] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<Fulfillment>('delivery');
  const [ward, setWard] = useState('');
  const [addr, setAddr] = useState('');
  const [payPhone, setPayPhone] = useState('');
  const [wardPicker, setWardPicker] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});

  useEffect(() => {
    if (item) { setStep(1); setPhase('form'); setQty(1); setDrinks({}); setSkip([]); setNote(''); setMode('delivery'); setWard(''); setAddr(''); setOrder(null); setMsg(''); setErr({}); setPayPhone(user ? localPhone(user.phone) : ''); }
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const drinkItems = useMemo(() => menu.filter((m) => m.kind === 'drink' && m.available), [menu]);
  const fee = mode === 'delivery' ? areas.find((a) => a.region === area?.region && a.district === area?.district)?.deliveryFee ?? 0 : 0;
  const subtotal = (item ? item.price * qty : 0) + drinkItems.reduce((t, d) => t + d.price * (drinks[d.id] ?? 0), 0);
  const total = subtotal + fee;
  const fullNote = [...skip.map((s) => `bila ${s}`), note.trim()].filter(Boolean).join(', ');

  if (!item) return null;

  const next = () => {
    if (step === 1) return setStep(2);
    const e: Record<string, string> = {};
    if (mode === 'delivery' && !ward.trim()) e.ward = 'Chagua kata yako';
    if (!normalizePhone(payPhone)) e.phone = 'Weka namba sahihi ya malipo';
    setErr(e);
    if (!Object.keys(e).length) setStep(3);
  };

  const pay = async () => {
    if (!area) { toast('Chagua eneo kwanza.', 'err'); return; }
    setPhase('paying'); setMsg('');
    try {
      let o = order;
      if (!o) {
        o = await api.createOrder({
          lines: [{ menuItemId: item.id, qty }, ...Object.entries(drinks).filter(([, q]) => q > 0).map(([menuItemId, q]) => ({ menuItemId, qty: q }))],
          fulfillment: mode, region: area.region, district: area.district, ward: mode === 'delivery' ? ward.trim() : '', note: [fullNote, addr.trim()].filter(Boolean).join(' · '), payPhone,
        });
        setOrder(o);
      }
      const r = await api.payOrder(o.id, payPhone);
      void refresh();
      if (r.status === 'paid') setPhase('success'); else { setMsg(r.message ?? 'Malipo hayakukamilika.'); setPhase('failed'); }
    } catch (e) { setMsg((e as Error).message); setPhase('failed'); }
  };

  const title = phase === 'success' ? undefined : step === 1 ? 'Ungependa ipi?' : step === 2 ? 'Ikufikie vipi?' : 'Kila kitu kiko sawa?';
  const sub = step === 1 ? 'Mlo wako, kwa namna unayoipenda.' : step === 2 ? 'Hatua fupi, chakula kiko njiani.' : 'Kagua kabla ya kulipa.';
  const lines = [{ name: item.name, qty, price: item.price }, ...drinkItems.filter((d) => (drinks[d.id] ?? 0) > 0).map((d) => ({ name: d.name, qty: drinks[d.id], price: d.price }))];

  return (
    <Sheet visible onClose={phase === 'paying' ? () => {} : onClose} title={title} sub={phase === 'form' ? sub : undefined}
      footer={phase === 'form' ? (
        <View style={{ gap: 8 }}>
          <Button title={step === 3 ? `Lipa ${tzs(total)}` : `Endelea · ${tzs(total)}`} icon={step === 3 ? 'lock-closed' : 'arrow-forward'} onPress={step === 3 ? pay : next} />
          {step > 1 ? <Button kind="ghost" small title="Rudi" onPress={() => setStep(step - 1)} /> : null}
        </View>
      ) : undefined}>
      {phase === 'form' ? (
        <View>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: spacing.lg }}>
            {[1, 2, 3].map((n) => <View key={n} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: n <= step ? c.brand : c.border }} />)}
          </View>
          {step === 1 ? (
            <View>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{item.name}</Text>
              {item.description ? <Text style={{ color: c.sub }}>{item.description}</Text> : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: spacing.md }}>
                <Text style={{ color: c.brand, fontWeight: '800', fontSize: 16 }}>{tzs(item.price)}</Text>
                <Stepper value={qty} min={1} onChange={setQty} />
              </View>
              {drinkItems.length ? (
                <View style={{ marginBottom: spacing.md }}>
                  <Text style={{ color: c.text, fontWeight: '800', marginBottom: 4 }}>Ongeza vinywaji au vingine</Text>
                  {drinkItems.map((d) => (
                    <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}>
                      <View><Text style={{ color: c.text }}>{d.name}</Text><Text style={{ color: c.sub, fontSize: 12 }}>{tzs(d.price)}</Text></View>
                      <Stepper value={drinks[d.id] ?? 0} onChange={(n) => setDrinks((s) => ({ ...s, [d.id]: n }))} />
                    </View>
                  ))}
                </View>
              ) : null}
              <Text style={{ color: c.text, fontWeight: '800' }}>Nisivyovihitaji</Text>
              {item.ingredients.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
                  {item.ingredients.map((g) => <Chip key={g} label={g} active={skip.includes(g)} onPress={() => setSkip((s) => (s.includes(g) ? s.filter((x) => x !== g) : [...s, g]))} />)}
                </View>
              ) : null}
              <Field label="" value={note} onChangeText={setNote} placeholder="Mfano: pilipili kidogo, bila vitunguu" maxLength={250} />
            </View>
          ) : null}
          {step === 2 ? (
            <View>
              <Segmented value={mode} onChange={setMode} options={[{ value: 'delivery', label: 'Nitetewe', icon: 'bicycle' }, { value: 'pickup', label: 'Nafuata mwenyewe', icon: 'walk' }]} />
              {mode === 'delivery' ? (
                <View>
                  <Button kind={ward ? 'soft' : 'ghost'} icon="location-outline" title={ward || 'Kata yako'} onPress={() => setWardPicker(true)} style={{ marginBottom: err.ward ? 4 : 12 }} />
                  {err.ward ? <Text style={{ color: c.danger, fontSize: 12, marginBottom: 8 }}>{err.ward}</Text> : null}
                  <Field label="Maelekezo ya mafupi ya kufika" value={addr} onChangeText={setAddr} maxLength={250} placeholder="Mfano: karibu na shule, geti la kijani" />
                </View>
              ) : (
                <View style={{ backgroundColor: c.soft, borderRadius: 14, padding: spacing.md, marginBottom: spacing.md }}>
                  <Text style={{ color: c.text }}>Utachukua oda kwenye mgahawa wa WYB ({area?.district ?? '—'}). Tutakujulisha ikiwa tayari.</Text>
                </View>
              )}
              <Field label="Simu ya kupokea malipo" value={payPhone} onChangeText={setPayPhone} keyboardType="phone-pad" error={err.phone} hint="Utapokea ombi la malipo kwenye simu hii (M-Pesa, Airtel Money, Mixx by Yas, Halotel)." />
              <Text style={{ color: c.sub, fontSize: 12 }}>{mode === 'delivery' ? `Usafiri: ${tzs(fee)}` : 'Hakuna gharama ya usafiri.'}</Text>
              <PickerSheet visible={wardPicker} onClose={() => setWardPicker(false)} title="Chagua kata" sub={area?.district} options={wardsFor(area?.district ?? '').map((w) => ({ value: w }))} selected={ward ? [ward] : []} allowCustom onDone={([v]) => setWard(v)} />
            </View>
          ) : null}
          {step === 3 ? (
            <View>
              {lines.map((l) => (
                <View key={l.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
                  <Text style={{ color: c.text }}>{l.qty} × {l.name}</Text><Text style={{ color: c.text }}>{tzs(l.price * l.qty)}</Text>
                </View>
              ))}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}><Text style={{ color: c.sub }}>Usafiri</Text><Text style={{ color: c.text }}>{tzs(fee)}</Text></View>
              <Divider />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 }}><Text style={{ color: c.text, fontWeight: '800' }}>Jumla</Text><Text style={{ color: c.brand, fontWeight: '800', fontSize: 18 }}>{tzs(total)}</Text></View>
              <Text style={{ color: c.sub, fontSize: 13 }}>{mode === 'delivery' ? `${ward}, ${area?.district}${addr ? ' · ' + addr : ''}` : 'Utachukua mwenyewe'}</Text>
              {fullNote ? <Text style={{ color: c.sub, fontSize: 13, marginTop: 2 }}>Maelezo: {fullNote}</Text> : null}
              <Text style={{ color: c.sub, fontSize: 13, marginTop: 2 }}>Malipo kwa simu: {payPhone}</Text>
            </View>
          ) : null}
        </View>
      ) : phase === 'paying' ? (
        <View style={{ alignItems: 'center', paddingVertical: 32, gap: 14 }}>
          <ActivityIndicator size="large" color={c.brand} />
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 18 }}>Thibitisha malipo kwenye simu yako</Text>
          <Text style={{ color: c.sub, textAlign: 'center' }}>Tumetuma ombi la {tzs(total)} kwenda {payPhone}. Weka PIN yako kukamilisha.</Text>
        </View>
      ) : phase === 'success' ? (
        <View style={{ alignItems: 'center', paddingVertical: 16, gap: 10 }}>
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: c.ok + '22', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="checkmark" size={44} color={c.ok} /></View>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 22 }}>Order yako imepokelewa</Text>
          {order ? <Text style={{ color: c.sub }}>{order.code}</Text> : null}
          <Text style={{ color: c.sub, textAlign: 'center' }}>Malipo yamekamilika. Tutakujulisha kila hatua hadi chakula chako kifike.</Text>
          <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 12 }}>
            <Button title="Fuatilia oda" icon="navigate" onPress={() => { const id = order?.id; onClose(); if (id) router.push({ pathname: '/order/[id]', params: { id } }); }} />
            <Button kind="ghost" title="Endelea kuangalia menyu" onPress={onClose} />
          </View>
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingVertical: 16, gap: 10 }}>
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: c.danger + '22', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={44} color={c.danger} /></View>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 20 }}>Malipo hayakukamilika</Text>
          <Text style={{ color: c.sub, textAlign: 'center' }}>{msg}</Text>
          <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 12 }}>
            <Button title="Jaribu tena" icon="refresh" onPress={pay} />
            <Button kind="ghost" title="Badilisha namba ya malipo" onPress={() => { setPhase('form'); setStep(2); }} />
          </View>
        </View>
      )}
    </Sheet>
  );
}

/** Convenience hook: `const { start, node } = useOrderFlow()`; render `node` once, call `start(item)`. */
export function useOrderFlow() {
  const [item, setItem] = useState<MenuItem | null>(null);
  const { user } = useApp();
  const { toast } = useUI();
  return {
    start: (m: MenuItem) => {
      if (!user) { toast('Ingia au fungua akaunti kuagiza.'); router.push({ pathname: '/(auth)/login', params: { from: 'order' } }); return; }
      if (user.role !== 'customer') { toast('Akaunti ya wafanyakazi haiagizi.', 'err'); return; }
      setItem(m);
    },
    node: <OrderFlow item={item} onClose={() => setItem(null)} />,
  };
}
