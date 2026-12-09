import { json, serviceClient } from '../_shared/common.ts';

/** Database Webhook target (table: notifications, event: INSERT). Sends an Expo push to the user's device.
 *  Secure it with header  x-webhook-secret: <PUSH_WEBHOOK_SECRET>. */
Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('PUSH_WEBHOOK_SECRET') || !Deno.env.get('PUSH_WEBHOOK_SECRET')) return json({ error: 'forbidden' }, 403);
  const rec = (await req.json())?.record;
  if (!rec?.user_id) return json({ ok: true });
  const { data: p } = await serviceClient().from('profiles').select('push_token').eq('id', rec.user_id).maybeSingle();
  if (!p?.push_token) return json({ ok: true, skipped: 'no token' });
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ to: p.push_token, title: rec.title, body: rec.body, sound: 'default', channelId: 'default', data: { orderId: rec.order_id ?? null } }),
  });
  return json({ ok: res.ok });
});
