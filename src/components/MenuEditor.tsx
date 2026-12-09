import React, { useEffect, useState } from 'react';
import { Text, View, Pressable } from 'react-native';
import { api } from '../api';
import { pickImage } from '../lib/device';
import { useApp } from '../state/app';
import { spacing, useTheme } from '../theme';
import type { ItemKind, MealTime, MenuItem } from '../types';
import { Photo } from './Meal';
import { PickerSheet, Sheet, useUI } from './Sheet';
import { Button, Chip, Field, Segmented, Toggle } from './ui';

const TIMES: { v: MealTime; label: string }[] = [{ v: 'breakfast', label: 'Asubuhi' }, { v: 'lunch', label: 'Mchana' }, { v: 'dinner', label: 'Usiku' }];

/** Create / edit / delete a food or drink. `item === undefined` closes it; `null`-id object = new. */
export function MenuEditor({ item, kind, onClose }: { item: MenuItem | 'new' | null; kind: ItemKind; onClose: () => void }) {
  const { c } = useTheme();
  const { refresh, areas } = useApp();
  const { toast, confirm } = useUI();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [desc, setDesc] = useState('');
  const [ings, setIngs] = useState<string[]>([]);
  const [ing, setIng] = useState('');
  const [times, setTimes] = useState<MealTime[]>(['lunch', 'dinner']);
  const [avail, setAvail] = useState(true);
  const [regions, setRegions] = useState<string[]>([]);
  const [regionPicker, setRegionPicker] = useState(false);
  const [img, setImg] = useState<string | undefined>();
  const [localImg, setLocalImg] = useState<string | undefined>();
  const [k, setK] = useState<ItemKind>(kind);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  const editing = item && item !== 'new' ? item : null;

  useEffect(() => {
    if (!item) return;
    const m = item === 'new' ? null : item;
    setName(m?.name ?? ''); setPrice(m ? String(m.price) : ''); setDesc(m?.description ?? ''); setIngs(m?.ingredients ?? []); setIng('');
    setTimes(m ? m.mealTimes : ['lunch', 'dinner']); setAvail(m?.available ?? true); setRegions(m?.regions ?? []); setImg(m?.imageUrl); setLocalImg(undefined); setK(m?.kind ?? kind); setErr({});
  }, [item]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Weka jina';
    const p = Math.round(Number(price.replace(/[^\d.]/g, '')));
    if (!p || p < 100) e.price = 'Weka bei sahihi (TZS)';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api.saveMenuItem({ id: editing?.id, name: name.trim(), price: p, description: desc.trim(), ingredients: ings, kind: k, mealTimes: k === 'food' ? times : [], available: avail, regions, imageUrl: img }, localImg);
      await refresh(); toast('Imehifadhiwa'); onClose();
    } catch (x) { toast((x as Error).message, 'err'); } finally { setBusy(false); }
  };
  const del = () => confirm({ title: 'Futa mlo?', message: 'Kitaondolewa kwenye menyu. Oda za zamani hazitaathirika.', confirm: 'Futa', danger: true, onConfirm: async () => {
    try { await api.deleteMenuItem(editing!.id); await refresh(); toast('Imefutwa'); onClose(); } catch (x) { toast((x as Error).message, 'err'); } } });
  const regionNames = [...new Set(areas.map((a) => a.region))];

  return (
    <Sheet visible={!!item} onClose={onClose} title={editing ? 'Hariri' : k === 'drink' ? 'Kinywaji kipya' : 'Chakula kipya'}
      footer={<View style={{ gap: 8 }}><Button title="Hifadhi" onPress={save} loading={busy} />{editing ? <Button kind="ghost" small title="Futa" onPress={del} /> : null}</View>}>
      <Pressable accessibilityRole="button" accessibilityLabel="Chagua picha" onPress={async () => { const u = await pickImage(); if (u) setLocalImg(u); }} style={{ marginBottom: spacing.md }}>
        <Photo uri={localImg ?? img} height={170} />
        <Text style={{ color: c.brand, fontWeight: '700', textAlign: 'center', marginTop: 8 }}>{localImg || img ? 'Badilisha picha' : 'Weka picha'}</Text>
      </Pressable>
      {!editing ? <Segmented value={k} onChange={setK} options={[{ value: 'food', label: 'Chakula' }, { value: 'drink', label: 'Kinywaji' }]} /> : null}
      <Field label="Jina" value={name} onChangeText={setName} maxLength={100} error={err.name} />
      <Field label="Bei (TZS)" value={price} onChangeText={setPrice} keyboardType="number-pad" error={err.price} />
      <Field label="Maelezo" value={desc} onChangeText={setDesc} multiline maxLength={800} />
      {k === 'food' ? (
        <View>
          <Text style={{ color: c.text, fontWeight: '800', marginBottom: 4 }}>Kinachoweza kuondolewa (mfano kachumbari)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{ings.map((g) => <Chip key={g} label={`${g}  ✕`} active onPress={() => setIngs(ings.filter((x) => x !== g))} />)}</View>
          <Field label="" value={ing} onChangeText={setIng} placeholder="Mfano: kachumbari, kisha bonyeza +" returnKeyType="done"
            onSubmitEditing={() => { const v = ing.trim(); if (v && !ings.includes(v)) setIngs([...ings, v]); setIng(''); }}
            right={<Pressable accessibilityRole="button" accessibilityLabel="Ongeza" onPress={() => { const v = ing.trim(); if (v && !ings.includes(v)) setIngs([...ings, v]); setIng(''); }} style={{ padding: 12 }}><Text style={{ color: c.brand, fontSize: 22, fontWeight: '800' }}>+</Text></Pressable>} />
          <Text style={{ color: c.text, fontWeight: '800', marginBottom: 4 }}>Muda wa mlo</Text>
          <View style={{ flexDirection: 'row' }}>{TIMES.map((t) => <Chip key={t.v} label={t.label} active={times.includes(t.v)} onPress={() => setTimes(times.includes(t.v) ? times.filter((x) => x !== t.v) : [...times, t.v])} />)}</View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: spacing.md }}>
        <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: '700' }}>Inapatikana sasa</Text><Text style={{ color: c.sub, fontSize: 12 }}>Zima kuficha kwa muda bila kufuta.</Text></View>
        <Toggle label="Inapatikana sasa" value={avail} onChange={setAvail} />
      </View>
      <Button kind="soft" icon="map-outline" title={regions.length ? `Mikoa: ${regions.join(', ')}` : 'Inapatikana mikoa yote'} onPress={() => setRegionPicker(true)} />
      <PickerSheet visible={regionPicker} onClose={() => setRegionPicker(false)} title="Inapatikana mikoa ipi?" sub="Usichague yoyote = mikoa yote" multi options={regionNames.map((r) => ({ value: r }))} selected={regions} onDone={setRegions} />
    </Sheet>
  );
}
