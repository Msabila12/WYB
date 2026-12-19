import { json, serviceClient } from '../_shared/common.ts';

/** Database Webhook target (table: notifications, event: INSERT). Sends an Expo push to the user's device.
 *  Secure it with header  x-webhook-secret: <PUSH_WEBHOOK_SECRET>. */
Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('PUSH_WEBHOOK_SECRET') || !Deno.env.get('PUSH_WEBHOOK_SECRET')) return json({ error: 'forbidden' }, 403);
  const rec = (await req.json())?.record;
  if (!rec?.user_id) return json({ ok: true });
  const { data: p, error: lookupErr } = await serviceClient().from('profiles').select('push_token').eq('id', rec.user_id).maybeSingle();
if (lookupErr) { console.error('profile lookup failed:', lookupErr.message); return json({ ok: false, error: lookupErr.message }, 500); }
  if (!p?.push_token) return json({ ok: true, skipped: 'no token' });
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ to: p.push_token, title: rec.title, body: rec.body, sound: 'default', channelId: 'default', data: { orderId: rec.order_id ?? null } }),
  });
    const out = await res.json().catch(() => ({}));
  const t = out?.data;
  console.log('expo push result', JSON.stringify({ status: t?.status, message: t?.message, error: t?.details?.error }));
  if (t?.details?.error === 'DeviceNotRegistered') await serviceClient().from('profiles').update({ push_token: null }).eq('id', rec.user_id);
  return json({ ok: res.ok, status: t?.status ?? null });
});
