import { json, preflight, rateLimited, requireProfile, serviceClient } from '../_shared/common.ts';

/** A customer deletes their own account: personal data is erased, anonymous order records stay for accounting. */
Deno.serve(async (req) => {
  const pre = preflight(req); if (pre) return pre;
  try {
    const me = await requireProfile(req, ['customer']);
    if (!me) return json({ error: 'Huruhusiwi.' }, 403);
    if (rateLimited(`da:${me.id}`, 3, 60_000)) return json({ error: 'Polepole kidogo.' }, 429);
    const db = serviceClient();
    const { count } = await db.from('orders').select('id', { count: 'exact', head: true })
      .eq('customer_id', me.id).or('status.in.(received,preparing,ready,on_the_way,arrived),payment_status.eq.pending');
    if ((count ?? 0) > 0) return json({ error: 'Una oda inayoendelea. Subiri ikamilike kabla ya kufuta akaunti.' }, 409);
    await db.from('orders').delete().eq('customer_id', me.id).eq('status', 'pending_payment').in('payment_status', ['unpaid', 'failed']);
    await db.from('orders').update({ pay_phone: null, ward: '', note: '' }).eq('customer_id', me.id);
    const { error } = await db.auth.admin.deleteUser(me.id);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
