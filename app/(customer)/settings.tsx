import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { AreaPicker } from '../../src/components/AreaPicker';
import { useUI } from '../../src/components/Sheet';
import { Avatar, Button, Card, Divider, H1, Page, Row, Toggle } from '../../src/components/ui';
import { api, isDemo } from '../../src/api';
import { localPhone } from '../../src/lib/format';
import { useArea } from '../../src/lib/useArea';
import { useApp } from '../../src/state/app';
import { useTheme } from '../../src/theme';
import { Field } from '../../src/components/ui';
import { Sheet } from '../../src/components/Sheet';
import { PRIVACY_URL } from '../../src/lib/links';

export default function Settings() {
  const { c, toggle } = useTheme();
  const { user, signOut, refresh, unread } = useApp();
  const { confirm, toast } = useUI();
  const area = useArea();
  const [areaOpen, setAreaOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(user?.fullName ?? '');
  const deleteAccount = async () => {
    try { await api.deleteAccount(); await signOut(); toast('Akaunti imefutwa'); router.replace('/'); }
    catch (e) { toast((e as Error).message, 'err'); }
  };
  return (
    <Page>
      <H1 sub="Akaunti, eneo na mwonekano">Mipangilio</H1>
      {user ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar name={user.fullName} size={52} />
          <View><Text style={{ color: c.text, fontWeight: '800', fontSize: 17 }}>{user.fullName}</Text><Text style={{ color: c.sub }}>{localPhone(user.phone)}</Text></View>
        </Card>
      ) : <Card><Text style={{ color: c.text, marginBottom: 12 }}>Hujaingia. Ingia ili kuagiza na kufuatilia oda.</Text><Button title="Ingia / Fungua akaunti" onPress={() => router.push('/(auth)/login')} /></Card>}
      <Card style={{ paddingVertical: 4 }}>
        {user ? <><Row icon="person-outline" title="Akaunti yangu" onPress={() => { setName(user.fullName); setEdit(true); }} /><Divider /></> : null}
        <Row icon="location-outline" title="Eneo la huduma" value={area ? `${area.district}, ${area.region}` : 'Chagua'} onPress={() => setAreaOpen(true)} />
        <Divider />
        <Row icon="moon-outline" title="Mwonekano wa giza" right={<Toggle label="Mwonekano wa giza" value={c.mode === 'dark'} onChange={toggle} />} />
        {user ? <><Divider /><Row icon="notifications-outline" title="Taarifa" value={unread ? `${unread} mpya` : undefined} onPress={() => router.push('/notifications')} /></> : null}
        <Divider /><Row icon="document-text-outline" title="Sera ya faragha" onPress={() => void Linking.openURL(PRIVACY_URL)} />
        {user ? <><Divider /><Row icon="trash-outline" title="Futa akaunti yangu" danger onPress={() => confirm({ title: 'Futa akaunti?', message: 'Taarifa zako binafsi, mazungumzo na arifa zitafutwa na huwezi kuzirudisha.', confirm: 'Futa akaunti', danger: true, onConfirm: () => void deleteAccount() })} /></> : null}
      </Card>
      {user ? <Button kind="ghost" icon="log-out-outline" title="Toka kwenye akaunti" onPress={() => confirm({ title: 'Toka?', message: 'Utahitaji kuingia tena.', confirm: 'Toka', onConfirm: () => void signOut() })} /> : null}
      {isDemo ? <Text style={{ color: c.sub, fontSize: 12, textAlign: 'center', marginTop: 20 }}>Hali ya majaribio: data iko kwenye kumbukumbu tu.</Text> : null}
      <AreaPicker visible={areaOpen} onClose={() => setAreaOpen(false)} />
      <Sheet visible={edit} onClose={() => setEdit(false)} title="Akaunti yangu" footer={<Button title="Hifadhi" onPress={async () => { try { await api.updateProfile({ fullName: name.trim() }); await refresh(); setEdit(false); toast('Imehifadhiwa'); } catch (e) { toast((e as Error).message, 'err'); } }} disabled={name.trim().length < 2} />}>
        <Field label="Jina" value={name} onChangeText={setName} />
      </Sheet>
    </Page>
  );
}
