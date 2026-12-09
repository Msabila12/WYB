/* Runs src/api/supabase.ts (the real supabase-js client code) against a real PostgREST + Postgres
 * loaded with supabase/schema.sql. Auth + edge functions are small stand-ins (see GATEWAY below).
 * Usage: PG=postgres://postgres@/postgres?host=/tmp/pg&port=5544 PGRST=http://127.0.0.1:3001 npx tsx scripts/test-supabase.ts */
import Module from 'module';
import http from 'http';
import crypto from 'crypto';
const orig = (Module as any)._load;
const mem: Record<string, string> = {};
(Module as any)._load = function (req: string, ...a: any[]) {
  if (req === '@react-native-async-storage/async-storage') return { __esModule: true, default: { getItem: async (k: string) => mem[k] ?? null, setItem: async (k: string, v: string) => { mem[k] = v; }, removeItem: async (k: string) => { delete mem[k]; } } };
  if (req === 'expo-image-manipulator') return { manipulateAsync: async (u: string) => ({ uri: u }), SaveFormat: { WEBP: 'webp' } };
  if (req === 'react-native') return { Platform: { OS: 'node' } };
  return orig.call(this, req, ...a);
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Client } = require('pg');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createSupabaseApi, phoneEmail } = require('../src/api/supabase');

