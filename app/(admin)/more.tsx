import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { useUI } from '../../src/components/Sheet';
import { Avatar, Button, Card, Divider, H1, Page, Row, Toggle } from '../../src/components/ui';
import { localPhone } from '../../src/lib/format';
import { useApp } from '../../src/state/app';
import { useTheme } from '../../src/theme';

export default function More() {
  const { c, toggle } = useTheme();
  const { user, signOut, unread } = useApp();
  const { confirm } = useUI();
  if (!user) return null;
  const scope = user.regions.length || user.districts.length ? [...user.districts, ...user.regions].join(', ') : 'Maeneo yote';
  return (
    <Page>
      <H1 sub="Mipangilio na usimamizi">Zaidi</H1>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={user.fullName} size={52} />
        <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: '800', fontSize: 17 }}>{user.fullName}</Text><Text style={{ color: c.sub }}>{localPhone(user.phone)} · {scope}</Text></View>
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <Row icon="notifications-outline" title="Taarifa" value={unread ? `${unread} mpya` : undefined} onPress={() => router.push('/notifications')} /><Divider />
        <Row icon="people-outline" title="Wasimamizi" sub="Ongeza admin na maeneo yake" onPress={() => router.push('/admin/team')} /><Divider />
        <Row icon="map-outline" title="Maeneo ya huduma" sub="Mikoa, wilaya na gharama ya usafiri" onPress={() => router.push('/admin/areas')} /><Divider />
        <Row icon="images-outline" title="Utangulizi wa programu" sub="Slaidi wateja wanazoona mwanzoni" onPress={() => router.push('/admin/slides')} /><Divider />
        <Row icon="sparkles-outline" title="Mipangilio ya huduma" sub="Msaidizi wa AI na utafutaji" onPress={() => router.push('/admin/settings')} />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <Row icon="moon-outline" title="Mwonekano wa giza" right={<Toggle label="Mwonekano wa giza" value={c.mode === 'dark'} onChange={toggle} />} />
      </Card>
      <Button kind="ghost" icon="log-out-outline" title="Toka kwenye akaunti" onPress={() => confirm({ title: 'Toka?', message: 'Utahitaji kuingia tena.', confirm: 'Toka', onConfirm: async () => { await signOut(); router.replace('/(auth)/login'); } })} />
    </Page>
  );
}
