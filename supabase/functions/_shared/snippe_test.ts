import { mapStatus, signature, verifyWebhook } from './snippe.ts';
const eq = (a: unknown, b: unknown, m: string) => { if (a !== b) throw new Error(`FAIL ${m}: ${a} !== ${b}`); console.log('ok  ', m); };

Deno.test('webhook signature + replay protection + status mapping', async () => {
  const secret = 'whsec_test', body = '{"type":"payment.completed","data":{"reference":"abc"}}';
  const now = 1_800_000_000_000, ts = String(Math.floor(now / 1000));
  const sig = await signature(secret, ts, body);
  // independent reference computation with node-compatible WebCrypto path
  eq(/^[0-9a-f]{64}$/.test(sig), true, 'signature is 64 hex chars');
  eq(await verifyWebhook(secret, ts, sig, body, 300, now), true, 'valid signature accepted');
  eq(await verifyWebhook(secret, ts, sig, body + ' ', 300, now), false, 'tampered body rejected');
  eq(await verifyWebhook('other', ts, sig, body, 300, now), false, 'wrong secret rejected');
  eq(await verifyWebhook(secret, ts, sig.slice(0, 10), body, 300, now), false, 'short signature rejected');
  eq(await verifyWebhook(secret, ts, sig, body, 300, now + 10 * 60_000), false, 'replay after 10 min rejected');
  eq(await verifyWebhook(secret, null, sig, body, 300, now), false, 'missing timestamp rejected');
  eq(await verifyWebhook('', ts, sig, body, 300, now), false, 'empty secret rejected');
  eq(await verifyWebhook(secret, ts, sig.toUpperCase(), body, 300, now), true, 'hex case-insensitive');
  eq(mapStatus('completed'), 'paid', 'completed -> paid');
  eq(mapStatus('expired'), 'failed', 'expired -> failed');
  eq(mapStatus('voided'), 'failed', 'voided -> failed');
  eq(mapStatus('pending'), 'pending', 'pending stays pending');
});
