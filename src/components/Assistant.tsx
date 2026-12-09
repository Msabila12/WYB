import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { useApp } from '../state/app';
import { spacing, useTheme } from '../theme';
import type { MenuItem } from '../types';
import { MealRow } from './Meal';
import { Sheet, useUI } from './Sheet';
import { Button, Field } from './ui';

/** "Uliza": floating-button assistant that answers questions about the menu and suggests dishes. */
export function AssistantSheet({ visible, onClose, onOrder }: { visible: boolean; onClose: () => void; onOrder: (m: MenuItem) => void }) {
  const { c } = useTheme();
  const { menu } = useApp();
  const { toast } = useUI();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  const [picks, setPicks] = useState<MenuItem[]>([]);

  const ask = async () => {
    if (!q.trim()) return;
    setBusy(true); setAnswer(''); setPicks([]);
    try {
      const foods = menu.filter((m) => m.available);
      const [text, ids] = await Promise.all([api.aiAssist(q, foods), api.aiSearch(q, foods)]);
      setAnswer(text); setPicks(ids.slice(0, 3).map((id) => foods.find((f) => f.id === id)).filter(Boolean) as MenuItem[]);
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Uliza WYB" sub="Uliza kuhusu vyakula, bei au nini cha kula leo."
      footer={<Button title="Uliza" icon="sparkles" onPress={ask} loading={busy} disabled={!q.trim()} />}>
      <Field label="Swali lako" value={q} onChangeText={setQ} placeholder="Mfano: nina njaa sana, nile nini chenye nyama?" multiline />
      {answer ? (
        <View style={{ backgroundColor: c.soft, borderRadius: 14, padding: spacing.md, marginBottom: spacing.md }}>
          <Text style={{ color: c.text }}>{answer}</Text>
        </View>
      ) : null}
      {picks.map((m) => <MealRow key={m.id} item={m} right={<Button small title="Weka oda" onPress={() => { onClose(); onOrder(m); }} />} />)}
    </Sheet>
  );
}
