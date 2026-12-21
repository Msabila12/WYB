import { json, phoneEmail, preflight, requireProfile, serviceClient, validPhone } from '../_shared/common.ts';

/** Admin-only: creates a courier or another admin (customers sign up themselves). */
Deno.serve(async (req) => {
  const pre = preflight(req); if (pre) return pre;
  try {
    const me = await requireProfile(req, ['admin']);
    if (!me) return json({ error: 'Huruhusiwi.' }, 403);
    const b = await req.json();
    const role = b.role === 'admin' ? 'admin' : b.role === 'courier' ? 'courier' : null;
    if (!role) return json({ error: 'Jukumu si sahihi.' }, 400);
    if (!validPhone(b.phone)) return json({ error: 'Namba ya simu si sahihi.' }, 400);
    if (typeof b.password !== 'string' || b.password.length < 6) return json({ error: 'Nenosiri liwe angalau herufi 6.' }, 400);
    const name = String(b.fullName ?? '').trim().slice(0, 80);
    if (name.length < 2) return json({ error: 'Weka jina.' }, 400);
    const regions: string[] = Array.isArray(b.regions) ? b.regions.map(String).slice(0, 40) : [];
    const districts: string[] = Array.isArray(b.districts) ? b.districts.map(String).slice(0, 80) : [];

    const db = serviceClient();
    // a regional admin may only create staff inside their own area
    const { data: mine } = await db.from('profiles').select('regions,districts').eq('id', me.id).single();
    const scoped = (mine?.regions?.length ?? 0) + (mine?.districts?.length ?? 0) > 0;
    if (scoped) {
  const out = () => json({ error: 'Huruhusiwi nje ya eneo lako.' }, 403);
  if (role === 'admin') return out();
  if (!regions.length && !districts.length) return out();          // empty would mean "everywhere"
  if (regions.some((r) => !mine!.regions.includes(r))) return out();
  if (districts.length) {
    const { data: rows } = await db.from('service_areas').select('region,district').in('district', districts);
    const ok = districts.every((d) => mine!.districts.includes(d) || (rows ?? []).some((x) => x.district === d && mine!.regions.includes(x.region)));
    if (!ok) return out();
  }
}

    const { data, error } = await db.auth.admin.createUser({ email: phoneEmail(b.phone), password: b.password, email_confirm: true, user_metadata: { full_name: name, phone: b.phone } });
    if (error) return json({ error: /already/i.test(error.message) ? 'Namba hii imeshasajiliwa.' : error.message }, 400);
    const { data: prof, error: e2 } = await db.from('profiles').update({ role, regions, districts, full_name: name, phone: b.phone }).eq('id', data.user.id).select('*').single();
    if (e2) { await db.auth.admin.deleteUser(data.user.id); return json({ error: e2.message }, 400); }
    return json(prof);
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
