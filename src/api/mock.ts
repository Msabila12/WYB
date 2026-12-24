import AsyncStorage from '@react-native-async-storage/async-storage';
import { DISTRICTS } from '../lib/regions';
import { localSearch } from '../lib/search';
import { normalizePhone } from '../lib/format';
import type {
  AppNotification, ChatMessage, CreateOrderInput, MenuItem, Order, OrderStatus, PaymentResult, Profile,
  ServiceArea, Slide, StaffInput,
} from '../types';
import type { Api, AppSettings, Thread } from './types';

/**
 * In-memory backend so the whole app runs with zero setup (Expo Go / web).
 * Demo logins:  admin 0672062020 / admin123   courier 0615062013 / emma1234
 */
let seq = 100;
const uid = (p: string) => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}`;
const now = () => new Date().toISOString();
const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

interface User extends Profile { password: string }
const ENABLED = ['Arusha', 'Dar es Salaam', 'Dodoma', 'Mwanza'];

const DISHES: [string, string, number, string[], string[], MenuItem['mealTimes']][] = [
  ['Pilau nyama', 'Unapata na kachumbari bure', 500, ['kachumbari', 'nyama', 'ndizi'], [], ['lunch', 'dinner']],
  ['Wali maharage', 'Inakuja na kachumbari', 500, ['kachumbari'], [], ['lunch', 'dinner']],
  ['Chips kuku na biryani', 'Unapata na kachumbari', 500, ['kachumbari'], [], ['lunch', 'dinner']],
  ['Tambi na nyama roast', 'Karibu tambi', 500, [], [], ['lunch', 'dinner']],
  ['Mihogo na nyama za kukaanga', 'Karibu', 500, [], [], ['breakfast', 'lunch']],
  ['Ndizi roast na nyama', 'Chakula kitamu sana', 500, [], [], ['lunch', 'dinner']],
  ['Ugali nyama choma', 'Unapata na kachumbari', 500, ['kachumbari'], [], ['lunch', 'dinner']],
  ['Ugali samaki na mboga za majani', 'Unapata na chachandu', 500, ['chachandu'], [], ['lunch', 'dinner']],
  ['Chapati na nyama roast', 'Kitamu', 500, [], [], ['breakfast', 'lunch', 'dinner']],
  ['Maandazi na maharage', 'Kitamu', 500, [], [], ['breakfast']],
  ['Chips mayai (zege)', 'Karibu', 500, ['kachumbari', 'tomato', 'pilipili'], [], ['breakfast', 'lunch', 'dinner']],
];
const DRINKS: [string, number][] = [['Soda', 1000], ['Juisi ya Embe', 2000], ['Maji ya Kunywa', 500], ['Chai ya Tangawizi', 800]];

class Store {
  users: User[] = [];
  menu: MenuItem[] = [];
  orders: Order[] = [];
  notes: AppNotification[] = [];
  msgs: ChatMessage[] = [];
  slides: Slide[] = [];
  areas: ServiceArea[] = [];
  settings: AppSettings = { aiEnabled: true };
  sessionId: string | null = null;
  listeners = new Set<() => void>();
  orderSeq = 10000;

  constructor() {
    this.users.push(
      { id: 'u_admin', role: 'admin', fullName: 'Main Admin', phone: '255672062020', regions: [], districts: [], active: true, password: 'admin123' },
      { id: 'u_emma', role: 'courier', fullName: 'Emma', phone: '255615062013', regions: ['Dar es Salaam'], districts: ['Ilala', 'Kigamboni', 'Kinondoni', 'Temeke', 'Ubungo'], active: true, password: 'emma1234' },
    );
    DISHES.forEach(([name, description, price, ingredients, regions, mealTimes], i) =>
      this.menu.push({ id: `m_${i}`, name, description, price, kind: 'food', mealTimes, ingredients, regions, available: true, createdAt: ago(i < 4 ? 2 : 30), orderCount: 20 - i }));
    DRINKS.forEach(([name, price], i) =>
      this.menu.push({ id: `d_${i}`, name, description: '', price, kind: 'drink', mealTimes: [], ingredients: [], regions: [], available: true, createdAt: ago(30), orderCount: 0 }));
    for (const [region, ds] of Object.entries(DISTRICTS)) for (const district of ds)
      this.areas.push({ region, district, enabled: ENABLED.includes(region), deliveryFee: 1000 });
    this.slides.push(
      { id: 's1', sort: 1, visible: true, title: 'Karibu WYB', body: 'Vyakula vitamu vya asubuhi, mchana na usiku, karibu nawe.' },
      { id: 's2', sort: 2, visible: true, title: 'Agiza kwa sekunde', body: 'Chagua chakula, bonyeza Weka oda, lipia kwa simu.' },
      { id: 's3', sort: 3, visible: true, title: 'Tunakuletea', body: 'Niletewe au nafuata mwenyewe, uchaguzi ni wako.' },
    );
  }
  emit() { this.listeners.forEach((l) => l()); }
  me(): User { const u = this.users.find((x) => x.id === this.sessionId); if (!u) throw new Error('Hujaingia'); return u; }
  notify(userId: string, title: string, body: string, orderId?: string) {
    this.notes.unshift({ id: uid('n'), userId, title, body, orderId, read: false, createdAt: now() });
  }
  notifyAdmins(order: Order, title: string, body: string) {
    this.users.filter((u) => u.role === 'admin' && covers(u, order)).forEach((u) => this.notify(u.id, title, body, order.id));
  }
}
const covers = (u: Profile, o: { region: string; district: string }) =>
  u.role === 'admin' && ((!u.regions.length && !u.districts.length) || u.regions.includes(o.region) || u.districts.includes(o.district));
const strip = ({ password: _p, ...p }: User): Profile => p;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const MSG: Record<OrderStatus, [string, string]> = {
  pending_payment: ['Malipo yanasubiriwa', 'Tunasubiri uthibitisho wa malipo.'],
  received: ['Order yako imepokelewa', 'Tunaandaa oda yako, karibu.'],
  preparing: ['Tunaandaa oda yako', 'Jikoni tunaandaa oda yako.'],
  ready: ['Oda iko tayari', 'Chakula chako kiko tayari.'],
  on_the_way: ['Oda iko njiani', 'Msambazaji anakuletea oda yako.'],
  arrived: ['Msambazaji amefika', 'Msambazaji wako amefika, tafadhali mpokee.'],
  delivered: ['Asante kwa kuagiza WYB', 'Oda imefika. Karibu tena, na usisahau kutoa nyota.'],
  cancelled: ['Oda imesitishwa', 'Oda yako imesitishwa.'],
};

export function createMockApi(): Api {
  const s = new Store();
  const mine = () => s.me();

  const api: Api = {
    mode: 'mock',
    async getSession() {
      const id = await AsyncStorage.getItem('mock_session');
      if (id && s.users.some((u) => u.id === id)) s.sessionId = id;
      return s.sessionId ? strip(s.me()) : null;
    },
    async signIn(phone, password) {
      await wait(250);
      const p = normalizePhone(phone);
      const u = s.users.find((x) => x.phone === p && x.password === password);
      if (!u) throw new Error('Simu au nenosiri si sahihi.');
      if (!u.active) throw new Error('Akaunti hii imezimwa. Wasiliana na admin.');
      s.sessionId = u.id; await AsyncStorage.setItem('mock_session', u.id);
      return strip(u);
    },
    async signUp({ fullName, phone, password }) {
      await wait(250);
      const p = normalizePhone(phone);
      if (!p) throw new Error('Namba ya simu si sahihi.');
      if (s.users.some((u) => u.phone === p)) throw new Error('Namba hii imeshasajiliwa.');
      const u: User = { id: uid('u'), role: 'customer', fullName, phone: p, regions: [], districts: [], active: true, password };
      s.users.push(u); s.sessionId = u.id; await AsyncStorage.setItem('mock_session', u.id);
      return strip(u);
    },
    async signOut() { s.sessionId = null; await AsyncStorage.removeItem('mock_session'); },
    async updateProfile(patch) { Object.assign(mine(), patch); s.emit(); return strip(mine()); },
    async savePushToken() {},

    async listMenu() {
      const admin = s.sessionId ? s.me().role === 'admin' : false; // guests may browse the menu
      return s.menu.filter((m) => admin || m.available).map((m) => ({ ...m }));
    },
    async saveMenuItem(item, localImageUri) {
      let existing = item.id ? s.menu.find((m) => m.id === item.id) : undefined;
      if (!existing) {
        existing = { id: uid('m'), name: item.name, description: '', price: item.price, kind: 'food', mealTimes: [], ingredients: [], regions: [], available: true, createdAt: now(), orderCount: 0 };
        s.menu.unshift(existing);
      }
      Object.assign(existing, item, localImageUri ? { imageUrl: localImageUri } : {});
      s.emit();
      return { ...existing };
    },
    async deleteMenuItem(id) { s.menu = s.menu.filter((m) => m.id !== id); s.emit(); },

    async createOrder(input: CreateOrderInput) {
      const u = mine();
      const lines = input.lines.map((l) => {
        const m = s.menu.find((x) => x.id === l.menuItemId);
        if (!m || !m.available) throw new Error('Mlo mmoja haupatikani tena.');
        return { menuItemId: m.id, name: m.name, unitPrice: m.price, qty: Math.max(1, l.qty) };
      });
      const area = s.areas.find((a) => a.region === input.region && a.district === input.district);
      if (!area?.enabled) throw new Error('Huduma haipatikani eneo hili.');
      const subtotal = lines.reduce((t, l) => t + l.unitPrice * l.qty, 0);
      const deliveryFee = input.fulfillment === 'delivery' ? area.deliveryFee : 0;
      const order: Order = {
        id: uid('o'), code: `WYB${++s.orderSeq}`, customerId: u.id, customerName: u.fullName, customerPhone: u.phone,
        status: 'pending_payment', fulfillment: input.fulfillment, region: input.region, district: input.district, ward: input.ward,
        note: input.note, lines, subtotal, deliveryFee, total: subtotal + deliveryFee, payPhone: input.payPhone,
        paymentStatus: 'unpaid', createdAt: now(), updatedAt: now(),
      };
      s.orders.unshift(order); s.emit();
      return { ...order };
    },
    async payOrder(orderId, payPhone): Promise<PaymentResult> {
      const o = s.orders.find((x) => x.id === orderId);
      if (!o) throw new Error('Oda haipo.');
      if (!normalizePhone(payPhone)) throw new Error('Namba ya malipo si sahihi.');
      o.paymentStatus = 'pending'; o.payPhone = payPhone; s.emit();
      await wait(2200); // simulated USSD push + PIN entry
      o.paymentStatus = 'paid'; o.paymentRef = uid('MOCK'); o.status = 'received'; o.updatedAt = now();
      for (const l of o.lines) { const m = s.menu.find((x) => x.id === l.menuItemId); if (m) m.orderCount += l.qty; }
      s.notify(o.customerId, MSG.received[0], MSG.received[1], o.id);
      s.notifyAdmins(o, 'Oda mpya', `${o.code} - ${o.customerName} (${o.district})`);
      s.emit();
      return { status: 'paid', reference: o.paymentRef };
    },
    async listOrders(finishedLimit = 30) {
  const u = mine();
  let list = s.orders;
  if (u.role === 'customer') list = list.filter((o) => o.customerId === u.id);
  else if (u.role === 'courier') list = list.filter((o) => o.courierId === u.id);
  else list = list.filter((o) => covers(u, o) && o.paymentStatus === 'paid');
  const fin = (o: Order) => o.status === 'delivered' || o.status === 'cancelled';
  return [...list.filter((o) => !fin(o)), ...list.filter(fin).slice(0, finishedLimit)]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((o) => ({ ...o }));
},
    async setOrderStatus(id, status) {
      const u = mine();
      const o = s.orders.find((x) => x.id === id);
      if (!o) throw new Error('Oda haipo.');
      if (u.role === 'courier' && (o.courierId !== u.id || !['arrived', 'delivered'].includes(status))) throw new Error('Huruhusiwi.');
      if (u.role === 'customer') throw new Error('Huruhusiwi.');
      o.status = status; o.updatedAt = now();
      s.notify(o.customerId, MSG[status][0], MSG[status][1], o.id);
      if (status === 'delivered' && o.courierId) s.notifyAdmins(o, 'Oda imefika', `${o.code} imekabidhiwa na ${o.courierName ?? 'msambazaji'}`);
      s.emit(); return { ...o };
    },
    async assignCourier(orderId, courierId) {
      const o = s.orders.find((x) => x.id === orderId);
      const c = s.users.find((x) => x.id === courierId && x.role === 'courier');
      if (!o || !c) throw new Error('Haipo.');
      if (!['ready', 'preparing', 'received', 'on_the_way'].includes(o.status)) throw new Error('Oda haiwezi kupewa msambazaji sasa.');
      o.courierId = c.id; o.courierName = c.fullName; o.courierPhone = c.phone; o.status = 'on_the_way'; o.updatedAt = now();
      s.notify(c.id, 'Una oda mpya', `${o.code} - ${o.ward}, ${o.district}`, o.id);
      s.notify(o.customerId, MSG.on_the_way[0], `${c.fullName} anakuletea oda yako.`, o.id);
      s.emit(); return { ...o };
    },
    async cancelOrder(orderId) {
      const u = mine();
      const o = s.orders.find((x) => x.id === orderId && x.customerId === u.id);
      if (!o) throw new Error('Oda haipo.');
      if (o.status !== 'received' && o.status !== 'pending_payment') throw new Error('Oda hii haiwezi kusitishwa tena.');
      o.status = 'cancelled'; o.updatedAt = now();
      s.notify(o.customerId, MSG.cancelled[0], MSG.cancelled[1], o.id); s.emit();
    },
    async rateOrder(orderId, stars, comment = '') {
      const u = mine();
      const o = s.orders.find((x) => x.id === orderId && x.customerId === u.id);
      if (!o) throw new Error('Oda haipo.');
      if (o.status !== 'delivered') throw new Error('Unaweza kutoa nyota baada ya oda kufika.');
      if (o.rating) throw new Error('Umeshatoa nyota kwa oda hii.');
      if (stars < 1 || stars > 5) throw new Error('Nyota ziwe 1 hadi 5.');
      o.rating = stars; o.ratingComment = comment; s.emit();
    },
    async deleteAccount() {
      const u = mine();
      s.orders = s.orders.filter((o) => o.customerId !== u.id);
      s.msgs = s.msgs.filter((m) => m.threadId !== u.id);
      s.notes = s.notes.filter((n) => n.userId !== u.id);
      s.users = s.users.filter((x) => x.id !== u.id);
      s.sessionId = null; await AsyncStorage.removeItem('mock_session'); s.emit();
    },

    async listStaff() { return s.users.filter((u) => u.role !== 'customer').map(strip); },
    async createStaff(input: StaffInput) {
      const p = normalizePhone(input.phone);
      if (!p) throw new Error('Namba ya simu si sahihi.');
      if (s.users.some((u) => u.phone === p)) throw new Error('Namba hii imeshasajiliwa.');
      if (input.password.length < 6) throw new Error('Nenosiri liwe angalau herufi 6.');
      const u: User = { id: uid('u'), role: input.role, fullName: input.fullName, phone: p, regions: input.regions, districts: input.districts, active: true, password: input.password };
      s.users.push(u); s.emit(); return strip(u);
    },
    async updateStaff(id, patch) { const u = s.users.find((x) => x.id === id); if (u) Object.assign(u, patch); s.emit(); },
	async resetPassword(userId, password) {
  if (mine().role !== 'admin') throw new Error('Huruhusiwi.');
  if (password.length < 6) throw new Error('Nenosiri liwe angalau herufi 6.');
  const u = s.users.find((x) => x.id === userId);
  if (!u) throw new Error('Mtumiaji hapatikani.');
  u.password = password;
},
	
    async listNotifications() { return s.notes.filter((n) => n.userId === mine().id).map((n) => ({ ...n })); },
    async markNotificationsRead() { s.notes.forEach((n) => { if (n.userId === mine().id) n.read = true; }); s.emit(); },
    async listThreads(): Promise<Thread[]> {
      const ids = [...new Set(s.msgs.map((m) => m.threadId))];
      return ids.map((threadId) => {
        const u = s.users.find((x) => x.id === threadId);
        const last = [...s.msgs].reverse().find((m) => m.threadId === threadId)!;
        return { threadId, name: u?.fullName ?? 'Mteja', phone: u?.phone ?? '', last: last.body, at: last.createdAt, unread: !last.fromStaff };
      }).sort((a, b) => b.at.localeCompare(a.at));
    },
    async listMessages(threadId, limit = 50) { return s.msgs.filter((m) => m.threadId === threadId).slice(-limit).map((m) => ({ ...m })); },
async deliveryStats() {
  const done = (await api.listOrders(100000)).filter((o) => o.status === 'delivered');
  const day = (iso: string) => new Date(iso).toDateString();
  const t = new Date().toDateString();
  const within = (iso: string, d: number) => Date.now() - new Date(iso).getTime() < d * 86400000;
  const byCourier = done.filter((o) => o.courierId);
  const by: Record<string, number> = {};
  byCourier.filter((o) => day(o.updatedAt) === t).forEach((o) => { by[o.courierId!] = (by[o.courierId!] ?? 0) + 1; });
  return {
    todayAll: done.filter((o) => day(o.updatedAt) === t).length,
    today: byCourier.filter((o) => day(o.updatedAt) === t).length,
    week: byCourier.filter((o) => within(o.updatedAt, 7)).length,
    month: byCourier.filter((o) => within(o.updatedAt, 30)).length,
    byCourierToday: by,
  };
},
    async sendMessage(threadId, body) {
      const u = mine();
      const m: ChatMessage = { id: uid('c'), threadId, senderId: u.id, fromStaff: u.role === 'admin', body, createdAt: now(), senderName: u.fullName };
      s.msgs.push(m);
      if (u.role === 'admin') s.notify(threadId, 'Ujumbe mpya kutoka WYB', body);
      else s.users.filter((x) => x.role === 'admin').forEach((a) => s.notify(a.id, `Ujumbe: ${u.fullName}`, body));
      s.emit(); return { ...m };
    },

    async listSlides() { return [...s.slides].sort((a, b) => a.sort - b.sort); },
    async saveSlide(slide, localImageUri) {
      let ex = slide.id ? s.slides.find((x) => x.id === slide.id) : undefined;
      if (!ex) { ex = { id: uid('s'), title: slide.title, body: '', sort: s.slides.length + 1, visible: true }; s.slides.push(ex); }
      Object.assign(ex, slide, localImageUri ? { imageUrl: localImageUri } : {});
      s.emit(); return { ...ex };
    },
    async deleteSlide(id) { s.slides = s.slides.filter((x) => x.id !== id); s.emit(); },
    async listAreas() { return s.areas.map((a) => ({ ...a })); },
    async saveAreas(areas) {
      for (const a of areas) { const ex = s.areas.find((x) => x.region === a.region && x.district === a.district); if (ex) Object.assign(ex, a); else s.areas.push({ ...a }); }
      s.emit();
    },
    async getSettings() { return { ...s.settings }; },
    async saveSettings(v) { s.settings = { ...v }; s.emit(); },

    async transcribe() { throw new Error('Sauti inahitaji backend (Supabase + OpenAI). Andika kwa sasa.'); },
    async aiSearch(query, items) { return localSearch(query, items); },
    async aiAssist(question, items) {
      const ids = localSearch(question, items.filter((i) => i.available));
      const names = ids.slice(0, 4).map((id) => items.find((i) => i.id === id)?.name).filter(Boolean);
      return names.length ? `Naweza kukushauri: ${names.join(', ')}.` : 'Samahani, sijapata mlo unaolingana. Jaribu maneno mengine.';
    },
    subscribe(cb) { s.listeners.add(cb); return () => { s.listeners.delete(cb); }; },
  };
  return api;
}
