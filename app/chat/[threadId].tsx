import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Chat } from '../../src/components/Chat';
import { ResetPassword } from '../../src/components/ResetPassword';
import { IconButton } from '../../src/components/ui';
import { useApp } from '../../src/state/app';
import { useTheme } from '../../src/theme';

export default function ChatScreen() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const { c } = useTheme();
  const { user } = useApp();
  const [reset, setReset] = useState(false);
  const canReset = user?.role === 'admin' && threadId !== user.id;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {canReset ? <Stack.Screen options={{ headerRight: () => <IconButton name="key-outline" label="Weka nenosiri jipya" onPress={() => setReset(true)} /> }} /> : null}
      <Chat threadId={threadId} />
      {canReset ? <ResetPassword userId={threadId} name="Mteja huyu" visible={reset} onClose={() => setReset(false)} /> : null}
    </View>
  );
}