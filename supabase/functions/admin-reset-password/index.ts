import { json, preflight, rateLimited, requireProfile, serviceClient } from '../_shared/common.ts';

/** Admin-only: sets a new password for a customer/courier the admin covers (customers have no "forgot password"). */
Deno.serve(async (req) => {
  const pre = preflight(req); if (pre) return pre;
  try {
    const me = await requireProfile(req, ['admin']);
    if (!me) return json({ error: 'Huruhusiwi.' }, 403);
    if (rateLimited(`rp:${me.id}`, 10, 60_000)) return json({ error: 'Polepole kidogo.' }, 429);
    const b = await req.json();
    const userId = String(b.userId ?? '');
    const pw = String(b.password ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(userId)) return json({ error: 'Mtumiaji si sahihi.' }, 400);
    if (pw.length < 6 || pw.length > 72) return json({ error: 'Nenosiri liwe herufi 6 hadi 72.' }, 400);

    const db = serviceClient();
    const [{ data: mine }, { data: t }] = await Promise.all([
      db.from('profiles').select('regions,districts').eq('id', me.id).single(),
      db.from('profiles').select('id,role,region,district,regions,districts').eq('id', userId).maybeSingle(),
    ]);
    if (!t || !mine) return json({ error: 'Mtumiaji hapatikani.' }, 404);
    const scoped = (mine.regions.length + mine.districts.length) > 0;
    if (scoped) {
      if (t.role === 'admin' && t.id !== me.id) return json({ error: 'Huruhusiwi.' }, 403);
      const inArea = (t.region && mine.regions.includes(t.region)) || (t.district && mine.districts.includes(t.district))
        || t.regions.some((r: string) => mine.regions.includes(r)) || t.districts.some((d: string) => mine.districts.includes(d))
        || (t.role === 'courier' && !t.regions.length && !t.districts.length);
      if (!inArea) return json({ error: 'Huruhusiwi nje ya eneo lako.' }, 403);
    }
    const { error } = await db.auth.admin.updateUserById(userId, { password: pw });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});