const SECRET = 'super-secret-jwt-token-with-at-least-32-characters-long';
const PGRST = process.env.PGRST ?? 'http://127.0.0.1:3001';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims: Record<string, unknown>) => { const p = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`; return `${p}.${crypto.createHmac('sha256', SECRET).update(p).digest('base64url')}`; };
const anon = jwt({ role: 'anon' });
const pw: Record<string, string> = {};
const db = new Client({ host: '/tmp/pg', port: 5544, user: 'postgres', database: 'postgres' });

const session = (id: string, email: string) => ({ access_token: jwt({ sub: id, role: 'authenticated', email }), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } });
const service = async (sql: string, params: unknown[] = []) => { await db.query('begin'); await db.query(`select set_config('request.jwt.claims','{"role":"service_role"}',true)`); const r = await db.query(sql, params); await db.query('commit'); return r; };

/* GATEWAY: what Supabase puts in front of PostgREST (/rest/v1), GoTrue (/auth/v1) and Edge Functions (/functions/v1). */
const server = http.createServer(async (req, res) => {
  const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer);
  const body = Buffer.concat(chunks); const url = new URL(req.url!, 'http://x');
  const send = (code: number, o: unknown) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  try {
    if (url.pathname.startsWith('/rest/v1/')) {
      const h: Record<string, string> = {}; for (const [k, v] of Object.entries(req.headers)) if (v && !['host', 'connection', 'content-length'].includes(k)) h[k] = String(v);
      const r = await fetch(PGRST + url.pathname.replace('/rest/v1', '') + url.search, { method: req.method, headers: h, body: ['GET', 'HEAD'].includes(req.method!) ? undefined : body });
      const out: Record<string, string> = {}; r.headers.forEach((v, k) => { if (!['content-encoding', 'transfer-encoding', 'connection'].includes(k)) out[k] = v; });
      res.writeHead(r.status, out); res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    const j = body.length ? JSON.parse(body.toString()) : {};
    if (url.pathname === '/auth/v1/signup') {
      const id = crypto.randomUUID(); await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)', [id, j.email, j.data ?? {}]); pw[j.email] = j.password; return send(200, session(id, j.email));
    }
    if (url.pathname === '/auth/v1/token') {
      const u = (await db.query('select id from auth.users where email=$1', [j.email])).rows[0];
      if (!u || pw[j.email] !== j.password) return send(400, { error: 'invalid_grant', error_description: 'Invalid login credentials', message: 'Invalid login credentials' });
      return send(200, session(u.id, j.email));
    }
    if (url.pathname === '/auth/v1/logout') { res.writeHead(204); return res.end(); }
    if (url.pathname === '/functions/v1/create-payment') { // stand-in for the real function: payment "succeeds" via the service-role RPC
      await service('select apply_payment_result($1,$2,$3)', [j.orderId, 'paid', 'TEST-REF']); return send(200, { status: 'pending', reference: 'TEST-REF' });
    }
    if (url.pathname === '/functions/v1/admin-create-user') {
      const id = crypto.randomUUID(); await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)', [id, phoneEmail(j.phone), { full_name: j.fullName, phone: j.phone }]); pw[phoneEmail(j.phone)] = j.password;
      const r = await service('update profiles set role=$2, regions=$3, districts=$4, full_name=$5 where id=$1 returning *', [id, j.role, j.regions, j.districts, j.fullName]); return send(200, r.rows[0]);
    }
    return send(404, { error: 'not found ' + url.pathname });
  } catch (e) { return send(500, { error: String(e) }); }
});

const reset = () => service("delete from notifications; delete from messages; delete from orders; delete from auth.users; delete from menu_items where name in ('Wali kuku wa kupaka','Hack'); delete from onboarding_slides where title='Mpya'; update service_areas set delivery_fee=1000, enabled = region in ('Arusha','Dar es Salaam','Dodoma','Mwanza'); insert into app_settings(key,value) values ('main','{\"aiEnabled\": true}') on conflict (key) do update set value=excluded.value; update menu_items set price=500, order_count=0 where name='Pilau nyama'");
let pass = 0;
const ok = (c: unknown, m: string) => { if (!c) { console.error('FAIL:', m); process.exit(1); } pass++; console.log('ok  ', m); };
const rejects = async (p: Promise<unknown>, m: string) => { try { await p; } catch { ok(true, m); return; } ok(false, m); };

(async () => {
  await db.connect(); await new Promise<void>((r) => server.listen(3002, r));
  await reset();
  let dev = 0; // each simulated phone gets its own auth-storage key (the key is derived from the host name)
  const mk = () => createSupabaseApi(`http://dev${++dev}.test:3002`, anon);

  const guest = mk();
  ok((await guest.listMenu()).length > 0 && (await guest.listAreas()).length > 100 && (await guest.listSlides()).length === 3 && (await guest.getSettings()).aiEnabled === true, 'guest browses menu/areas/slides/settings through supabase-js');
  ok((await guest.getSession()) === null, 'no session for guest');

  // provision staff (what the admin-create-user function does)
  for (const [phone, name, role, regions, districts, pass_] of ([['255672062020', 'Main Admin', 'admin', [], [], 'admin123'], ['255615062013', 'Emma', 'courier', ['Dar es Salaam'], ['Ilala'], 'emma1234'], ['255711111111', 'Arusha Admin', 'admin', ['Arusha'], [], 'arusha12']] as [string, string, string, string[], string[], string][])) {
    const id = crypto.randomUUID(); await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)', [id, phoneEmail(phone), { full_name: name, phone }]); pw[phoneEmail(phone)] = pass_;
    await service('update profiles set role=$2, regions=$3, districts=$4 where id=$1', [id, role, regions, districts]);
  }

  const cust = mk();
  await rejects(cust.signIn('0795062032', 'nope'), 'sign-in with unknown user rejected');
  const me = await cust.signUp({ fullName: 'Baraka Stephan', phone: '0795062032', password: 'secret1' });
  ok(me.role === 'customer' && me.phone === '255795062032', 'customer signs up (trigger creates profile as customer)');
  ok((await cust.getSession())?.id === me.id, 'session restored from storage');
  const up = await cust.updateProfile({ fullName: 'Baraka Stephan', region: 'Dar es Salaam', district: 'Ilala' });
  ok(up.district === 'Ilala', 'customer saves their area');

  const menu = await cust.listMenu();
  const pilau = menu.find((m: any) => m.name === 'Pilau nyama'), soda = menu.find((m: any) => m.name === 'Soda');
  const order = await cust.createOrder({ lines: [{ menuItemId: pilau.id, qty: 2 }, { menuItemId: soda.id, qty: 1 }], fulfillment: 'delivery', region: 'Dar es Salaam', district: 'Ilala', ward: 'Gerezani', note: 'bila kachumbari', payPhone: '255795062032' });
  ok(order.total === 3000 && order.lines.length === 2 && order.customerName === 'Baraka Stephan' && order.status === 'pending_payment', 'createOrder RPC + embedded join mapped (total 3000, 2 lines, customer name)');
  await rejects(cust.createOrder({ lines: [{ menuItemId: pilau.id, qty: 1 }], fulfillment: 'delivery', region: 'Geita', district: 'Chato', ward: 'x', note: '', payPhone: '255795062032' }), 'disabled area rejected with readable error');
  const paid = await cust.payOrder(order.id, '0795062032');
  ok(paid.status === 'paid', 'payOrder invokes function and observes paid state');
  const mine = await cust.listOrders();
  ok(mine.length === 1 && mine[0].status === 'received' && mine[0].paymentStatus === 'paid', 'customer sees the paid order as received');

  const admin = mk(); await admin.signIn('0672062020', 'admin123');
  let o = (await admin.listOrders())[0];
  ok(o.id === order.id && o.customerPhone === '255795062032', 'admin sees order with customer details');
  o = await admin.setOrderStatus(o.id, 'preparing'); o = await admin.setOrderStatus(o.id, 'ready');
  ok(o.status === 'ready', 'admin moves order through the kitchen');
  await rejects(admin.setOrderStatus(o.id, 'received'), 'invalid status jump rejected');
  const staff = await admin.listStaff();
  const emma = staff.find((s: any) => s.role === 'courier');
  ok(!!emma && staff.length === 3, 'admin lists staff');
  o = await admin.assignCourier(o.id, emma.id);
  ok(o.status === 'on_the_way' && o.courierName === 'Emma' && o.courierPhone === '255615062013', 'courier assigned (embedded courier profile mapped)');

  const arusha = mk(); await arusha.signIn('0711111111', 'arusha12');
  ok((await arusha.listOrders()).length === 0, 'regional admin sees nothing outside their area');

  const courier = mk(); await courier.signIn('0615062013', 'emma1234');
  const mineC = await courier.listOrders();
  ok(mineC.length === 1 && mineC[0].customerName === 'Baraka Stephan', 'courier sees only their order with customer name');
  await rejects(courier.setOrderStatus(order.id, 'ready'), 'courier cannot do kitchen steps');
  await courier.setOrderStatus(order.id, 'arrived'); o = await courier.setOrderStatus(order.id, 'delivered');
  ok(o.status === 'delivered', 'courier completes delivery');

  const notes = await cust.listNotifications();
  ok(['Order yako imepokelewa', 'Tunaandaa oda yako', 'Oda iko tayari', 'Oda iko njiani', 'Msambazaji amefika', 'Asante kwa kuagiza WYB'].every((t) => notes.some((n: any) => n.title === t)), 'customer got all six notifications');
  await cust.markNotificationsRead(); ok((await cust.listNotifications()).every((n: any) => n.read), 'notifications marked read');

  await cust.sendMessage(me.id, 'Asante sana');
  const threads = await admin.listThreads();
  ok(threads.length === 1 && threads[0].name === 'Baraka Stephan' && threads[0].unread, 'admin inbox lists the thread with customer name');
  await admin.sendMessage(me.id, 'Karibu tena');
  const msgs = await cust.listMessages(me.id);
  ok(msgs.length === 2 && msgs[1].fromStaff === true, 'chat round-trip works');
  const other = mk(); await other.signUp({ fullName: 'Other', phone: '0788888888', password: 'secret2' });
  ok((await other.listMessages(me.id)).length === 0 && (await other.listOrders()).length === 0, 'another customer cannot read the thread or orders');

  const it = await admin.saveMenuItem({ name: 'Wali kuku wa kupaka', price: 9000, kind: 'food', mealTimes: ['lunch'], ingredients: ['kachumbari'], description: 'test' });
  ok(it.price === 9000 && (await admin.listMenu()).some((m: any) => m.id === it.id), 'admin creates a menu item');
  await admin.saveMenuItem({ ...it, available: false });
  ok(!(await guest.listMenu()).some((m: any) => m.id === it.id) && (await admin.listMenu()).some((m: any) => m.id === it.id), 'unavailable item hidden from guests, visible to admin');
  await admin.deleteMenuItem(it.id); ok(!(await admin.listMenu()).some((m: any) => m.id === it.id), 'admin deletes a menu item');
  await rejects(cust.saveMenuItem({ name: 'Hack', price: 1 }), 'customer cannot add menu items');
  await admin.saveAreas([{ region: 'Geita', district: 'Chato', enabled: true, deliveryFee: 1500 }]);
  ok((await guest.listAreas()).find((a: any) => a.district === 'Chato').deliveryFee === 1500, 'admin edits service area + fee');
  await admin.saveSettings({ aiEnabled: false }); ok((await guest.getSettings()).aiEnabled === false, 'admin toggles AI setting');
  const s = await admin.saveSlide({ title: 'Mpya', body: 'x', sort: 9 }); ok((await guest.listSlides()).some((x: any) => x.id === s.id), 'admin adds an onboarding slide'); await admin.deleteSlide(s.id);
  const nu = await admin.createStaff({ fullName: 'Juma', phone: '0700000002', password: 'abc12345', role: 'courier', regions: ['Dar es Salaam'], districts: ['Kinondoni'] });
  ok(nu.role === 'courier' && nu.districts[0] === 'Kinondoni', 'admin registers a courier through the function');
  const ai = await guest.aiSearch('chipsi na kuku', menu); ok(Array.isArray(ai) && ai.length > 0, 'aiSearch falls back to local search when the function is unavailable');

  console.log(`\n${pass} checks passed`); await reset();
  server.close(); await db.end(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
