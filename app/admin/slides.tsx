import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../../src/api';
import { Photo } from '../../src/components/Meal';
import { Sheet, useUI } from '../../src/components/Sheet';
import { Button, Card, Empty, Field, Page, Toggle } from '../../src/components/ui';
import { pickImage } from '../../src/lib/device';
import { useApp } from '../../src/state/app';
import { useTheme } from '../../src/theme';
import type { Slide } from '../../src/types';

export default function Slides() {
  const { c } = useTheme();
  const { slides, refresh } = useApp();
  const { toast, confirm } = useUI();
  const [edit, setEdit] = useState<Slide | 'new' | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sort, setSort] = useState('1');
  const [vis, setVis] = useState(true);
  const [local, setLocal] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const cur = edit && edit !== 'new' ? edit : null;
  useEffect(() => { if (edit) { setTitle(cur?.title ?? ''); setBody(cur?.body ?? ''); setSort(String(cur?.sort ?? slides.length + 1)); setVis(cur?.visible ?? true); setLocal(undefined); } }, [edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setBusy(true);
    try { await api.saveSlide({ id: cur?.id, title: title.trim(), body: body.trim(), sort: Number(sort) || 1, visible: vis, imageUrl: cur?.imageUrl }, local); await refresh(); setEdit(null); toast('Imehifadhiwa'); }
    catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Page>
      <Text style={{ color: c.sub, marginBottom: 12 }}>Slaidi hizi huonekana mteja mpya anapofungua programu mara ya kwanza.</Text>
      {slides.length ? slides.map((s) => (
        <Card key={s.id} onPress={() => setEdit(s)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', opacity: s.visible ? 1 : 0.5 }}>
          <View style={{ width: 70 }}><Photo uri={s.imageUrl} height={56} round={10} thumb /></View>
          <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: '800' }}>{s.sort}. {s.title}</Text><Text style={{ color: c.sub, fontSize: 12 }} numberOfLines={2}>{s.body}</Text></View>
        </Card>
      )) : <Empty icon="images-outline" title="Hakuna slaidi" />}
      <Button icon="add" title="Slaidi mpya" onPress={() => setEdit('new')} />
      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={cur ? 'Hariri slaidi' : 'Slaidi mpya'}
        footer={<View style={{ gap: 8 }}><Button title="Hifadhi" loading={busy} disabled={title.trim().length < 2} onPress={save} />
          {cur ? <Button kind="ghost" small title="Futa" onPress={() => confirm({ title: 'Futa slaidi?', confirm: 'Futa', danger: true, onConfirm: async () => { await api.deleteSlide(cur.id); await refresh(); setEdit(null); } })} /> : null}</View>}>
        <Pressable accessibilityRole="button" accessibilityLabel="Chagua picha" onPress={async () => { const u = await pickImage(); if (u) setLocal(u); }} style={{ marginBottom: 12 }}><Photo uri={local ?? cur?.imageUrl} height={140} /></Pressable>
        <Field label="Kichwa" value={title} onChangeText={setTitle} maxLength={60} />
        <Field label="Maelezo" value={body} onChangeText={setBody} multiline maxLength={200} />
        <Field label="Nafasi (1, 2, 3)" value={sort} onChangeText={setSort} keyboardType="number-pad" />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: c.text, fontWeight: '700' }}>Inaonyeshwa</Text><Toggle label="Inaonyeshwa" value={vis} onChange={setVis} /></View>
      </Sheet>
    </Page>
  );
}
