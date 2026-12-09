import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { DISTRICTS } from '../lib/regions';
import { useApp } from '../state/app';
import { useTheme } from '../theme';
import { PickerSheet, Sheet, useUI } from './Sheet';
import { Button, Field, Segmented } from './ui';

/** Register a courier or an extra admin, with the region/districts they cover. */
export function StaffEditor({ visible, onClose, role: fixed }: { visible: boolean; onClose: () => void; role?: 'admin' | 'courier' }) {
  const { c } = useTheme();
  const { areas } = useApp();
  const { toast } = useUI();
  const [role, setRole] = useState<'admin' | 'courier'>(fixed ?? 'courier');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [region, setRegion] = useState('');
  const [districts, setDistricts] = useState<string[]>([]);
  const [pick, setPick] = useState<'region' | 'district' | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setRole(fixed ?? 'courier'); setName(''); setPhone(''); setPw(''); setRegion(''); setDistricts([]); } }, [visible, fixed]);
  const regions = [...new Set(areas.filter((a) => a.enabled).map((a) => a.region))];
  const ds = region ? (areas.filter((a) => a.region === region).map((a) => a.district).length ? areas.filter((a) => a.region === region).map((a) => a.district) : DISTRICTS[region] ?? []) : [];

  const save = async () => {
    setBusy(true);
    try {
      await api.createStaff({ fullName: name.trim(), phone, password: pw, role, regions: region ? [region] : [], districts });
      toast(role === 'admin' ? 'Admin amesajiliwa' : 'Msambazaji amesajiliwa'); onClose();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  const ready = name.trim().length > 1 && phone.length >= 9 && pw.length >= 6 && (role === 'admin' || (region && districts.length));
  return (
    <Sheet visible={visible} onClose={onClose} title={role === 'admin' ? 'Karibisha msimamizi' : 'Sajili msambazaji'} sub={role === 'admin' ? 'Akaunti moja, jukumu moja, na maeneo yake.' : 'Atatumia namba na nenosiri hili kuingia.'}
      footer={<Button title="Sajili" onPress={save} loading={busy} disabled={!ready} />}>
      {!fixed ? <Segmented value={role} onChange={setRole} options={[{ value: 'courier', label: 'Msambazaji' }, { value: 'admin', label: 'Admin' }]} /> : null}
      <Field label="Jina kamili" value={name} onChangeText={setName} />
      <Field label="Namba ya simu" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Nenosiri (angalau herufi 6)" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" />
      <Button kind={region ? 'soft' : 'ghost'} icon="map-outline" title={region || (role === 'admin' ? 'Mkoa (si lazima — admin wa maeneo yote)' : 'Chagua mkoa')} onPress={() => setPick('region')} style={{ marginBottom: 10 }} />
      {region ? <Button kind="soft" icon="pin-outline" title={districts.length ? `Wilaya: ${districts.join(', ')}` : 'Chagua wilaya'} onPress={() => setPick('district')} /> : null}
      {role === 'admin' && !region ? <Text style={{ color: c.sub, fontSize: 12, marginTop: 8 }}>Bila mkoa, admin huyu anaona oda zote.</Text> : null}
      <View style={{ height: 8 }} />
      <PickerSheet visible={pick === 'region'} onClose={() => setPick(null)} title="Mkoa wa kazi" options={regions.map((r) => ({ value: r }))} selected={region ? [region] : []} onDone={([v]) => { setRegion(v); setDistricts([]); }} />
      <PickerSheet visible={pick === 'district'} onClose={() => setPick(null)} title="Wilaya za kazi" multi options={ds.map((d) => ({ value: d }))} selected={districts} onDone={setDistricts} />
    </Sheet>
  );
}
