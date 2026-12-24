import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle, useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { success, tap } from '../lib/haptics';
import { noOutline, radius, spacing, useTheme } from '../theme';
import type { OrderStatus } from '../types';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Centres content on tablets / web while staying full-width on phones. */
export function Page({ children, scroll = true, pad = true, style, footer, onRefresh }: {
  children: React.ReactNode; scroll?: boolean; pad?: boolean; style?: StyleProp<ViewStyle>; footer?: React.ReactNode; onRefresh?: () => void;
}) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const inner: ViewStyle = { width: '100%', maxWidth: width > 700 ? 640 : undefined, alignSelf: 'center', paddingHorizontal: pad ? spacing.lg : 0 };
  const body = scroll ? (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[inner, { paddingTop: inset.top + spacing.md, paddingBottom: spacing.xl * 2 }, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, paddingTop: inset.top + spacing.md }, inner, style]}>{children}</View>
  );
  void onRefresh;
  return <View style={{ flex: 1, backgroundColor: c.bg }}>{body}{footer}</View>;
}

export function H1({ children, sub }: { children: React.ReactNode; sub?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={{ color: c.text, fontSize: 26, fontWeight: '800' }}>{children}</Text>
      {sub ? <Text style={{ color: c.sub, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}
export const T = ({ children, bold, sub, size = 15, style, color, numberOfLines }: { children: React.ReactNode; bold?: boolean; sub?: boolean; size?: number; style?: StyleProp<any>; color?: string; numberOfLines?: number }) => {
  const { c } = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ color: color ?? (sub ? c.sub : c.text), fontSize: size, fontWeight: bold ? '700' : '400' }, style]}>{children}</Text>;
};

export function Logo({ size = 22 }: { size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name="restaurant" size={size} color={c.brand} />
      <Text style={{ color: c.brand, fontSize: size, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1 }}>WYB</Text>
    </View>
  );
}

export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, small, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'danger'; icon?: IconName; loading?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const off = disabled || loading;
  const bg = kind === 'primary' ? c.brand : kind === 'danger' ? c.danger : kind === 'soft' ? c.soft : 'transparent';
  const fg = kind === 'primary' || kind === 'danger' ? c.onBrand : c.brand;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={title} onPress={off ? undefined : () => { tap(); onPress(); }}
      style={({ pressed }) => [{
        backgroundColor: bg, opacity: off ? 0.5 : pressed ? 0.85 : 1, borderRadius: radius.pill, paddingVertical: small ? 9 : 14, paddingHorizontal: small ? 14 : 20,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: kind === 'ghost' ? 1.5 : 0, borderColor: c.brand, minHeight: small ? 38 : 50,
      }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 16 }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, badge, label, color }: { name: IconName; onPress: () => void; badge?: number; label: string; color?: string }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={{ padding: 6 }}>
      <Ionicons name={name} size={24} color={color ?? c.text} />
      {badge ? (
        <View style={{ position: 'absolute', top: 0, right: 0, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Field({ label, error, hint, right, ...p }: TextInputProps & { label: string; error?: string; hint?: string; right?: React.ReactNode }) {
  const { c } = useTheme();
  const [focus, setFocus] = React.useState(false);
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={{ color: c.sub, fontSize: 12, marginBottom: 4, marginLeft: 4 }}>{label}</Text>
      <View style={{ backgroundColor: c.input, borderRadius: radius.md, borderWidth: 1.5, borderColor: error ? c.danger : focus ? c.brand : 'transparent', flexDirection: 'row', alignItems: 'center' }}>
        <TextInput
          {...p} accessibilityLabel={label} placeholderTextColor={c.sub} onFocus={(e) => { setFocus(true); p.onFocus?.(e); }} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
          style={[{ flex: 1, color: c.text, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16 }, noOutline, p.multiline ? { minHeight: 80, textAlignVertical: 'top' } : null]}
        />
        {right}
      </View>
      {error ? <Text style={{ color: c.danger, fontSize: 12, marginTop: 3, marginLeft: 4 }}>{error}</Text> : hint ? <Text style={{ color: c.sub, fontSize: 12, marginTop: 3, marginLeft: 4 }}>{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress}
      style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: active ? c.brand : c.input, flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 8, marginBottom: 8 }}>
      {icon ? <Ionicons name={icon} size={14} color={active ? c.onBrand : c.sub} /> : null}
      <Text style={{ color: active ? c.onBrand : c.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
export const ChipRow = ({ children }: { children: React.ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingVertical: 4 }}>{children}</ScrollView>
);

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { c } = useTheme();
  const base: ViewStyle = { backgroundColor: c.card, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: c.border, marginBottom: spacing.md };
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1 }, style]}>{children}</Pressable> : <View style={[base, style]}>{children}</View>;
}

export function Segmented<V extends string>({ value, options, onChange }: { value: V; options: { value: V; label: string; icon?: IconName }[]; onChange: (v: V) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.input, borderRadius: radius.pill, padding: 4, marginBottom: spacing.md }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
            style={{ flex: 1, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: on ? c.brand : 'transparent', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            {o.icon ? <Ionicons name={o.icon} size={16} color={on ? c.onBrand : c.sub} /> : null}
            <Text style={{ color: on ? c.onBrand : c.text, fontWeight: '700', fontSize: 14 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { c } = useTheme();
  return <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: c.brand, false: c.border }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} />;
}

export function Row({ icon, title, sub, value, onPress, right, danger }: { icon?: IconName; title: string; sub?: string; value?: string; onPress?: () => void; right?: React.ReactNode; danger?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12, opacity: pressed ? 0.7 : 1 })}>
      {icon ? <Ionicons name={icon} size={20} color={danger ? c.danger : c.sub} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? c.danger : c.text, fontSize: 15 }}>{title}</Text>
        {sub ? <Text style={{ color: c.sub, fontSize: 12, marginTop: 1 }}>{sub}</Text> : null}
      </View>
      {value ? <Text style={{ color: c.sub, fontSize: 13 }}>{value}</Text> : null}
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={c.sub} /> : null)}
    </Pressable>
  );
}
export const Divider = () => { const { c } = useTheme(); return <View style={{ height: 1, backgroundColor: c.border }} />; };

