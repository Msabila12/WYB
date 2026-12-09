import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export const preflight = (req: Request) => (req.method === 'OPTIONS' ? new Response('ok', { headers: cors }) : null);

/** Service-role client (bypasses RLS). Never expose to the app. */
export const serviceClient = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

/** Resolves the signed-in user from the request's JWT, or null. */
export async function authUser(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await serviceClient().auth.getUser(token);
  return error ? null : data.user;
}

export async function requireProfile(req: Request, roles?: string[]) {
  const user = await authUser(req);
  if (!user) return null;
  const { data } = await serviceClient().from('profiles').select('id, role, active, full_name, phone').eq('id', user.id).maybeSingle();
  if (!data || !data.active || (roles && !roles.includes(data.role))) return null;
  return data as { id: string; role: string; active: boolean; full_name: string; phone: string };
}

export const phoneEmail = (phone: string) => `${phone}@phone.wybrestaurant.app`;
export const validPhone = (p: unknown): p is string => typeof p === 'string' && /^255[67]\d{8}$/.test(p);

/** Tiny in-memory rate limiter (per function instance) - a cheap guard against AI/voice abuse. */
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(key, arr);
  return arr.length > max;
}
