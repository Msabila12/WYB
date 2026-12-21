import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../../src/api';
import { Sheet, useUI } from '../../src/components/Sheet';
import { StaffEditor } from '../../src/components/StaffEditor';
import { Avatar, Button, Card, Empty, H1, Page, Toggle } from '../../src/components/ui';
import { callPhone } from '../../src/lib/device';
import { localPhone, sameDay, withinDays } from '../../src/lib/format';
import { useApp } from '../../src/state/app';
import { radius, spacing, useTheme } from '../../src/theme';
import type { Profile } from '../../src/types';
import { ResetPassword } from '../../src/components/ResetPassword';

export default function Couriers() {
  const { c } = useTheme();
  const { orders } = useApp();
  const { toast } = useUI();
  const [staff, setStaff] = useState<Profile[]>([]);
  const [add, setAdd] = useState(false);
  const [sel, setSel] = useState<Profile | null>(null);
  const [reset, setReset] = useState(false);
  const load = () => api.listStaff().then((s) => setStaff(s.filter((x) => x.role === 'courier'))).catch(() => {});
  useEffect(() => { void load(); return api.subscribe(() => void load()); }, []);
  useEffect(() => { if (!add) void load(); }, [add]);

  const done = orders.filter((o) => o.status === 'delivered' && o.courierId);
  const today = done.filter((o) => sameDay(o.updatedAt)).length;
  const week = done.filter((o) => withinDays(o.updatedAt, 7)).length;
  const month = done.filter((o) => withinDays(o.updatedAt, 30)).length;
  const active = (id: string) => orders.filter((o) => o.courierId === id && ['on_the_way', 'arrived'].includes(o.status)).length;
  const todayOf = (id: string) => done.filter((o) => o.courierId === id && sameDay(o.updatedAt)).length;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Page>
        <H1 sub="Oda zilizokamilishwa na wasambazaji wote">Wasambazaji</H1>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg }}>
          {[['Leo', today, true], ['Wiki hii', week, false], ['Mwezi huu', month, false]].map(([l, n, hi]) => (
            <View key={String(l)} style={{ flex: 1, backgroundColor: hi ? c.brand : c.card, borderRadius: 16, padding: spacing.md, borderWidth: hi ? 0 : 1, borderColor: c.border }}>
              <Text style={{ color: hi ? '#fff' : c.text, fontSize: 26, fontWeight: '900' }}>{String(n)}</Text>
              <Text style={{ color: hi ? '#fff' : c.sub, fontSize: 12 }}>{String(l)}</Text>
            </View>
          ))}
        </View>
        {staff.length ? staff.map((p) => (
          <Card key={p.id} onPress={() => setSel(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: p.active ? 1 : 0.55 }}>
            <Avatar name={p.fullName} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '800' }}>{p.fullName}</Text>
              <Text style={{ color: c.sub, fontSize: 12 }}>{localPhone(p.phone)} · {p.districts.join(', ') || p.regions.join(', ') || 'Maeneo yote'}</Text>
              <Text style={{ color: active(p.id) ? c.brand : c.ok, fontSize: 12, fontWeight: '700', marginTop: 2 }}>{!p.active ? 'Amezimwa' : active(p.id) ? `Ana oda ${active(p.id)}` : 'Yuko huru'} · Leo: oda {todayOf(p.id)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.sub} />
          </Card>
        )) : <Empty icon="bicycle-outline" title="Hakuna wasambazaji bado" sub="Sajili msambazaji wa kwanza." />}
        <Text style={{ height: 80 }}>{' '}</Text>
      </Page>
      <Pressable accessibilityRole="button" accessibilityLabel="Sajili msambazaji" onPress={() => setAdd(true)} style={{ position: 'absolute', right: 16, bottom: 16, backgroundColor: c.brand, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', gap: 8, alignItems: 'center', elevation: 4 }}>
        <Ionicons name="person-add" size={18} color="#fff" /><Text style={{ color: '#fff', fontWeight: '800' }}>Sajili</Text>
      </Pressable>
      <StaffEditor visible={add} onClose={() => setAdd(false)} role="courier" />
      <Sheet visible={!!sel} onClose={() => setSel(null)} title={sel?.fullName} sub={sel ? localPhone(sel.phone) : ''}>
        {sel ? (
          <View style={{ gap: 12 }}>
            <Text style={{ color: c.sub }}>Maeneo: {sel.districts.join(', ') || sel.regions.join(', ') || 'Yote'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>Akaunti inafanya kazi</Text>
              <Toggle label="Akaunti inafanya kazi" value={sel.active} onChange={async (v) => { try { await api.updateStaff(sel.id, { active: v }); setSel({ ...sel, active: v }); await load(); toast(v ? 'Amewashwa' : 'Amezimwa'); } catch (e) { toast((e as Error).message, 'err'); } }} />
            </View>
            <Button icon="call" title="Piga simu" onPress={() => callPhone(sel.phone)} />
            <Button kind="soft" icon="key" title="Weka nenosiri jipya" onPress={() => setReset(true)} />
          </View>
        ) : null}
      </Sheet>
      {sel ? <ResetPassword userId={sel.id} name={sel.fullName} visible={reset} onClose={() => setReset(false)} /> : null}
    </View>
  );
}
