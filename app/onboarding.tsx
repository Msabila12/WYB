import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { FlatList, Text, View, useWindowDimensions } from 'react-native';
import { Photo } from '../src/components/Meal';
import { PickerSheet } from '../src/components/Sheet';
import { Button, Logo } from '../src/components/ui';
import { useApp } from '../src/state/app';
import { spacing, useTheme } from '../src/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Onboarding() {
  const { c } = useTheme();
  const { slides, areas, chooseArea, finishOnboarding, onboarded, user, loaded } = useApp();
  const { width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [stage, setStage] = useState<'slides' | 'area'>('slides');
  const [region, setRegion] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [picker, setPicker] = useState<'region' | 'district' | null>(null);
  const ref = useRef<FlatList>(null);
  const visible = slides.filter((s) => s.visible);
  const enabled = areas.filter((a) => a.enabled);
  const regions = [...new Set(enabled.map((a) => a.region))];
  const districts = enabled.filter((a) => a.region === region).map((a) => a.district);

  if (onboarded || (user && user.role !== 'customer')) return <Redirect href="/" />;
  if (!loaded) return <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}><Logo size={34} /></View>;

  const start = async () => { if (!region || !district) return; await chooseArea(region, district); await finishOnboarding(); router.replace('/'); };
  const next = () => { if (i < visible.length - 1) { ref.current?.scrollToIndex({ index: i + 1 }); setI(i + 1); } else setStage('area'); };

  if (stage === 'area' || !visible.length) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: spacing.xl, paddingTop: inset.top + 40 }}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="location" size={38} color={c.brand} /></View>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: '800', marginTop: 16 }}>Mahali unapopatikana</Text>
          <Text style={{ color: c.sub, textAlign: 'center', marginTop: 6 }}>Chagua mkoa na wilaya yako. Mahali halisi utapachagua wakati wa kuagiza.</Text>
        </View>
        <Button kind={region ? 'soft' : 'ghost'} icon="map-outline" title={region ?? 'Chagua mkoa'} onPress={() => setPicker('region')} style={{ marginBottom: 12 }} />
        <Button kind={district ? 'soft' : 'ghost'} icon="pin-outline" title={district ?? 'Chagua wilaya'} disabled={!region} onPress={() => setPicker('district')} />
        <View style={{ flex: 1 }} />
        <Button title="Anza kuagiza" disabled={!region || !district} onPress={start} />
        <PickerSheet visible={picker === 'region'} onClose={() => setPicker(null)} title="Tunapatikana wapi?" sub="Mikoa tunayohudumia" options={regions.map((r) => ({ value: r }))} selected={region ? [region] : []} onDone={([v]) => { setRegion(v); setDistrict(null); }} />
        <PickerSheet visible={picker === 'district'} onClose={() => setPicker(null)} title="Chagua wilaya" sub={region ?? ''} options={districts.map((d) => ({ value: d }))} selected={district ? [district] : []} onDone={([v]) => setDistrict(v)} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: inset.top + 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl }}>
        <Logo /><Button small kind="ghost" title="Ruka" onPress={() => setStage('area')} />
      </View>
      <FlatList ref={ref} data={visible} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(s) => s.id} scrollEnabled
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width, padding: spacing.xl, justifyContent: 'center' }}>
            <View style={{ maxWidth: 520, width: '100%', alignSelf: 'center' }}>
              <Photo uri={item.imageUrl} height={Math.min(320, width * 0.8)} />
              <Text style={{ color: c.text, fontSize: 26, fontWeight: '800', marginTop: 24, textAlign: 'center' }}>{item.title}</Text>
              <Text style={{ color: c.sub, textAlign: 'center', marginTop: 8, fontSize: 15 }}>{item.body}</Text>
            </View>
          </View>
        )} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 16 }}>
        {visible.map((s, k) => <View key={s.id} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? c.brand : c.border }} />)}
      </View>
      <View style={{ paddingHorizontal: spacing.xl, paddingBottom: inset.bottom + 20 }}><Button title={i < visible.length - 1 ? 'Endelea' : 'Chagua eneo'} onPress={next} /></View>
    </View>
  );
}
