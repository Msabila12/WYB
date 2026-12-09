import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { api } from '../../src/api';
import { useUI } from '../../src/components/Sheet';
import { Card, Page, Toggle } from '../../src/components/ui';
import { useApp } from '../../src/state/app';
import { noOutline, useTheme } from '../../src/theme';

/** Regions → districts tree: switch service on/off and set the delivery fee per district. */
export default function Areas() {
  const { c } = useTheme();
  const { areas, refresh } = useApp();
  const { toast } = useUI();
  const [open, setOpen] = useState<string | null>(null);
  const regions = useMemo(() => { const m = new Map<string, typeof areas>(); areas.forEach((a) => m.set(a.region, [...(m.get(a.region) ?? []), a])); return [...m.entries()]; }, [areas]);
  const save = async (list: typeof areas) => { try { await api.saveAreas(list); await refresh(); } catch (e) { toast((e as Error).message, 'err'); } };
  return (
    <Page>
      <Text style={{ color: c.sub, marginBottom: 12 }}>Wateja wataona tu mikoa na wilaya zilizowashwa. Gharama ya usafiri inatumika kwa kila wilaya.</Text>
      {regions.map(([region, ds]) => {
        const on = ds.filter((d) => d.enabled).length;
        return (
          <Card key={region} style={{ padding: 0 }}>
            <Pressable accessibilityRole="button" onPress={() => setOpen(open === region ? null : region)} style={{ flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10 }}>
              <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: '800' }}>{region}</Text><Text style={{ color: c.sub, fontSize: 12 }}>{on}/{ds.length} wilaya zimewashwa</Text></View>
              <Toggle label={`${region} yote`} value={on === ds.length} onChange={(v) => save(ds.map((d) => ({ ...d, enabled: v })))} />
              <Ionicons name={open === region ? 'chevron-up' : 'chevron-down'} size={18} color={c.sub} />
            </Pressable>
            {open === region ? ds.map((d) => (
              <View key={d.district} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.border, gap: 10 }}>
                <Text style={{ color: c.text, flex: 1 }}>{d.district}</Text>
                <Text style={{ color: c.sub, fontSize: 12 }}>TZS</Text>
                <TextInput defaultValue={String(d.deliveryFee)} keyboardType="number-pad" accessibilityLabel={`Usafiri ${d.district}`}
                  onEndEditing={(e) => { const n = Math.max(0, Math.round(Number(e.nativeEvent.text) || 0)); if (n !== d.deliveryFee) void save([{ ...d, deliveryFee: n }]); }}
                  style={[{ width: 70, backgroundColor: c.input, color: c.text, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, textAlign: 'right' }, noOutline]} />
                <Toggle label={d.district} value={d.enabled} onChange={(v) => save([{ ...d, enabled: v }])} />
              </View>
            )) : null}
          </Card>
        );
      })}
    </Page>
  );
}
