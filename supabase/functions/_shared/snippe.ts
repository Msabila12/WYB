/** Snippe (snippe.sh) mobile-money client. Contract taken from the public SDKs:
 *  POST {base}/v1/payments  (Bearer key, Idempotency-Key <= 30 chars), GET {base}/v1/payments/{reference},
 *  webhook headers X-Webhook-Timestamp + X-Webhook-Signature = hex(HMAC-SHA256(signing_key, `${timestamp}.${rawBody}`)). */
const BASE = () => Deno.env.get('SNIPPE_BASE_URL') ?? 'https://api.snippe.sh';
const KEY = () => Deno.env.get('SNIPPE_API_KEY') ?? '';

export interface SnippePayment { reference: string; status: string; amount?: number }

const pick = (j: any): SnippePayment => {
  const d = j?.data ?? j ?? {};
  return { reference: String(d.reference ?? d.id ?? ''), status: String(d.status ?? 'pending').toLowerCase(), amount: Number(d.amount?.value ?? d.amount ?? d.details?.amount ?? NaN) };
};

export async function createMobilePayment(input: { amount: number; phone: string; name: string; email: string; webhookUrl: string; idempotencyKey: string }): Promise<SnippePayment> {
  const [first, ...rest] = input.name.trim().split(/\s+/);
  const res = await fetch(`${BASE()}/v1/payments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json', 'Idempotency-Key': input.idempotencyKey.slice(0, 30) },
    body: JSON.stringify({
      payment_type: 'mobile',
      details: { amount: input.amount, currency: 'TZS' },
      phone_number: input.phone,
      customer: { firstname: first || 'Mteja', lastname: rest.join(' ') || 'WYB', email: input.email },
      webhook_url: input.webhookUrl,
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.message ?? j?.error ?? `Snippe ${res.status}`);
  const p = pick(j);
  if (!p.reference) throw new Error('Snippe: jibu halina reference.');
  return p;
}

export async function getPayment(reference: string): Promise<SnippePayment> {
  const res = await fetch(`${BASE()}/v1/payments/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${KEY()}` } });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.message ?? `Snippe ${res.status}`);
  return pick(j);
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export async function signature(secret: string, timestamp: string, rawBody: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${rawBody}`)));
}
/** Constant-time compare of the expected signature; also rejects stale timestamps (replay protection). */
export async function verifyWebhook(secret: string, timestamp: string | null, sig: string | null, rawBody: string, maxAgeSec = 300, now = Date.now()) {
  if (!secret || !timestamp || !sig) return false;
  const ts = Number(timestamp);
  const ms = ts > 1e12 ? ts : ts * 1000; // accept seconds or milliseconds
  if (!Number.isFinite(ms) || Math.abs(now - ms) > maxAgeSec * 1000) return false;
  const expected = await signature(secret, timestamp, rawBody);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.toLowerCase().charCodeAt(i);
  return diff === 0;
}
export const mapStatus = (s: string): 'paid' | 'failed' | 'pending' =>
  s === 'completed' || s === 'paid' || s === 'success' || s === 'successful' ? 'paid' : ['failed', 'expired', 'voided', 'cancelled', 'rejected'].includes(s) ? 'failed' : 'pending';
