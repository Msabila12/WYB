import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Chat } from '../../src/components/Chat';
import { useTheme } from '../../src/theme';

export default function ChatScreen() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const { c } = useTheme();
  return <View style={{ flex: 1, backgroundColor: c.bg }}><Chat threadId={threadId} /></View>;
}
