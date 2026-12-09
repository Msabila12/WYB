import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../../src/api';
import { StaffEditor } from '../../src/components/StaffEditor';
import { Avatar, Button, Card, Empty, Page } from '../../src/components/ui';
import { localPhone } from '../../src/lib/format';
import { useTheme } from '../../src/theme';
import type { Profile } from '../../src/types';

export default function Team() {
  const { c } = useTheme();
  const [admins, setAdmins] = useState<Profile[]>([]);
  const [add, setAdd] = useState(false);
  const load = () => api.listStaff().then((s) => setAdmins(s.filter((x) => x.role === 'admin'))).catch(() => {});
  useEffect(() => { void load(); }, [add]);
  return (
    <Page>
      <Text style={{ color: c.sub, marginBottom: 12 }}>Admin mwenye mkoa au wilaya anaona na kusimamia oda za eneo lake pekee.</Text>
      {admins.length ? admins.map((a) => (
        <Card key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={a.fullName} />
          <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: '800' }}>{a.fullName}</Text><Text style={{ color: c.sub, fontSize: 12 }}>{localPhone(a.phone)} · {[...a.districts, ...a.regions].join(', ') || 'Maeneo yote'}</Text></View>
        </Card>
      )) : <Empty icon="people-outline" title="Hakuna wasimamizi" />}
      <Button icon="person-add" title="Karibisha msimamizi" onPress={() => setAdd(true)} />
      <StaffEditor visible={add} onClose={() => setAdd(false)} role="admin" />
    </Page>
  );
}
