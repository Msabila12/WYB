import React from 'react';
import { Text } from 'react-native';
import { useUI } from '../../src/components/Sheet';
import { Card, Page, Row, Toggle } from '../../src/components/ui';
import { api } from '../../src/api';
import { useApp } from '../../src/state/app';
import { useTheme } from '../../src/theme';

export default function ServiceSettings() {
  const { c } = useTheme();
  const { settings, saveSettings } = useApp();
  const { toast } = useUI();
  return (
    <Page>
      <Card style={{ paddingVertical: 4 }}>
        <Row icon="sparkles-outline" title="Msaidizi wa AI na utafutaji wa maana" sub="Kitufe cha “Uliza” na utafutaji unaoelewa maneno tofauti"
          right={<Toggle label="Msaidizi wa AI" value={settings.aiEnabled} onChange={async (v) => { try { await saveSettings({ ...settings, aiEnabled: v }); toast(v ? 'AI imewashwa' : 'AI imezimwa'); } catch (e) { toast((e as Error).message, 'err'); } }} />} />
      </Card>
      <Text style={{ color: c.sub, fontSize: 12 }}>Hali ya backend: {api.mode === 'supabase' ? 'Supabase (kweli)' : 'Majaribio (kumbukumbu)'}.</Text>
    </Page>
  );
}
