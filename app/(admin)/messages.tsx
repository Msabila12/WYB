import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../../src/api';
import type { Thread } from '../../src/api/types';
import { Avatar, Card, Empty, H1, Page } from '../../src/components/ui';
import { timeAgo } from '../../src/lib/format';
import { useTheme } from '../../src/theme';

export default function AdminMessages() {
  const { c } = useTheme();
  const [threads, setThreads] = useState<Thread[]>([]);
  const load = useCallback(() => { api.listThreads().then(setThreads).catch(() => {}); }, []);
  useEffect(() => { load(); return api.subscribe((t) => { if (!t || t.includes('messages')) load(); }); }, [load]);
  return (
    <Page>
      <H1 sub="Wateja na wasambazaji wanaotuandikia">Mazungumzo</H1>
      {threads.length ? threads.map((t) => (
        <Card key={t.threadId} onPress={() => router.push({ pathname: '/chat/[threadId]', params: { threadId: t.threadId } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={t.name} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: t.unread ? '900' : '700' }}>{t.name}</Text>
            <Text style={{ color: c.sub }} numberOfLines={1}>{t.last}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}><Text style={{ color: c.sub, fontSize: 11 }}>{timeAgo(t.at)}</Text>{t.unread ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.brand }} /> : null}</View>
        </Card>
      )) : <Empty icon="chatbubbles-outline" title="Hakuna ujumbe bado" sub="Ujumbe wa wateja utaonekana hapa." />}
    </Page>
  );
}
