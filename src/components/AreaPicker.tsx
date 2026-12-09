import React, { useState } from 'react';
import { useApp } from '../state/app';
import { PickerSheet } from './Sheet';

/** Two-step region → district chooser limited to areas the admin has enabled. */
export function AreaPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick?: (region: string, district: string) => void }) {
  const { areas, chooseArea } = useApp();
  const [region, setRegion] = useState<string | null>(null);
  const enabled = areas.filter((a) => a.enabled);
  const regions = [...new Set(enabled.map((a) => a.region))];
  const districts = enabled.filter((a) => a.region === region).map((a) => a.district);
  return (
    <>
      <PickerSheet visible={visible && !region} onClose={onClose} title="Tunapatikana wapi?" sub="Chagua mkoa wako" options={regions.map((r) => ({ value: r }))} selected={[]} onDone={([v]) => setRegion(v)} />
      <PickerSheet visible={visible && !!region} onClose={() => { setRegion(null); onClose(); }} title="Chagua wilaya" sub={region ?? ''} options={districts.map((d) => ({ value: d }))} selected={[]}
        onDone={([d]) => { const r = region!; setRegion(null); void chooseArea(r, d); onPick?.(r, d); onClose(); }} />
    </>
  );
}
