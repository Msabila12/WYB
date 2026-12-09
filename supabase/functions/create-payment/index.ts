import { json, phoneEmail, preflight, requireProfile, serviceClient, validPhone } from '../_shared/common.ts';
import { createMobilePayment, mapStatus } from '../_shared/snippe.ts';

/** Starts a mobile-money (USSD push) payment for the caller's own order. The amount ALWAYS comes from the database. */
Deno.serve(async (req) => {
  const pre = preflight(req); if (pre) return pre;
  try {
    const me = await requireProfile(req, ['customer']);
    if (!me) return json({ error: 'Hujaingia.' }, 401);
    const { orderId, phone } = await req.json();
    if (!validPhone(phone)) return json({ error: 'Namba ya malipo si sahihi.' }, 400);
    const db = serviceClient();
    const { data: o } = await db.from('orders').select('*').eq('id', orderId).eq('customer_id', me.id).maybeSingle();
    if (!o) return json({ error: 'Oda haipo.' }, 404);
    if (o.payment_status === 'paid') return json({ status: 'paid', reference: o.payment_ref });
    if (o.status !== 'pending_payment') return json({ error: 'Oda hii haiwezi kulipiwa.' }, 409);
    if (o.total < 500) return json({ error: 'Kiwango cha chini cha malipo ni TZS 500.' }, 400);

    // double-tap guard: a payment started in the last 60 s is reused instead of charging twice
    if (o.payment_status === 'pending' && o.payment_ref && Date.now() - new Date(o.updated_at).getTime() < 60_000) {
      return json({ status: 'pending', reference: o.payment_ref });
    }

    if ((Deno.env.get('PAYMENT_MODE') ?? 'live') === 'mock') { // for testing the whole flow without a provider
      await db.rpc('apply_payment_result', { p_order: o.id, p_status: 'paid', p_ref: `MOCK-${o.code}` });
      return json({ status: 'paid', reference: `MOCK-${o.code}` });
    }

    const payment = await createMobilePayment({
      amount: o.total, phone, name: me.full_name || 'Mteja', email: phoneEmail(me.phone ?? phone),
      webhookUrl: `${Deno.env.get('SUPABASE_URL')}/functions/v1/payment-webhook`,
      idempotencyKey: `${o.code}-${Date.now().toString(36)}`,
    });
    await db.from('orders').update({ payment_status: mapStatus(payment.status) === 'failed' ? 'failed' : 'pending', payment_ref: payment.reference, pay_phone: phone, updated_at: new Date().toISOString() }).eq('id', o.id);
    return json({ status: 'pending', reference: payment.reference });
  } catch (e) {
    return json({ error: (e as Error).message || 'Imeshindwa kuanza malipo.' }, 500);
  }
});
