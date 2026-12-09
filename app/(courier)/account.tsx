import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { useUI } from '../../src/components/Sheet';
import { Avatar, Button, Card, Divider, H1, Page, Row, Toggle } from '../../src/components/ui';
import { localPhone } from '../../src/lib/format';
import { useApp } from '../../src/state/app';
import { useTheme } from '../../src/theme';

export default function CourierAccount() {
  const { c, toggle } = useTheme();
  const { user, signOut } = useApp();
  const { confirm } = useUI();
  if (!user) return null;
  return (
    <Page>
      <H1>Akaunti</H1>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={user.fullName} size={52} />
        <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: '800', fontSize: 17 }}>{user.fullName}</Text><Text style={{ color: c.sub }}>{localPhone(user.phone)}</Text><Text style={{ color: c.sub, fontSize: 12 }}>{user.districts.join(', ') || user.regions.join(', ') || 'Maeneo yote'}</Text></View>
      </Card>
      <Card style={{ paddingVertical: 4 }}><Row icon="moon-outline" title="Mwonekano wa giza" right={<Toggle label="Mwonekano wa giza" value={c.mode === 'dark'} onChange={toggle} />} /><Divider /><Row icon="shield-checkmark-outline" title="Akaunti hii imetolewa na admin wa WYB" /></Card>
      <Button kind="ghost" icon="log-out-outline" title="Toka kwenye akaunti" onPress={() => confirm({ title: 'Toka?', confirm: 'Toka', onConfirm: async () => { await signOut(); router.replace('/(auth)/login'); } })} />
    </Page>
  );
}
