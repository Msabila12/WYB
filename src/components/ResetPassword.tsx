import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Sheet, useUI } from './Sheet';
import { Button, Field } from './ui';

export function ResetPassword({ userId, name, visible, onClose }: { userId: string; name?: string; visible: boolean; onClose: () => void }) {
  const { toast } = useUI();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) setPw(''); }, [visible]);
  const save = async () => {
    setBusy(true);
    try { await api.resetPassword(userId, pw); toast('Nenosiri jipya limewekwa'); onClose(); }
    catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Weka nenosiri jipya" sub={name}
      footer={<Button title="Hifadhi" onPress={save} loading={busy} disabled={pw.length < 6} />}>
      <Field label="Nenosiri jipya (angalau herufi 6)" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" />
    </Sheet>
  );
}