import { Ionicons } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { warn } from '../lib/haptics';
import { noOutline, radius, spacing, useTheme } from '../theme';
import { Button, Chip } from './ui';

/** Bottom sheet that scrolls, avoids the keyboard and respects notches. */
export function Sheet({ visible, onClose, title, sub, children, footer }: {
  visible: boolean; onClose: () => void; title?: string; sub?: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const { c } = useTheme();
  const { height, width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Funga" onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' }} />
        <View style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: height * 0.92, width: '100%', maxWidth: width > 700 ? 640 : undefined, alignSelf: 'center', paddingBottom: Math.max(inset.bottom, spacing.md) }}>
          <View style={{ alignItems: 'center', paddingTop: 10 }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: c.border }} /></View>
          {title ? (
            <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
              <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>{title}</Text>
              {sub ? <Text style={{ color: c.sub, marginTop: 2 }}>{sub}</Text> : null}
            </View>
          ) : null}
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
          {footer ? <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Single- or multi-select list with search, used for regions / districts / wards / couriers. */
export function PickerSheet<T extends string>({ visible, onClose, title, sub, options, selected, multi, onDone, allowCustom, searchable = true }: {
  visible: boolean; onClose: () => void; title: string; sub?: string; options: { value: T; label?: string; hint?: string; disabled?: boolean }[];
  selected: T[]; multi?: boolean; onDone: (v: T[]) => void; allowCustom?: boolean; searchable?: boolean;
}) {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<T[]>(selected);
  React.useEffect(() => { if (visible) { setSel(selected); setQ(''); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = options.filter((o) => (o.label ?? o.value).toLowerCase().includes(q.toLowerCase()));
  const pick = (v: T) => {
    if (multi) setSel((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]));
    else { onDone([v]); onClose(); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={title} sub={sub}
      footer={multi ? <Button title={`Sawa${sel.length ? ` (${sel.length})` : ''}`} onPress={() => { onDone(sel); onClose(); }} /> : undefined}>
      {searchable ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.input, borderRadius: radius.md, paddingHorizontal: 12, marginBottom: spacing.md }}>
          <Ionicons name="search" size={18} color={c.sub} />
          <TextInput value={q} onChangeText={setQ} placeholder="Tafuta" placeholderTextColor={c.sub} accessibilityLabel="Tafuta" style={[{ flex: 1, color: c.text, paddingVertical: 12, paddingHorizontal: 8, fontSize: 15 }, noOutline]} />
        </View>
      ) : null}
      {list.map((o) => {
        const on = sel.includes(o.value);
        return (
          <Pressable key={o.value} disabled={o.disabled} onPress={() => pick(o.value)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: o.disabled }}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.border, opacity: o.disabled ? 0.4 : 1 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: 16 }}>{o.label ?? o.value}</Text>
              {o.hint ? <Text style={{ color: c.sub, fontSize: 12 }}>{o.hint}</Text> : null}
            </View>
            {multi ? <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.brand : c.sub} /> : on ? <Ionicons name="checkmark" size={20} color={c.brand} /> : null}
          </Pressable>
        );
      })}
      {allowCustom && q.trim() && !list.some((o) => (o.label ?? o.value).toLowerCase() === q.trim().toLowerCase()) ? (
        <View style={{ marginTop: spacing.md }}><Chip label={`Tumia “${q.trim()}”`} active icon="add" onPress={() => { onDone([q.trim() as T]); onClose(); }} /></View>
      ) : null}
      {!list.length && !allowCustom ? <Text style={{ color: c.sub, textAlign: 'center', padding: 24 }}>Hakuna matokeo</Text> : null}
    </Sheet>
  );
}

interface Dialog { title: string; message?: string; confirm: string; danger?: boolean; onConfirm: () => void }
const DialogCtx = createContext<{ confirm: (d: Dialog) => void; toast: (msg: string, kind?: 'ok' | 'err') => void }>({ confirm: () => {}, toast: () => {} });
export const useUI = () => useContext(DialogCtx);

/** In-app confirm dialog + toast (Alert is unreliable on web). */
export function UIProvider({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  const [d, setD] = useState<Dialog | null>(null);
  const [t, setT] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    if (kind === 'err') warn();
    setT({ msg, kind }); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setT(null), 3200);
  }, []);
  const value = useMemo(() => ({ confirm: setD, toast }), [toast]);
  const inset = useSafeAreaInsets();
  return (
    <DialogCtx.Provider value={value}>
      {children}
      {t ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: inset.bottom + 90, alignItems: 'center' }}>
          <View style={{ backgroundColor: t.kind === 'err' ? c.danger : '#222', paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md, maxWidth: 520 }} accessibilityLiveRegion="polite" accessibilityRole="alert">
            <Text style={{ color: '#fff', fontWeight: '600' }}>{t.msg}</Text>
          </View>
        </View>
      ) : null}
      <Modal visible={!!d} transparent animationType="fade" onRequestClose={() => setD(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: c.card, borderRadius: radius.lg, padding: 20, width: '100%', maxWidth: 380 }}>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{d?.title}</Text>
            {d?.message ? <Text style={{ color: c.sub, marginTop: 6 }}>{d.message}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <Button title="Hapana" kind="ghost" small style={{ flex: 1 }} onPress={() => setD(null)} />
              <Button title={d?.confirm ?? ''} kind={d?.danger ? 'danger' : 'primary'} small style={{ flex: 1 }} onPress={() => { const f = d?.onConfirm; setD(null); f?.(); }} />
            </View>
          </View>
        </View>
      </Modal>
    </DialogCtx.Provider>
  );
}
