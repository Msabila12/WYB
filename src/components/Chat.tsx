import { useFocusEffect } from 'expo-router';
import { setChatOpen } from '../lib/push';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api';
import { useApp } from '../state/app';
import { noOutline, radius, spacing, useTheme } from '../theme';
import type { ChatMessage } from '../types';
import { Empty } from './ui';
import { useUI } from './Sheet';

export function Chat({ threadId, emptyTitle = 'Tuandikie', emptySub = 'Uliza chochote kuhusu oda au huduma yetu.' }: { threadId: string; emptyTitle?: string; emptySub?: string }) {
  const { c } = useTheme();
  const { user } = useApp();
  const { toast } = useUI();
  const inset = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const ref = useRef<FlatList<ChatMessage>>(null);
useFocusEffect(useCallback(() => { setChatOpen(true); return () => setChatOpen(false); }, []));

  const [limit, setLimit] = useState(50);
  const load = useCallback(async () => { try { setMsgs(await api.listMessages(threadId, limit)); } catch { /* ignore */ } }, [threadId, limit]);
  useEffect(() => { void load(); const off = api.subscribe((t) => { if (!t || t.includes('messages')) void load(); }); return off; }, [load]);
  const lastId = msgs[msgs.length - 1]?.id;
  useEffect(() => { setTimeout(() => ref.current?.scrollToEnd({ animated: true }), 50); }, [lastId]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try { await api.sendMessage(threadId, body); setText(''); await load(); } catch (e) { toast((e as Error).message, 'err'); } finally { setSending(false); }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <FlatList
        ref={ref} data={msgs} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}
        ListEmptyComponent={<Empty icon="chatbubbles-outline" title={emptyTitle} sub={emptySub} />}
        ListHeaderComponent={msgs.length >= limit ? <Pressable accessibilityRole="button" onPress={() => setLimit((l) => l + 50)} style={{ alignSelf: 'center', paddingVertical: 8, marginBottom: 8 }}><Text style={{ color: c.brand, fontWeight: '700' }}>Ujumbe wa zamani</Text></Pressable> : undefined}
        renderItem={({ item }) => {
          const mine = item.senderId === user?.id;
          return (
            <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginBottom: 8 }}>
              <View style={{ backgroundColor: mine ? c.brand : c.card, borderWidth: mine ? 0 : 1, borderColor: c.border, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.lg, maxWidth: '82%' }}>
                {!mine && item.fromStaff ? <Text style={{ color: c.brand, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>WYB Huduma</Text> : null}
                <Text style={{ color: mine ? '#fff' : c.text }}>{item.body}</Text>
              </View>
              <Text style={{ color: c.sub, fontSize: 10, marginTop: 2 }}>{new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
            </View>
          );
        }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.md, paddingBottom: Math.max(inset.bottom, spacing.md), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg }}>
        <TextInput value={text} onChangeText={setText} placeholder="Andika ujumbe..." placeholderTextColor={c.sub} accessibilityLabel="Andika ujumbe" onSubmitEditing={send} returnKeyType="send"
          style={[{ flex: 1, backgroundColor: c.input, color: c.text, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 11, fontSize: 15 }, noOutline]} />
        <Pressable accessibilityRole="button" accessibilityLabel="Tuma" onPress={send} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center', opacity: text.trim() ? 1 : 0.5 }}>
          <Ionicons name="send" size={18} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
