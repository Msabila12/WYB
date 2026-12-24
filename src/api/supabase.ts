import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as ImageManipulator from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { localSearch } from '../lib/search';
import { normalizePhone } from '../lib/format';
import type {
  AppNotification, ChatMessage, CreateOrderInput, MenuItem, Order, OrderStatus, PaymentResult, Profile,
  ServiceArea, Slide, StaffInput,
} from '../types';
import type { Api, AppSettings, Thread } from './types';

type Row = Record<string, any>;
/** Customers sign in with a phone number; Supabase needs an email, so we derive a stable one. */
export const phoneEmail = (phone: string) => `${phone}@phone.wybrestaurant.app`;

const toProfile = (r: Row): Profile => ({
  id: r.id, role: r.role, fullName: r.full_name ?? '', phone: r.phone ?? '', regions: r.regions ?? [], districts: r.districts ?? [],
  active: r.active ?? true, region: r.region ?? undefined, district: r.district ?? undefined,
});
const toMenu = (r: Row): MenuItem => ({
  id: r.id, name: r.name, description: r.description ?? '', price: r.price, imageUrl: r.image_url ?? undefined, kind: r.kind,
  mealTimes: r.meal_times ?? [], ingredients: r.ingredients ?? [], regions: r.regions ?? [], available: r.available,
  createdAt: r.created_at, orderCount: r.order_count ?? 0,
});
const toOrder = (r: Row): Order => ({
  id: r.id, code: r.code, customerId: r.customer_id, customerName: r.customer?.full_name ?? 'Akaunti iliyofutwa', customerPhone: r.customer?.phone ?? '',
  courierId: r.courier_id ?? undefined, courierName: r.courier?.full_name ?? undefined, courierPhone: r.courier?.phone ?? undefined,
  status: r.status, fulfillment: r.fulfillment, region: r.region, district: r.district, ward: r.ward ?? '', note: r.note ?? '',
  lines: (r.order_items ?? []).map((l: Row) => ({ menuItemId: l.menu_item_id, name: l.name, unitPrice: l.unit_price, qty: l.qty })),
  subtotal: r.subtotal, deliveryFee: r.delivery_fee, total: r.total, payPhone: r.pay_phone ?? '', paymentStatus: r.payment_status,
  paymentRef: r.payment_ref ?? undefined, createdAt: r.created_at, updatedAt: r.updated_at,
  rating: r.rating ?? undefined, ratingComment: r.rating_comment ?? undefined,
});
const ORDER_SELECT = '*, order_items(*), customer:profiles!orders_customer_id_fkey(full_name, phone), courier:profiles!orders_courier_id_fkey(full_name, phone)';
const fail = (e: { message: string } | null) => { if (e) throw new Error(friendly(e.message)); };
const fnMsg = async (error: any, data?: unknown): Promise<string> => {
  try { const j = await error?.context?.json?.(); if (j?.error) return String(j.error); } catch { /* not json */ }
  return (data as Row | null)?.error ?? error?.message ?? 'Imeshindwa.';
};
const friendly = (m: string) =>
  /invalid login/i.test(m) ? 'Simu au nenosiri si sahihi.' : /already registered/i.test(m) ? 'Namba hii imeshasajiliwa.' : m;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createSupabaseApi(url: string, anonKey: string): Api {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  let meId: string | null = null;
  let meRole: Profile['role'] = 'customer';

  async function loadProfile(id: string): Promise<Profile> {
    for (let i = 0; i < 4; i++) { // the profile row is created by a DB trigger; allow a moment on first sign-up
      const { data } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
      if (data) { const p = toProfile(data); meId = p.id; meRole = p.role; return p; }
      await wait(400);
    }
    throw new Error('Wasifu haukupatikana.');
  }

  /** Compress to WebP (as in the video's requirements) and upload to the public `media` bucket. */
  async function uploadImage(localUri: string, folder: string): Promise<string> {
  if (/^https?:/.test(localUri)) return localUri;
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const put = async (width: number, name: string) => {
    const out = await ImageManipulator.manipulateAsync(localUri, [{ resize: { width } }], { compress: 0.75, format: ImageManipulator.SaveFormat.WEBP });
    const buf = await (await fetch(out.uri)).arrayBuffer();
    const path = `${folder}/${name}.webp`;
    const { error } = await sb.storage.from('media').upload(path, buf, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
    fail(error);
    return path;
  };
  const full = await put(800, stamp);
  try { await put(240, `${stamp}-t`); } catch { /* the thumbnail is optional */ }
  return sb.storage.from('media').getPublicUrl(full).data.publicUrl;
}
  async function getOrder(id: string): Promise<Order> {
    const { data, error } = await sb.from('orders').select(ORDER_SELECT).eq('id', id).single();
    fail(error); return toOrder(data!);
  }

  const api: Api = {
    mode: 'supabase',
    async getSession() {
      const { data } = await sb.auth.getSession();
      return data.session ? loadProfile(data.session.user.id) : null;
    },
    async signIn(phone, password) {
      const p = normalizePhone(phone);
      if (!p) throw new Error('Namba ya simu si sahihi.');
      const { data, error } = await sb.auth.signInWithPassword({ email: phoneEmail(p), password });
      fail(error);
      const prof = await loadProfile(data.user!.id);
      if (!prof.active) { await sb.auth.signOut(); throw new Error('Akaunti hii imezimwa. Wasiliana na admin.'); }
      return prof;
    },
    async signUp({ fullName, phone, password }) {
      const p = normalizePhone(phone);
      if (!p) throw new Error('Namba ya simu si sahihi.');
      const { data, error } = await sb.auth.signUp({ email: phoneEmail(p), password, options: { data: { full_name: fullName, phone: p } } });
      fail(error);
      if (!data.session) throw new Error('Supabase: zima "Confirm email" kwenye Authentication → Providers → Email.');
      return loadProfile(data.user!.id);
    },
    async signOut() { await sb.auth.signOut(); meId = null; },
    async updateProfile(patch) {
      const { error } = await sb.from('profiles').update({ full_name: patch.fullName, region: patch.region, district: patch.district }).eq('id', meId!);
      fail(error); return loadProfile(meId!);
    },
    async savePushToken(token) { if (meId) await sb.from('profiles').update({ push_token: token }).eq('id', meId); },

    async listMenu() {
      const { data, error } = await sb.from('menu_items').select('*').order('created_at', { ascending: false });
      fail(error); return (data ?? []).map(toMenu);
    },
    async saveMenuItem(item, localImageUri) {
      const imageUrl = localImageUri ? await uploadImage(localImageUri, 'menu') : item.imageUrl;
      const row: Row = {
        name: item.name, description: item.description ?? '', price: item.price, image_url: imageUrl ?? null, kind: item.kind ?? 'food',
        meal_times: item.mealTimes ?? [], ingredients: item.ingredients ?? [], regions: item.regions ?? [], available: item.available ?? true,
      };
      const q = item.id ? sb.from('menu_items').update(row).eq('id', item.id) : sb.from('menu_items').insert(row);
      const { data, error } = await q.select('*').single();
      fail(error); return toMenu(data!);
    },
    async deleteMenuItem(id) { const { error } = await sb.from('menu_items').delete().eq('id', id); fail(error); },

    async createOrder(i: CreateOrderInput) {
      const { data, error } = await sb.rpc('create_order', {
        p_lines: i.lines.map((l) => ({ menu_item_id: l.menuItemId, qty: l.qty })), p_fulfillment: i.fulfillment,
        p_region: i.region, p_district: i.district, p_ward: i.ward, p_note: i.note, p_pay_phone: i.payPhone,
      });
      fail(error); return getOrder(data as string);
    },
    async payOrder(orderId, payPhone): Promise<PaymentResult> {
      const phone = normalizePhone(payPhone);
      if (!phone) throw new Error('Namba ya malipo si sahihi.');
      const { data, error } = await sb.functions.invoke('create-payment', { body: { orderId, phone } });
      if (error) throw new Error((data as Row | null)?.error ?? error.message);
      for (let i = 0; i < 45; i++) { // customer approves the USSD push on their phone; wait up to ~90s
        const o = await getOrder(orderId);
        if (o.paymentStatus === 'paid') return { status: 'paid', reference: o.paymentRef };
        if (o.paymentStatus === 'failed') return { status: 'failed', message: 'Malipo hayakukamilika.' };
        await wait(2000);
      }
      return { status: 'pending', message: 'Bado tunasubiri uthibitisho wa malipo.' };
    },
    async listOrders(finishedLimit = 30) {
  const base = () => sb.from('orders').select(ORDER_SELECT);
  let active = base().not('status', 'in', '(delivered,cancelled)').order('created_at', { ascending: false }).limit(200);
  let done = base().in('status', ['delivered', 'cancelled']).order('created_at', { ascending: false }).limit(finishedLimit);
  if (meRole === 'admin') { active = active.eq('payment_status', 'paid'); done = done.eq('payment_status', 'paid'); }
  const [a, d] = await Promise.all([active, done]);
  fail(a.error); fail(d.error);
  return [...(a.data ?? []), ...(d.data ?? [])].map(toOrder).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
},
    async setOrderStatus(id, status: OrderStatus) {
      const { error } = await sb.rpc('set_order_status', { p_order: id, p_status: status });
      fail(error); return getOrder(id);
    },
    async assignCourier(orderId, courierId) {
      const { error } = await sb.rpc('assign_courier', { p_order: orderId, p_courier: courierId });
      fail(error); return getOrder(orderId);
    },
    async cancelOrder(orderId) { const { error } = await sb.rpc('cancel_order', { p_order: orderId }); fail(error); },
    async rateOrder(orderId, stars, comment = '') { const { error } = await sb.rpc('rate_order', { p_order: orderId, p_stars: stars, p_comment: comment }); fail(error); },
    async deleteAccount() {
      const { data, error } = await sb.functions.invoke('delete-account');
      if (error) throw new Error(await fnMsg(error, data));
    },

    async listStaff() {
      const { data, error } = await sb.from('profiles').select('*').in('role', ['admin', 'courier']).order('created_at');
      fail(error); return (data ?? []).map(toProfile);
    },
    async createStaff(input: StaffInput) {
      const phone = normalizePhone(input.phone);
      if (!phone) throw new Error('Namba ya simu si sahihi.');
      const { data, error } = await sb.functions.invoke('admin-create-user', { body: { ...input, phone } });
      if (error) throw new Error(await fnMsg(error, data));
      return toProfile(data as Row);
    },
    async updateStaff(id, patch) {
      const { error } = await sb.from('profiles').update({ active: patch.active, regions: patch.regions, districts: patch.districts, full_name: patch.fullName }).eq('id', id);
      fail(error);
    },
	async resetPassword(userId, password) {
  const { data, error } = await sb.functions.invoke('admin-reset-password', { body: { userId, password } });
  if (error) throw new Error(await fnMsg(error, data));
},

    async listNotifications() {
      const { data, error } = await sb.from('notifications').select('*').eq('user_id', meId!).order('created_at', { ascending: false }).limit(100);
      fail(error);
      return (data ?? []).map((r): AppNotification => ({ id: r.id, userId: r.user_id, title: r.title, body: r.body, orderId: r.order_id ?? undefined, read: r.read, createdAt: r.created_at }));
    },
    async markNotificationsRead() { await sb.from('notifications').update({ read: true }).eq('user_id', meId!).eq('read', false); },
    async listThreads(): Promise<Thread[]> {
  const { data, error } = await sb.rpc('list_threads', { p_limit: 100 });
  fail(error);
  return (data ?? []).map((r: Row): Thread => ({ threadId: r.thread_id, name: r.name || 'Mteja', phone: r.phone ?? '', last: r.last_body, at: r.last_at, unread: r.unread }));
},
async listMessages(threadId, limit = 50) {
  const { data, error } = await sb.from('messages').select('*').eq('thread_id', threadId).order('created_at', { ascending: false }).limit(limit);
  fail(error);
  return (data ?? []).reverse().map((r): ChatMessage => ({ id: r.id, threadId: r.thread_id, senderId: r.sender_id, fromStaff: r.from_staff, body: r.body, createdAt: r.created_at }));
},
async deliveryStats() {
  const { data, error } = await sb.rpc('delivery_stats');
  fail(error);
  const d = (data ?? {}) as Row;
  return { todayAll: d.todayAll ?? 0, today: d.today ?? 0, week: d.week ?? 0, month: d.month ?? 0, byCourierToday: d.byCourierToday ?? {} };
},
    async sendMessage(threadId, body) {
      const { data, error } = await sb.from('messages').insert({ thread_id: threadId, sender_id: meId, from_staff: meRole === 'admin', body }).select('*').single();
      fail(error);
      return { id: data!.id, threadId, senderId: meId!, fromStaff: meRole === 'admin', body, createdAt: data!.created_at };
    },

    async listSlides() {
      const { data, error } = await sb.from('onboarding_slides').select('*').order('sort');
      fail(error);
      return (data ?? []).map((r): Slide => ({ id: r.id, title: r.title, body: r.body ?? '', imageUrl: r.image_url ?? undefined, sort: r.sort, visible: r.visible }));
    },
    async saveSlide(slide, localImageUri) {
      const imageUrl = localImageUri ? await uploadImage(localImageUri, 'slides') : slide.imageUrl;
      const row = { title: slide.title, body: slide.body ?? '', image_url: imageUrl ?? null, sort: slide.sort ?? 99, visible: slide.visible ?? true };
      const q = slide.id ? sb.from('onboarding_slides').update(row).eq('id', slide.id) : sb.from('onboarding_slides').insert(row);
      const { data, error } = await q.select('*').single();
      fail(error);
      return { id: data!.id, title: data!.title, body: data!.body ?? '', imageUrl: data!.image_url ?? undefined, sort: data!.sort, visible: data!.visible };
    },
    async deleteSlide(id) { const { error } = await sb.from('onboarding_slides').delete().eq('id', id); fail(error); },
    async listAreas() {
      const { data, error } = await sb.from('service_areas').select('*').order('region').order('district');
      fail(error);
      return (data ?? []).map((r): ServiceArea => ({ region: r.region, district: r.district, enabled: r.enabled, deliveryFee: r.delivery_fee }));
    },
    async saveAreas(areas) {
      const { error } = await sb.from('service_areas').upsert(areas.map((a) => ({ region: a.region, district: a.district, enabled: a.enabled, delivery_fee: a.deliveryFee })));
      fail(error);
    },
    async getSettings(): Promise<AppSettings> {
      const { data } = await sb.from('app_settings').select('value').eq('key', 'main').maybeSingle();
      return { aiEnabled: data?.value?.aiEnabled ?? true };
    },
    async saveSettings(v) { const { error } = await sb.from('app_settings').upsert({ key: 'main', value: v }); fail(error); },

    async transcribe(audioUri) {
      const { data: s } = await sb.auth.getSession();
      const form = new FormData();
      if (Platform.OS === 'web') form.append('file', await (await fetch(audioUri)).blob(), 'voice.webm');
      else form.append('file', { uri: audioUri, name: 'voice.m4a', type: 'audio/m4a' } as unknown as Blob);
      const res = await fetch(`${url}/functions/v1/transcribe`, { method: 'POST', headers: { Authorization: `Bearer ${s.session?.access_token ?? anonKey}`, apikey: anonKey }, body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? 'Imeshindwa kusikiliza sauti.');
      return String(json.text ?? '').trim();
    },
    async aiSearch(query, items) {
      const slim = items.map((i) => ({ id: i.id, name: i.name, description: i.description, ingredients: i.ingredients, mealTimes: i.mealTimes, kind: i.kind }));
      const { data, error } = await sb.functions.invoke('ai-search', { body: { query, items: slim } });
      if (error || !Array.isArray((data as Row)?.ids)) return localSearch(query, items); // graceful offline fallback
      return (data as Row).ids as string[];
    },
    async aiAssist(question, items) {
      const slim = items.filter((i) => i.available).map((i) => ({ id: i.id, name: i.name, price: i.price, description: i.description, kind: i.kind, mealTimes: i.mealTimes }));
      const { data, error } = await sb.functions.invoke('ai-assist', { body: { question, items: slim } });
      if (error || !(data as Row)?.answer) throw new Error('Msaidizi hayupo kwa sasa, jaribu tena.');
      return String((data as Row).answer);
    },
    subscribe(cb) {
      let t: ReturnType<typeof setTimeout> | undefined;
      const pending = new Set<string>();
      const ping = (table: string) => {
        pending.add(table);
        if (t) clearTimeout(t);
        t = setTimeout(() => { const tb = [...pending]; pending.clear(); cb(tb); }, 300);
      };
      let ch = sb.channel(`wyb-${Math.random().toString(36).slice(2)}`);
      for (const table of ['orders', 'notifications', 'messages', 'menu_items', 'profiles', 'service_areas', 'onboarding_slides'])
        ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => ping(table));
      ch.subscribe();
      return () => { if (t) clearTimeout(t); void sb.removeChannel(ch); };
    },
  };
  return api;
}
