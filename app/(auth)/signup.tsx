import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Text, View } from 'react-native';
import { useUI } from '../../src/components/Sheet';
import { Button, Field, Logo, Page } from '../../src/components/ui';
import { homeFor } from '../../src/lib/home';
import { normalizePhone } from '../../src/lib/format';
import { useApp } from '../../src/state/app';
import { spacing, useTheme } from '../../src/theme';
import { PRIVACY_URL } from '../../src/lib/links';

export default function Signup() {
  const { c } = useTheme();
  const { signUp } = useApp();
  const { toast } = useUI();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});

  const submit = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Weka jina lako';
    if (!normalizePhone(phone)) e.phone = 'Namba si sahihi, mfano 0712 345 678';
    if (pw.length < 6) e.pw = 'Nenosiri liwe angalau herufi 6';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try { await signUp(name.trim(), phone, pw); router.dismissTo(homeFor('customer')); }
    catch (x) { toast((x as Error).message, 'err'); } finally { setBusy(false); }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page style={{ paddingTop: 30 }}>
        <View style={{ alignItems: 'center', marginBottom: 24 }}><Logo size={32} /></View>
        <Text style={{ color: c.text, fontSize: 24, fontWeight: '800' }}>Karibu kwenye meza yetu.</Text>
        <Text style={{ color: c.sub, marginBottom: spacing.xl, marginTop: 4 }}>Chukua sekunde chache kufungua akaunti, karibu nawe.</Text>
        <Field label="Jina lako" value={name} onChangeText={setName} autoComplete="name" error={err.name} />
        <Field label="Namba ya simu" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="0712 345 678" error={err.phone} hint="Tutaitumia kukupigia unapoagiza." />
        <Field label="Nenosiri" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" error={err.pw} onSubmitEditing={submit} />
        <Button title="Fungua akaunti" onPress={submit} loading={busy} style={{ marginTop: 8 }} />
        <Text style={{ color: c.sub, fontSize: 12, textAlign: 'center', marginTop: 12 }}>
          Kwa kufungua akaunti unakubali <Text style={{ color: c.brand, fontWeight: '700' }} onPress={() => void Linking.openURL(PRIVACY_URL)}>Sera ya Faragha</Text>.
        </Text>
        <Button kind="ghost" title="Nina akaunti, Ingia" onPress={() => router.back()} style={{ marginTop: 12 }} />
      </Page>
    </KeyboardAvoidingView>
  );
}