export function Empty({ icon = 'file-tray-outline', title, sub }: { icon?: IconName; title: string; sub?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
        <Ionicons name={icon} size={30} color={c.brand} />
      </View>
      <Text style={{ color: c.text, fontWeight: '800', fontSize: 16, textAlign: 'center' }}>{title}</Text>
      {sub ? <Text style={{ color: c.sub, marginTop: 4, textAlign: 'center' }}>{sub}</Text> : null}
    </View>
  );
}
export const Loading = () => { const { c } = useTheme(); return <View style={{ padding: 40 }}><ActivityIndicator color={c.brand} size="large" /></View>; };

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.brand, fontWeight: '800', fontSize: size * 0.4 }}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>
    </View>
  );
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Inasubiri malipo', received: 'Imepokelewa', preparing: 'Inaandaliwa', ready: 'Iko tayari',
  on_the_way: 'Iko njiani', arrived: 'Msambazaji amefika', delivered: 'Imefika', cancelled: 'Imesitishwa',
};
export function StatusBadge({ status }: { status: OrderStatus }) {
  const { c } = useTheme();
  const col = status === 'delivered' ? c.ok : status === 'cancelled' ? c.danger : status === 'pending_payment' ? c.sub : c.brand;
  return (
    <View style={{ backgroundColor: col + '22', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill }}>
      <Text style={{ color: col, fontSize: 12, fontWeight: '800' }}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

export function Stepper({ value, onChange, min = 0, max = 50 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const { c } = useTheme();
  const b = (name: IconName, d: number, off: boolean, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} hitSlop={10} onPress={() => { tap(); onChange(value + d); }} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.4 : 1 }}>
      <Ionicons name={name} size={16} color={c.brand} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {b('remove', -1, value <= min, 'Punguza')}
      <Text style={{ color: c.text, fontWeight: '800', minWidth: 18, textAlign: 'center' }}>{value}</Text>
      {b('add', 1, value >= max, 'Ongeza')}
    </View>
  );
}

export function Skeleton({ height = 16, width = '100%', round = 10, style }: { height?: number; width?: number | string; round?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const o = React.useRef(new Animated.Value(0.5)).current;
  React.useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(o, { toValue: 0.5, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={[{ height, width: width as ViewStyle['width'], borderRadius: round, backgroundColor: c.border, opacity: o }, style]} />;
}
export const ListSkeleton = ({ n = 3 }: { n?: number }) => (
  <View>{Array.from({ length: n }, (_, i) => (
    <Card key={i}><Skeleton width={90} height={12} /><Skeleton height={18} style={{ marginTop: 10 }} /><Skeleton width="70%" height={14} style={{ marginTop: 8 }} /></Card>
  ))}</View>
);

export function PopCheck({ size = 80, haptic = true }: { size?: number; haptic?: boolean }) {
  const { c } = useTheme();
  const s = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (haptic) success();
    Animated.spring(s, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
  }, [s, haptic]);
  return (
    <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.ok + '22', alignItems: 'center', justifyContent: 'center', transform: [{ scale: s }] }}>
      <Ionicons name="checkmark" size={size * 0.55} color={c.ok} />
    </Animated.View>
  );
}
