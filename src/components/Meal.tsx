import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { isNew, tzs } from '../lib/format';
import { radius, spacing, useTheme } from '../theme';
import type { MenuItem } from '../types';
import { Button } from './ui';

const thumbUrl = (u: string) => (/^https?:\/\/.+\.webp$/.test(u) && !/-t\.webp$/.test(u) ? u.replace(/\.webp$/, '-t.webp') : u);

export function Photo({ uri, height = 180, round = radius.lg, thumb }: { uri?: string; height?: number; round?: number; thumb?: boolean }) {
  const { c } = useTheme();
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => { setFailed(false); }, [uri]);
  if (!uri) return (
    <View style={{ height, backgroundColor: c.soft, borderRadius: round, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="restaurant-outline" size={Math.min(48, height / 2.5)} color={c.brand} />
    </View>
  );
  const src = thumb && !failed ? thumbUrl(uri) : uri;
  // expo-image caches on disk + memory, so lists stay fast and survive flaky networks
  return <Image source={{ uri: src }} onError={() => { if (src !== uri) setFailed(true); }} style={{ height, borderRadius: round, backgroundColor: c.soft }} contentFit="cover" transition={200} cachePolicy="memory-disk" recyclingKey={src} accessibilityIgnoresInvertColors />;
}

export function MealCard({ item, onOrder }: { item: MenuItem; onOrder: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, marginBottom: spacing.lg, overflow: 'hidden' }}>
      <View>
        <Photo uri={item.imageUrl} height={190} round={0} />
        {isNew(item.createdAt) ? (
          <View style={{ position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="star" size={12} color={c.brand} /><Text style={{ fontSize: 12, fontWeight: '700', color: '#2A1E17' }}>Mpya</Text>
          </View>
        ) : null}
      </View>
      <View style={{ padding: spacing.lg }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>{item.name}</Text>
        {item.description ? <Text style={{ color: c.sub, marginTop: 2 }} numberOfLines={2}>{item.description}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md }}>
          <Text style={{ color: c.brand, fontSize: 18, fontWeight: '800' }}>{tzs(item.price)}</Text>
          <Button small title="Weka oda" icon="cart-outline" onPress={onOrder} />
        </View>
      </View>
    </View>
  );
}

export function MealRow({ item, right, onPress }: { item: MenuItem; right?: React.ReactNode; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <View style={{ width: 64 }}><Photo uri={item.imageUrl} height={52} round={radius.sm} thumb /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: '700' }} numberOfLines={1}>{item.name}</Text>
        <Text style={{ color: c.sub, fontSize: 12 }}>{tzs(item.price)} · {item.kind === 'drink' ? 'Kinywaji' : 'Chakula'}{isNew(item.createdAt) ? ' · Mpya' : ''}</Text>
        {!item.available ? <Text style={{ color: c.danger, fontSize: 12 }}>Haipatikani</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}
