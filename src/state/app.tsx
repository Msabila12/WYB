import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import { api } from '../api';
import type { AppSettings } from '../api/types';
import { registerForPush, showLocal } from '../lib/push';
import { dark, light, ThemeContext } from '../theme';
import type { AppNotification, MenuItem, Order, Profile, ServiceArea, Slide } from '../types';

interface AppState {
  ready: boolean;
  /** True once the first menu/areas/slides fetch has finished. */
  loaded: boolean;
  liveLoaded: boolean;
  user: Profile | null;
  menu: MenuItem[];
  orders: Order[];
  notifications: AppNotification[];
  unread: number;
  areas: ServiceArea[];
  slides: Slide[];
  settings: AppSettings;
  onboarded: boolean;
  offline: boolean;
  /** Guest (not signed in) customers keep their chosen area locally. */
  guestArea: { region: string; district: string } | null;
  refresh: () => Promise<void>;
  signIn: (phone: string, password: string) => Promise<Profile>;
  signUp: (fullName: string, phone: string, password: string) => Promise<Profile>;
  signOut: () => Promise<void>;
  chooseArea: (region: string, district: string) => Promise<void>;
  finishOnboarding: () => Promise<void>;
  saveSettings: (s: AppSettings) => Promise<void>;
	hasMoreOrders: boolean;
loadMoreOrders: () => Promise<void>;
}

const Ctx = createContext<AppState>(null as unknown as AppState);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setMode] = useState<'light' | 'dark' | null>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [liveLoaded, setLiveLoaded] = useState(false);
  const [user, setUser] = useState<Profile | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ aiEnabled: true });
  const [onboarded, setOnboarded] = useState(false);
  const [guestArea, setGuestArea] = useState<{ region: string; district: string } | null>(null);
  const [offline, setOffline] = useState(false);
	const [moreOrders, setMoreOrders] = useState(false);
const limitRef = useRef(30);
  const seen = useRef<Set<string> | null>(null);
  const userRef = useRef<Profile | null>(null);
  userRef.current = user;

  const loadStatic = useCallback(async () => {
    try {
      const [m, a, sl, st] = await Promise.all([api.listMenu(), api.listAreas(), api.listSlides(), api.getSettings()]);
      setMenu(m); setAreas(a); setSlides(sl); setSettings(st); setOffline(false);
      AsyncStorage.setItem('wyb_cache', JSON.stringify({ m, a, sl, st })).catch(() => {});
    } catch { setOffline(true); }
    setLoaded(true);
  }, []);

  const loadLive = useCallback(async () => {
    try {
      if (!userRef.current) { setOrders([]); setNotifications([]); setMoreOrders(false); return; }
      const [o, n] = await Promise.all([api.listOrders(limitRef.current), api.listNotifications()]);
      setOrders(o); setNotifications(n);
      setOffline(false);
      setMoreOrders(o.filter((x) => x.status === 'delivered' || x.status === 'cancelled').length >= limitRef.current);
      if (seen.current === null) seen.current = new Set(n.map((x) => x.id));
      else for (const x of n) if (!seen.current.has(x.id)) { seen.current.add(x.id); if (!x.read) void showLocal(x.title, x.body, x.orderId); }
    } catch { setOffline(true); } finally { setLiveLoaded(true); }
  }, []);

  const refresh = useCallback(async () => { await Promise.all([loadStatic(), loadLive()]); }, [loadStatic, loadLive]);

  // boot
  useEffect(() => {
    (async () => {
      const [theme, ob, ga, cache] = await Promise.all([AsyncStorage.getItem('wyb_theme'), AsyncStorage.getItem('wyb_onboarded'), AsyncStorage.getItem('wyb_area'), AsyncStorage.getItem('wyb_cache')]);
      if (cache) { try { const k = JSON.parse(cache); setMenu(k.m ?? []); setAreas(k.a ?? []); setSlides(k.sl ?? []); if (k.st) setSettings(k.st); setLoaded(true); } catch { /* bad cache */ } }
      if (theme === 'dark' || theme === 'light') setMode(theme);
      setOnboarded(ob === '1');
      if (ga) setGuestArea(JSON.parse(ga));
      try { setUser(await api.getSession()); } catch { setUser(null); }
      setReady(true);
    })();
  }, []);

  // data + realtime
  useEffect(() => {
    if (!ready) return;
    seen.current = null;
    void refresh();
    if (user) void registerForPush().then((t) => { if (t) api.savePushToken(t).catch(() => {}); });
    const STATIC = ['menu_items', 'service_areas', 'onboarding_slides', 'app_settings'];
    const LIVE = ['orders', 'notifications'];
    const off = api.subscribe((tables) => {
      if (!tables || tables.some((x) => STATIC.includes(x))) void loadStatic();
      if (!tables || tables.some((x) => LIVE.includes(x))) void loadLive();
    });
    const live = setInterval(() => void loadLive(), 60000);      // safety net if realtime drops
    const stat = setInterval(() => void loadStatic(), 300000);   // settings are not realtime
    return () => { off(); clearInterval(live); clearInterval(stat); };
  }, [ready, user?.id, refresh, loadStatic, loadLive]);

  const theme = useMemo(() => {
    const m = mode ?? (system === 'dark' ? 'dark' : 'light');
    return { c: m === 'dark' ? dark : light, toggle: () => { const n = m === 'dark' ? 'light' : 'dark'; setMode(n); void AsyncStorage.setItem('wyb_theme', n); } };
  }, [mode, system]);

  const value: AppState = {
    ready, loaded, liveLoaded, user, menu, orders, notifications, unread: notifications.filter((n) => !n.read).length, areas, slides, settings, onboarded, guestArea, offline,
    refresh,
    signIn: async (phone, password) => { const p = await api.signIn(phone, password); setUser(p); return p; },
    signUp: async (fullName, phone, password) => {
      const p = await api.signUp({ fullName, phone, password });
      const ga = guestArea;
      if (ga) { await api.updateProfile({ region: ga.region, district: ga.district }); p.region = ga.region; p.district = ga.district; }
      setUser(p); return p;
    },
    signOut: async () => { limitRef.current = 30; setLiveLoaded(false); void AsyncStorage.removeItem('wyb_cache'); await api.signOut(); setUser(null); setOrders([]); setNotifications([]); },
    chooseArea: async (region, district) => {
      setGuestArea({ region, district });
      await AsyncStorage.setItem('wyb_area', JSON.stringify({ region, district }));
      if (userRef.current) setUser(await api.updateProfile({ region, district }));
    },
    finishOnboarding: async () => { setOnboarded(true); await AsyncStorage.setItem('wyb_onboarded', '1'); },
    saveSettings: async (s) => { await api.saveSettings(s); setSettings(s); },
    hasMoreOrders: moreOrders,
    loadMoreOrders: async () => { limitRef.current += 30; await loadLive(); },
  };

  return (
    <ThemeContext.Provider value={theme}>
      <Ctx.Provider value={value}>{children}</Ctx.Provider>
    </ThemeContext.Provider>
  );
}
