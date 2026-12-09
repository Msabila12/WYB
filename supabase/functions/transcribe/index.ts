import { json, preflight, rateLimited, requireProfile } from '../_shared/common.ts';

/** Speech -> text for the voice search. Defaults to OpenAI; set TRANSCRIBE_URL to use your own (e.g. fine-tuned Whisper) OpenAI-compatible endpoint. */
Deno.serve(async (req) => {
  const pre = preflight(req); if (pre) return pre;
  try {
    const me = await requireProfile(req);
    if (!me) return json({ error: 'Ingia kwanza.' }, 401);
    if (rateLimited(`tr:${me.id}`, 20, 60_000)) return json({ error: 'Jaribu tena baada ya dakika moja.' }, 429);
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) return json({ error: 'Hakuna sauti.' }, 400);
    if (file.size > 5 * 1024 * 1024) return json({ error: 'Sauti ni ndefu mno.' }, 413);
    const out = new FormData();
    out.append('file', file, file.name || 'voice.m4a');
    out.append('model', Deno.env.get('TRANSCRIBE_MODEL') ?? 'gpt-4o-mini-transcribe');
    out.append('language', Deno.env.get('TRANSCRIBE_LANGUAGE') ?? 'sw');
    out.append('prompt', 'Vyakula: wali, pilau, chipsi, kuku, nyama, samaki, ugali, maharage, biryani, chapati, mihogo, ndizi, kachumbari.');
    const res = await fetch(Deno.env.get('TRANSCRIBE_URL') ?? 'https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', headers: { Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}` }, body: out,
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return json({ error: j?.error?.message ?? 'Imeshindwa kusikiliza.' }, 502);
    return json({ text: String(j.text ?? '').slice(0, 300) });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
