import { json, serviceClient } from '../_shared/common.ts';
import { getPayment, mapStatus, verifyWebhook } from '../_shared/snippe.ts';

/** Snippe -> us. Verify the HMAC signature, then RE-FETCH the payment from Snippe (never trust the body) and apply it. */
Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const raw = await req.text();
  const ok = await verifyWebhook(Deno.env.get('SNIPPE_WEBHOOK_SECRET') ?? '', req.headers.get('X-Webhook-Timestamp'), req.headers.get('X-Webhook-Signature'), raw);
  if (!ok) return json({ error: 'bad signature' }, 401);
  let body: any; try { body = JSON.parse(raw); } catch { return json({ error: 'bad json' }, 400); }
  const reference: string | undefined = body?.data?.reference ?? body?.reference ?? body?.data?.id;
  if (!reference) return json({ ok: true, ignored: 'no reference' });

  const db = serviceClient();
  const { data: order } = await db.from('orders').select('id,total,payment_status').eq('payment_ref', reference).maybeSingle();
  if (!order) return json({ ok: true, ignored: 'unknown reference' });
  try {
    const p = await getPayment(reference);              // source of truth
    const state = mapStatus(p.status);
    if (state === 'paid' && Number.isFinite(p.amount) && p.amount !== order.total) {
      console.error('amount mismatch', reference, p.amount, order.total);
      return json({ ok: true, ignored: 'amount mismatch' });
    }
    if (state !== 'pending') await db.rpc('apply_payment_result', { p_order: order.id, p_status: state, p_ref: reference });
    return json({ ok: true, state });
  } catch (e) {
    console.error('webhook verify failed', (e as Error).message);
    return json({ error: 'retry' }, 500);                // non-2xx => Snippe retries
  }
});
