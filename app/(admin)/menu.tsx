import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { api } from '../../src/api';
import { MealRow } from '../../src/components/Meal';
import { MenuEditor } from '../../src/components/MenuEditor';
import { useUI } from '../../src/components/Sheet';
import { Empty, H1, Page, Segmented, Toggle, Divider } from '../../src/components/ui';
import { useApp } from '../../src/state/app';
import { radius, useTheme } from '../../src/theme';
import type { ItemKind, MenuItem } from '../../src/types';
import { View } from 'react-native';

export default function AdminMenu() {
  const { c } = useTheme();
  const { menu, refresh } = useApp();
  const { toast } = useUI();
  const [kind, setKind] = useState<ItemKind>('food');
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null);
  const list = menu.filter((m) => m.kind === kind);
  const flip = async (m: MenuItem, v: boolean) => { try { await api.saveMenuItem({ ...m, available: v }); await refresh(); } catch (e) { toast((e as Error).message, 'err'); } };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Page>
        <H1 sub="Mlo ukiwekwa, unaonekana kwa wateja papo hapo.">Menyu yetu</H1>
        <Segmented value={kind} onChange={setKind} options={[{ value: 'food', label: 'Vyakula', icon: 'restaurant' }, { value: 'drink', label: 'Vinywaji na vingine', icon: 'cafe' }]} />
        {list.length ? list.map((m) => (
          <View key={m.id}>
            <MealRow item={m} onPress={() => setEditing(m)} right={<Toggle label={`${m.name} inapatikana`} value={m.available} onChange={(v) => flip(m, v)} />} />
            <Divider />
          </View>
        )) : <Empty icon="restaurant-outline" title="Hakuna kitu bado" sub="Bonyeza “Ongeza” kuanza." />}
        <Text style={{ height: 80 }}>{' '}</Text>
      </Page>
      <Pressable accessibilityRole="button" accessibilityLabel={kind === 'food' ? 'Ongeza chakula' : 'Ongeza kinywaji'} onPress={() => setEditing('new')}
        style={{ position: 'absolute', right: 16, bottom: 16, backgroundColor: c.brand, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 4 }}>
        <Ionicons name="add" size={20} color="#fff" /><Text style={{ color: '#fff', fontWeight: '800' }}>{kind === 'food' ? 'Ongeza chakula' : 'Ongeza kinywaji'}</Text>
      </Pressable>
      <MenuEditor item={editing} kind={kind} onClose={() => setEditing(null)} />
    </View>
  );
}
