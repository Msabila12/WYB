/* End-to-end logic test of the whole order lifecycle against the in-memory backend. Run: npm test */
import Module from 'module';
const store: Record<string, string> = {};
const orig = (Module as any)._load;
(Module as any)._load = function (req: string, ...a: any[]) {
  if (req === '@react-native-async-storage/async-storage')
    return { __esModule: true, default: { getItem: async (k: string) => store[k] ?? null, setItem: async (k: string, v: string) => { store[k] = v; }, removeItem: async (k: string) => { delete store[k]; } } };
  return orig.call(this, req, ...a);
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createMockApi } = require('../src/api/mock');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { normalizePhone } = require('../src/lib/format');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { localSearch } = require('../src/lib/search');

let pass = 0;
const ok = (c: boolean, m: string) => { if (!c) { console.error('FAIL:', m); process.exit(1); } pass++; console.log('ok  ', m); };
const rejects = async (p: Promise<unknown>, m: string) => { try { await p; } catch { ok(true, m); return; } ok(false, m); };

(async () => {
  ok(normalizePhone('0712 345 678') === '255712345678' && normalizePhone('+255 712 345 678') === '255712345678' && normalizePhone('12345') === null && normalizePhone('0512345678') === null, 'phone normalisation');

  const api = createMockApi();
  ok((await api.listMenu()).length > 0 && (await api.listAreas()).length > 0 && (await api.listSlides()).length > 0, 'guests can browse menu, areas and slides without signing in');
  await rejects(api.signIn('0672062020', 'wrong'), 'wrong password rejected');
  const cust = await api.signUp({ fullName: 'Baraka Stephan', phone: '0795062032', password: 'secret1' });
  ok(cust.role === 'customer', 'customer signs up');
  await rejects(api.signUp({ fullName: 'Dup', phone: '0795062032', password: 'secret1' }), 'duplicate phone rejected');

  const menu = await api.listMenu();
  const food = menu.find((m: any) => m.kind === 'food');
  const drink = menu.find((m: any) => m.kind === 'drink');
  ok(!!food && !!drink, 'menu has foods and drinks');
  ok(localSearch('nahitaji chipsi pamoja na kuku', menu).length > 0, 'semantic fallback search finds chips/kuku');

  await rejects(api.createOrder({ lines: [{ menuItemId: food.id, qty: 1 }], fulfillment: 'delivery', region: 'Geita', district: 'Chato', ward: 'x', note: '', payPhone: '0795062032' }), 'disabled area rejected');
  const order = await api.createOrder({ lines: [{ menuItemId: food.id, qty: 2 }, { menuItemId: drink.id, qty: 1 }], fulfillment: 'delivery', region: 'Dar es Salaam', district: 'Ilala', ward: 'Gerezani', note: 'bila kachumbari', payPhone: '0795062032' });
  ok(order.total === food.price * 2 + drink.price + 1000 && order.status === 'pending_payment', 'server-side total = items + delivery fee');

  const pay = await api.payOrder(order.id, '0795062032');
  ok(pay.status === 'paid', 'payment completes');
  ok((await api.listOrders())[0].status === 'received', 'order is received after payment');

  await api.signOut();
  await api.signIn('0672062020', 'admin123');
  let o = (await api.listOrders()).find((x: any) => x.id === order.id)!;
  ok(!!o && o.customerName === 'Baraka Stephan', 'admin sees paid order');
  o = await api.setOrderStatus(o.id, 'preparing'); ok(o.status === 'preparing', 'admin starts preparing');
  o = await api.setOrderStatus(o.id, 'ready'); ok(o.status === 'ready', 'admin marks ready');
  o = await api.assignCourier(o.id, 'u_emma'); ok(o.status === 'on_the_way' && o.courierName === 'Emma', 'courier assigned -> on the way');

  const staff = await api.createStaff({ fullName: 'Juma', phone: '0700000002', password: 'abc12345', role: 'courier', regions: ['Dar es Salaam'], districts: ['Kinondoni'] });
  ok(staff.role === 'courier', 'admin registers a courier');
  await rejects(api.createStaff({ fullName: 'Bad', phone: '0700000003', password: '123', role: 'courier', regions: [], districts: [] }), 'short staff password rejected');

  await api.signOut();
  await api.signIn('0615062013', 'emma1234');
  const mine = await api.listOrders();
  ok(mine.length === 1 && mine[0].id === order.id, 'courier sees only own orders');
  await rejects(api.setOrderStatus(order.id, 'ready'), 'courier cannot set kitchen statuses');
  o = await api.setOrderStatus(order.id, 'arrived'); ok(o.status === 'arrived', 'courier marks arrived');
  o = await api.setOrderStatus(order.id, 'delivered'); ok(o.status === 'delivered', 'courier marks delivered');

  await api.signOut();
  await api.signIn('0795062032', 'secret1');
  const notes = await api.listNotifications();
  const titles = notes.map((n: any) => n.title);
  ok(['Order yako imepokelewa', 'Tunaandaa oda yako', 'Oda iko tayari', 'Oda iko njiani', 'Msambazaji amefika', 'Asante kwa kuagiza WYB'].every((t) => titles.includes(t)), 'customer received every status notification');
  await api.sendMessage(cust.id, 'asante');
  await api.signOut(); await api.signIn('0672062020', 'admin123');
  ok((await api.listThreads()).some((t: any) => t.threadId === cust.id), 'admin sees customer chat thread');

  // regional admin scoping
  await api.createStaff({ fullName: 'Arusha Admin', phone: '0711111111', password: 'arusha12', role: 'admin', regions: ['Arusha'], districts: [] });
  await api.signOut(); await api.signIn('0711111111', 'arusha12');
  ok((await api.listOrders()).length === 0, 'Arusha admin does not see Dar es Salaam orders');
  await rejects(api.signIn('0711111111', 'nope'), 'bad login still rejected');
  console.log(`\n${pass} checks passed`);
})().catch((e) => { console.error(e); process.exit(1); });
