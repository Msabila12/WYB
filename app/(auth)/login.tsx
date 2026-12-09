import { Ionicons } from '@expo/vector-icons';
import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { useUI } from '../../src/components/Sheet';
import { Button, Field, Logo, Page } from '../../src/components/ui';
import { isDemo } from '../../src/api';
import { homeFor } from '../../src/lib/home';
import { normalizePhone } from '../../src/lib/format';
import { useApp } from '../../src/state/app';
import { spacing, useTheme } from '../../src/theme';

export default function Login() {
  const { c } = useTheme();
  const { signIn } = useApp();
  const { toast } = useUI();
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ phone?: string; pw?: string }>({});

  const submit = async () => {
    const e: typeof err = {};
    if (!normalizePhone(phone)) e.phone = 'Weka namba sahihi, mfano 0712 345 678';
    if (!pw) e.pw = 'Weka nenosiri';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const u = await signIn(phone, pw);
      toast(`Karibu WYB, ${u.fullName.split(' ')[0]}`); router.dismissTo(homeFor(u.role));
    } catch (x) { toast((x as Error).message, 'err'); } finally { setBusy(false); }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page style={{ paddingTop: 40 }}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}><Logo size={36} /><Text style={{ color: c.sub, marginTop: 6, letterSpacing: 2, fontSize: 11 }}>WATCH YOUR BACK RESTAURANT</Text></View>
        <Text style={{ color: c.text, fontSize: 26, fontWeight: '800' }}>Karibu tena.</Text>
        <Text style={{ color: c.sub, marginBottom: spacing.xl, marginTop: 4 }}>Ingia kwa namba ya simu na nenosiri. Wafanyakazi huingia kwa akaunti walizopewa na admin.</Text>
        <Field label="Namba ya simu" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="0712 345 678" error={err.phone} />
        <Field label="Nenosiri" value={pw} onChangeText={setPw} secureTextEntry={!show} autoCapitalize="none" error={err.pw} onSubmitEditing={submit}
          right={<Pressable accessibilityRole="button" accessibilityLabel={show ? 'Ficha nenosiri' : 'Onyesha nenosiri'} onPress={() => setShow(!show)} style={{ padding: 12 }}><Ionicons name={show ? 'eye-off' : 'eye'} size={20} color={c.sub} /></Pressable>} />
        <Button title="Ingia" onPress={submit} loading={busy} style={{ marginTop: 8 }} />
        <Link href="/(auth)/signup" style={{ color: c.brand, textAlign: 'center', marginTop: 20, fontWeight: '700' }}>Huna akaunti? Fungua akaunti</Link>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button"><Text style={{ color: c.sub, textAlign: 'center', marginTop: 16 }}>Endelea bila kuingia</Text></Pressable>
        {isDemo ? (
          <View style={{ marginTop: 28, backgroundColor: c.soft, borderRadius: 14, padding: 14 }}>
            <Text style={{ color: c.brand, fontWeight: '800' }}>Hali ya majaribio (demo)</Text>
            <Text style={{ color: c.text, marginTop: 4, fontSize: 13 }}>Admin: 0672 062 020 / admin123</Text>
            <Text style={{ color: c.text, fontSize: 13 }}>Msambazaji: 0615 062 013 / emma1234</Text>
            <Text style={{ color: c.sub, fontSize: 12, marginTop: 4 }}>Mteja: fungua akaunti mpya.</Text>
          </View>
        ) : null}
      </Page>
    </KeyboardAvoidingView>
  );
}
