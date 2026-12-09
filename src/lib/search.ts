import type { MenuItem } from '../types';

const SYN: Record<string, string[]> = {
  kuku: ['kuku', 'chicken', 'nyama ya kuku'],
  nyama: ['nyama', 'meat', 'beef', 'choma'],
  samaki: ['samaki', 'fish'],
  wali: ['wali', 'rice', 'pilau', 'biryani'],
  chipsi: ['chips', 'chipsi', 'fries', 'mayai'],
  chips: ['chips', 'chipsi', 'fries'],
  maharage: ['maharage', 'beans'],
  ndizi: ['ndizi', 'banana', 'plantain'],
  mihogo: ['mihogo', 'cassava'],
  chapati: ['chapati', 'chapatti', 'flatbread'],
  mchana: ['mchana', 'lunch'],
  jioni: ['jioni', 'usiku', 'dinner', 'supper'],
  asubuhi: ['asubuhi', 'breakfast', 'kifungua'],
  kinywaji: ['kinywaji', 'drink', 'soda', 'juisi', 'maji', 'chai'],
};
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');

/** Offline fallback for semantic search: synonym-expanded token scoring. */
export function localSearch(query: string, items: MenuItem[]): string[] {
  const tokens = norm(query).split(/\s+/).filter((t) => t.length > 2 && !['nahitaji', 'naitaji', 'pamoja', 'sasa', 'tafadhali', 'mimi', 'ninataka', 'with', 'and', 'need', 'want'].includes(t));
  if (!tokens.length) return [];
  const scored = items.map((it) => {
    const hay = norm(`${it.name} ${it.description} ${it.ingredients.join(' ')} ${it.mealTimes.join(' ')} ${it.kind}`);
    let score = 0;
    for (const t of tokens) {
      const group = SYN[t] ?? [t];
      if (hay.includes(t)) score += 3;
      else if (group.some((g) => hay.includes(g))) score += 2;
      else if (t.length > 4 && hay.includes(t.slice(0, t.length - 1))) score += 1;
    }
    return { id: it.id, score };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).map((s) => s.id);
}
