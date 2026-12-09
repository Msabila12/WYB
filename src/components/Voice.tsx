import { Ionicons } from '@expo/vector-icons';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { api } from '../api';
import { useTheme } from '../theme';
import { Sheet, useUI } from './Sheet';
import { Button } from './ui';

/** Speak to search: records up to 20 s, then sends audio to the transcription function. */
export function VoiceSheet({ visible, onClose, onText }: { visible: boolean; onClose: () => void; onText: (t: string) => void }) {
  const { c } = useTheme();
  const { toast } = useUI();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [phase, setPhase] = useState<'idle' | 'rec' | 'busy'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef(false);

  const finish = async () => {
    if (!live.current) return;
    live.current = false;
    if (timer.current) clearTimeout(timer.current);
    setPhase('busy');
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error('Hakuna sauti iliyorekodiwa.');
      const text = await api.transcribe(uri);
      if (!text) throw new Error('Sijasikia vizuri. Jaribu tena.');
      onText(text); onClose();
    } catch (e) { toast((e as Error).message, 'err'); }
    setPhase('idle');
  };
  const start = async () => {
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) { toast('Ruhusu kipaza sauti kwenye mipangilio ya simu.', 'err'); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record(); live.current = true; setPhase('rec');
      timer.current = setTimeout(() => void finish(), 20000);
    } catch (e) { toast((e as Error).message || 'Imeshindwa kurekodi.', 'err'); setPhase('idle'); }
  };
  useEffect(() => { if (!visible && live.current) { live.current = false; void recorder.stop().catch(() => {}); setPhase('idle'); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet visible={visible} onClose={onClose} title={phase === 'rec' ? 'Ninakusikiliza...' : phase === 'busy' ? 'Ninatafuta...' : 'Sema chakula unachotaka'} sub={'Mfano: "wali kuku", "nahitaji chipsi na biryani"'}>
      <View style={{ alignItems: 'center', paddingVertical: 24 }}>
        {phase === 'busy' ? <ActivityIndicator size="large" color={c.brand} /> : (
          <Pressable accessibilityRole="button" accessibilityLabel={phase === 'rec' ? 'Maliza kurekodi' : 'Anza kurekodi'} onPress={phase === 'rec' ? finish : start}
            style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: phase === 'rec' ? c.danger : c.brand, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={phase === 'rec' ? 'stop' : 'mic'} size={40} color="#fff" />
          </Pressable>
        )}
        <Text style={{ color: c.sub, marginTop: 14, textAlign: 'center' }}>{phase === 'rec' ? 'Bonyeza kumaliza (hadi sekunde 20)' : 'Bonyeza kipaza sauti kuanza'}</Text>
      </View>
      <Button kind="ghost" title="Funga" onPress={onClose} />
    </Sheet>
  );
}
