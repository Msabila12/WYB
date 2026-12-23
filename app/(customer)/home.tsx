import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/api';
import { AreaPicker } from '../../src/components/AreaPicker';
import { AssistantSheet } from '../../src/components/Assistant';
import { MealCard } from '../../src/components/Meal';
import { useOrderFlow } from '../../src/components/OrderFlow';
import { Chip, ChipRow, Empty, IconButton, ListSkeleton, Logo, T } from '../../src/components/ui';
import { VoiceSheet } from '../../src/components/Voice';
import { localSearch } from '../../src/lib/search';
import { useArea } from '../../src/lib/useArea';
import { useApp } from '../../src/state/app';
import { noOutline, radius, spacing, useTheme } from '../../src/theme';
import type { MealTime, MenuItem } from '../../src/types';

const FILTERS: { v: MealTime | 'all'; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { v: 'all', label: 'Vyote', icon: 'restaurant' }, { v: 'breakfast', label: 'Kifungua kinywa', icon: 'sunny-outline' },
  { v: 'lunch', label: 'Chakula cha mchana', icon: 'partly-sunny-outline' }, { v: 'dinner', label: 'Usiku', icon: 'moon-outline' },
];

export default function Home() {
  const { c } = useTheme();
  const { menu, unread, settings, refresh, user, loaded } = useApp();
  const area = useArea();
  const { width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const { start, node } = useOrderFlow();
  const [filter, setFilter] = useState<MealTime | 'all'>('all');
  const [q, setQ] = useState('');
  const [aiIds, setAiIds] = useState<string[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
  const [voice, setVoice] = useState(false);
  const [ask, setAsk] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const foods = useMemo(() => menu.filter((m) => m.kind === 'food' && m.available && (!m.regions.length || !area || m.regions.includes(area.region))), [menu, area?.region]); // eslint-disable-line react-hooks/exhaustive-deps

  // Semantic search: debounce, ask the AI (falls back to local synonym search), keep typed search instant for short queries.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 3 || !settings.aiEnabled) { setAiIds(null); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try { setAiIds(await api.aiSearch(term, foods)); } catch { setAiIds(null); } finally { setSearching(false); }
    }, 450);
    return () => clearTimeout(t);
  }, [q, foods, settings.aiEnabled]);

  const list = useMemo(() => {
    let l = foods;
    const term = q.trim().toLowerCase();
    if (term) {
      const typed = foods.filter((f) => `${f.name} ${f.description} ${f.ingredients.join(' ')}`.toLowerCase().includes(term));
      const ids = [...(aiIds ?? []), ...localSearch(term, foods), ...typed.map((f) => f.id)];
      l = [...new Set(ids)].map((id) => foods.find((f) => f.id === id)).filter(Boolean) as MenuItem[];
    }
    return filter === 'all' ? l : l.filter((f) => f.mealTimes.includes(filter));
  }, [foods, q, aiIds, filter]);

  const columns = width > 1000 ? 2 : 1;
  const header = (
    <View style={{ paddingTop: inset.top + spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Logo />
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <IconButton name="flame-outline" label="Vinavyoagizwa zaidi" onPress={() => router.push('/trending')} />
          <IconButton name="notifications-outline" label="Taarifa" badge={unread} onPress={() => (user ? router.push('/notifications') : router.push('/(auth)/login'))} />
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Badilisha eneo" onPress={() => setAreaOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm }}>
        <Ionicons name="location" size={16} color={c.brand} />
        <T bold size={14}>{area ? `${area.district}, ${area.region}` : 'Chagua eneo'}</T>
        <Ionicons name="chevron-down" size={14} color={c.sub} />
      </Pressable>
      <View style={{ backgroundColor: c.soft, borderRadius: radius.lg, padding: spacing.lg, marginTop: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.brand, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>KARIBU MEZANI</Text>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: '800', marginTop: 4 }}>Leo, tule vizuri.</Text>
          <Text style={{ color: c.sub, marginTop: 2, fontSize: 12 }}>Chakula safi, ladha ya nyumbani.</Text>
        </View>
        <Ionicons name="fast-food" size={54} color={c.brand} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.input, borderRadius: radius.lg, paddingHorizontal: 14, marginTop: spacing.lg }}>
        <Ionicons name="search" size={20} color={c.sub} />
        <TextInput value={q} onChangeText={setQ} placeholder="Una hamu ya kula nini?" placeholderTextColor={c.sub} accessibilityLabel="Tafuta chakula" returnKeyType="search" style={[{ flex: 1, color: c.text, paddingVertical: 14, paddingHorizontal: 10, fontSize: 15 }, noOutline]} />
        {q ? <Pressable accessibilityLabel="Futa utafutaji" onPress={() => setQ('')} hitSlop={8}><Ionicons name="close-circle" size={20} color={c.sub} /></Pressable> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Tafuta kwa sauti" onPress={() => setVoice(true)} hitSlop={8} style={{ marginLeft: 10 }}><Ionicons name="mic" size={22} color={c.brand} /></Pressable>
      </View>
      <View style={{ marginTop: spacing.md }}>
        <ChipRow>{FILTERS.map((f) => <Chip key={f.v} label={f.label} icon={f.icon} active={filter === f.v} onPress={() => setFilter(f.v)} />)}</ChipRow>
      </View>
      <T bold size={18} style={{ marginTop: spacing.md, marginBottom: spacing.md }}>{q.trim() ? `Matokeo ya “${q.trim()}”${searching ? '…' : ''}` : 'Ladha utakazopenda'}</T>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        key={columns} numColumns={columns} data={list} keyExtractor={(i) => i.id}
        columnWrapperStyle={columns > 1 ? { gap: spacing.lg } : undefined}
        contentContainerStyle={{ width: '100%', maxWidth: columns > 1 ? 1100 : 640, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingBottom: 120 }}
        ListHeaderComponent={header} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.brand} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />}
        ListEmptyComponent={!loaded ? <ListSkeleton /> : searching ? undefined : <Empty icon="search-outline" title="Hatujapata mlo huo" sub="Jaribu maneno mengine, au mlo mwingine wa mchana au usiku." />}
        renderItem={({ item }) => <View style={{ flex: 1 }}><MealCard item={item} onOrder={() => start(item)} /></View>}
      />
      {settings.aiEnabled ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Uliza" onPress={() => setAsk(true)}
          style={{ position: 'absolute', right: 16, bottom: 18, backgroundColor: '#222', borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 4 }}>
          <Ionicons name="sparkles" size={18} color="#fff" /><Text style={{ color: '#fff', fontWeight: '800' }}>Uliza</Text>
        </Pressable>
      ) : null}
      <AreaPicker visible={areaOpen} onClose={() => setAreaOpen(false)} />
      <VoiceSheet visible={voice} onClose={() => setVoice(false)} onText={setQ} />
      <AssistantSheet visible={ask} onClose={() => setAsk(false)} onOrder={start} />
      {node}
    </View>
  );
}
