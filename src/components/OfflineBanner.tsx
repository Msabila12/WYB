import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/app';

export function OfflineBanner() {
  const { offline } = useApp();
  const inset = useSafeAreaInsets();
  if (!offline) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: Math.max(inset.top - 2, 0), left: 0, right: 0, alignItems: 'center', zIndex: 50 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#444', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3 }}>
        <Ionicons name="cloud-offline-outline" size={13} color="#fff" />
        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>Hakuna mtandao. Unaona taarifa za mwisho.</Text>
      </View>
    </View>
  );
}
