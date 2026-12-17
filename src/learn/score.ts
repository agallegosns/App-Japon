import { toHiragana } from './romaji';

/** Compara lo que ha dicho la persona (transcrito por Whisper) con lo que debía decir. */

/** Deja solo lo que cuenta al hablar: sin signos ni espacios, katakana pasado a hiragana. */
export function normalizeJa(text: string): string {
  return toHiragana(text)
    .toLowerCase()
    .replace(/[\s、。，．,.!?！？「」『』（）()・…~〜\-–—'"“”‘’:;：；]/g, '');
}

function levenshtein(a: string[], b: string[]): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0] ?? 0;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j] ?? 0;
      prev[j] = Math.min(above + 1, (prev[j - 1] ?? 0) + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return prev[b.length] ?? 0;
}

/** Parecido entre 0 y 1 (1 = idéntico). */
export function similarity(a: string, b: string): number {
  const x = Array.from(normalizeJa(a));
  const y = Array.from(normalizeJa(b));
  const longest = Math.max(x.length, y.length);
  if (longest === 0) return 0;
  return 1 - levenshtein(x, y) / longest;
}

export type Verdict = 'ok' | 'close' | 'retry';

export const OK_THRESHOLD = 0.75;
export const CLOSE_THRESHOLD = 0.5;

export interface Judgement {
  verdict: Verdict;
  score: number;
}

/** Whisper puede escribir la misma frase en kana, con kanji o con cifras: se acepta cualquiera de las formas dadas. */
export function judge(heard: string, accepted: string[]): Judgement {
  let score = 0;
  for (const form of accepted) score = Math.max(score, similarity(heard, form));
  return { score, verdict: score >= OK_THRESHOLD ? 'ok' : score >= CLOSE_THRESHOLD ? 'close' : 'retry' };
}
