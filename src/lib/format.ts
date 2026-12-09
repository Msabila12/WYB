export const tzs = (n: number) => `TZS ${Math.round(n).toLocaleString('en-US')}`;

/** Normalise Tanzanian phone numbers to 255XXXXXXXXX. Returns null when invalid. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[^\d]/g, '');
  let n = d;
  if (d.startsWith('255') && d.length === 12) n = d;
  else if (d.startsWith('0') && d.length === 10) n = '255' + d.slice(1);
  else if (d.length === 9) n = '255' + d;
  else return null;
  return /^255[67]\d{8}$/.test(n) ? n : null;
}
export const localPhone = (p: string) => (p.startsWith('255') ? '0' + p.slice(3) : p);

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'sasa hivi';
  if (s < 3600) return `dakika ${Math.floor(s / 60)} zilizopita`;
  if (s < 86400) return `saa ${Math.floor(s / 3600)} zilizopita`;
  return `siku ${Math.floor(s / 86400)} zilizopita`;
}
export const isNew = (iso: string) => Date.now() - new Date(iso).getTime() < 14 * 86400000;
export const sameDay = (a: string, b = new Date()) => new Date(a).toDateString() === b.toDateString();
export const withinDays = (iso: string, d: number) => Date.now() - new Date(iso).getTime() < d * 86400000;
