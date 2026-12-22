import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import type { DeliveryStats } from '../api/types';

const EMPTY: DeliveryStats = { todayAll: 0, today: 0, week: 0, month: 0, byCourierToday: {} };
export function useDeliveryStats() {
  const [s, setS] = useState<DeliveryStats>(EMPTY);
  const load = useCallback(() => { api.deliveryStats().then(setS).catch(() => {}); }, []);
  useEffect(() => { load(); return api.subscribe((t) => { if (!t || t.includes('orders')) load(); }); }, [load]);
  return s;
}